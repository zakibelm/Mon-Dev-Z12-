'use strict';
// Isolement réseau du prototype : le serveur du projet tourne sans réseau (pas de --share-net)
// et n'est joint que par le socket Unix du relais.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { spawnSync } = require('node:child_process');
const R = require('../relais.cjs');
const P = require('../server.cjs');

const DOSSIER = fs.mkdtempSync(path.join(os.tmpdir(), 'relais-test-'));

function requete(socketPath, chemin) {
  return new Promise((resolve, reject) => {
    const r = http.request({ socketPath, path: chemin }, (res) => {
      let b = ''; res.on('data', (d) => { b += d; }); res.on('end', () => resolve({ code: res.statusCode, corps: b }));
    });
    r.on('error', reject); r.end();
  });
}

async function attendreFichier(f, ms) {
  const fin = Date.now() + ms;
  while (Date.now() < fin) { if (fs.existsSync(f)) return true; await new Promise((r) => setTimeout(r, 50)); }
  return false;
}

test('bwrap du prototype : aucun accès réseau partagé, relais sur socket Unix', () => {
  const svc = P.creerService({ lanceur: 'bwrap', relais: '/opt/mondev-prototype/relais.cjs', reaper: 3600000 });
  try {
    const args = svc.argumentsBwrap('/r/app', '/r/data', '/r/sock', 'serveur/src/index.js');
    assert.ok(args.includes('--unshare-all'));
    assert.ok(!args.includes('--share-net'), 'le réseau du VPS ne doit pas être partagé');
    assert.ok(!args.includes('/etc/resolv.conf'));
    const i = args.indexOf('/opt/mondev-prototype/relais.cjs');
    assert.strictEqual(args[i - 1], '--ro-bind');
    assert.strictEqual(args[i + 1], '/relais.cjs');
    assert.deepStrictEqual(args.slice(-4), ['/relais.cjs', '/sock/app.sock', '8080', '/app/serveur/src/index.js']);
    const s = args.indexOf('/r/sock');
    assert.strictEqual(args[s - 1], '--bind');
    assert.strictEqual(args[s + 1], '/sock');
  } finally { svc.serveur.close(); svc.arreterTout(); }
});

test('relais : socket ouvert seulement quand le port du projet répond, puis requêtes relayées', async () => {
  const port = 18000 + Math.floor(Math.random() * 90);
  const app = path.join(DOSSIER, 'app.cjs');
  fs.writeFileSync(app, `setTimeout(() => require('node:http').createServer((q, s) => s.end('ok ' + q.url)).listen(${port}, '127.0.0.1'), 400);`);
  const sock = path.join(DOSSIER, 'app.sock');
  const r = R.demarrer(sock, port, app, { stdio: 'ignore', attente: 50 });
  try {
    await new Promise((x) => setTimeout(x, 150));
    assert.strictEqual(fs.existsSync(sock), false, 'socket ouvert avant que le serveur soit prêt');
    assert.ok(await attendreFichier(sock, 5000), 'socket jamais ouvert');
    await new Promise((x) => setTimeout(x, 50));
    const rep = await requete(sock, '/api/v1/livres');
    assert.strictEqual(rep.code, 200);
    assert.strictEqual(rep.corps, 'ok /api/v1/livres');
  } finally { r.enfant.kill('SIGTERM'); }
  await new Promise((x) => r.enfant.once('exit', x));
  await new Promise((x) => setTimeout(x, 50));
  assert.strictEqual(fs.existsSync(sock), false, 'socket non retiré à l arrêt');
});

const bwrapOk = (() => {
  try { return spawnSync('/usr/bin/bwrap', ['--unshare-all', '--ro-bind', '/usr', '/usr', '--symlink', 'usr/bin', '/bin',
    '--symlink', 'usr/lib', '/lib', '--symlink', 'usr/lib64', '/lib64', '--proc', '/proc', '--dev', '/dev', '/usr/bin/true']).status === 0; } catch { return false; }
})();

test('bwrap réel : le serveur du projet ne joint pas les services locaux de l hôte', { skip: !bwrapOk && 'bwrap indisponible ici' }, async () => {
  const hote = http.createServer((q, s) => s.end('secret-hote')).listen(0, '127.0.0.1');
  await new Promise((x) => hote.once('listening', x));
  const portHote = hote.address().port;
  const app = path.join(DOSSIER, 'appli');
  fs.mkdirSync(app, { recursive: true });
  fs.writeFileSync(path.join(app, 'index.js'), `const http = require('node:http');
http.createServer((q, s) => {
  const r = http.get({ host: '127.0.0.1', port: ${portHote}, timeout: 1500 }, (x) => { let b = ''; x.on('data', (d) => { b += d; }); x.on('end', () => s.end('JOINT ' + b)); });
  r.on('error', () => s.end('ISOLE')); r.on('timeout', () => { r.destroy(); s.end('ISOLE'); });
}).listen(Number(process.env.PORT), '127.0.0.1');`);
  const data = path.join(DOSSIER, 'data'); fs.mkdirSync(data, { recursive: true });
  const sockDir = path.join(DOSSIER, 'sockdir'); fs.mkdirSync(sockDir, { recursive: true });
  // Node hors de /usr (poste de dev) : on monte son dossier en lecture seule dans le bac à sable.
  const horsUsr = !process.execPath.startsWith('/usr/');
  const racineNode = path.dirname(path.dirname(process.execPath));
  const svc = P.creerService({ lanceur: 'bwrap', relais: path.join(__dirname, '..', 'relais.cjs'), reaper: 3600000,
    node: process.execPath, bwrapExtra: horsUsr ? ['--ro-bind', racineNode, racineNode] : [] });
  const args = svc.argumentsBwrap(app, data, sockDir, 'index.js');
  svc.serveur.close();
  const { spawn } = require('node:child_process');
  const enfant = spawn('/usr/bin/bwrap', args, { env: {}, stdio: 'ignore' });
  try {
    const sock = path.join(sockDir, 'app.sock');
    assert.ok(await attendreFichier(sock, 8000), 'socket du relais jamais ouvert');
    await new Promise((x) => setTimeout(x, 100));
    const rep = await requete(sock, '/');
    assert.strictEqual(rep.corps, 'ISOLE', 'le prototype a joint un service local de l hôte');
  } finally { enfant.kill('SIGTERM'); hote.close(); }
});
