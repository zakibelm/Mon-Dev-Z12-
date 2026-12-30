'use strict';
// Mode production (service mondev-production, api.z12labs.cloud) : seulement les projets validés,
// copie du commit validé, base durable jamais effacée, CORS pour l'interface hébergée ailleurs.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const P = require('../server.cjs');

const RACINE = fs.mkdtempSync(path.join(os.tmpdir(), 'prod-test-'));
const PROJETS = path.join(RACINE, 'projets');
const RUNTIME = path.join(RACINE, 'production');
const LISTE = path.join(RACINE, 'production.json');
const SOCK = path.join(RACINE, 'prod.sock');
const PID = 'p-20261213-090000-aa11';
const PID_NV = 'p-20261213-090001-bb22';
const TETE = 'a'.repeat(40);

const APP = `'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const f = path.join(process.env.DATA_DIR, 'notes.json');
const lire = () => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return []; } };
http.createServer((req, res) => {
  if (req.url === '/api/env') { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ sansDemo: process.env.MONDEV_SANS_DEMO || null, installation: process.env.MONDEV_CODE_INSTALLATION || null })); }
  if (req.url === '/api/sortie') { res.writeHead(302, { Location: '/merci', 'Set-Cookie': 'sid=1; Path=/; HttpOnly' }); return res.end(); }
  if (req.url === '/api/notes' && req.method === 'GET') { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify(lire())); }
  if (req.url === '/api/notes' && req.method === 'POST') {
    let b = ''; req.on('data', (d) => { b += d; });
    req.on('end', () => { const l = lire(); l.push(JSON.parse(b)); fs.writeFileSync(f, JSON.stringify(l)); res.statusCode = 201; res.end('{}'); });
    return;
  }
  res.statusCode = 404; res.end('absent');
}).listen(Number(process.env.PORT), process.env.HOST);
`;
function projet(pid, tete) {
  const d = path.join(PROJETS, pid);
  const fichiers = { 'index.html': '<p>front</p>', 'serveur/index.js': APP, '.git/HEAD': tete + '\n' };
  for (const [rel, c] of Object.entries(fichiers)) { fs.mkdirSync(path.dirname(path.join(d, rel)), { recursive: true }); fs.writeFileSync(path.join(d, rel), c); }
  return d;
}
projet(PID, TETE);
projet(PID_NV, TETE);
const CODE = 'c'.repeat(24);
fs.writeFileSync(LISTE, JSON.stringify({ projets: { [PID]: { tete: TETE, installation: CODE } } }));

const svc = P.creerService({ projets: PROJETS, racine: RUNTIME, lanceur: 'direct', max: 2, inactivite: 900,
  demarrage: 10, portMin: 18200, portMax: 18240, reaper: 3600000, production: true, listeProduction: LISTE });
test.before(() => new Promise((r) => svc.serveur.listen(SOCK, r)));
test.after(() => new Promise((r) => { svc.serveur.close(() => { fs.rmSync(RACINE, { recursive: true, force: true }); r(); }); svc.arreterTout(); }));

function appel(chemin, o) {
  o = o || {};
  return new Promise((resolve, reject) => {
    const req = http.request({ socketPath: SOCK, path: chemin, method: o.method || 'GET', headers: o.headers || {} }, (res) => {
      const m = []; res.on('data', (d) => m.push(d));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(m).toString('utf8') }));
    });
    req.on('error', reject);
    if (o.body !== undefined) req.write(o.body);
    req.end();
  });
}
const base = '/a/' + PID;

test('production : jamais de démo, code d’installation transmis à l’application', async () => {
  const r = await appel('/a/' + PID + '/api/env');
  assert.strictEqual(r.status, 200);
  assert.deepStrictEqual(JSON.parse(r.body), { sansDemo: '1', installation: 'c'.repeat(24) });
});

test('projet non validé ou route de prototype : 404', async () => {
  assert.strictEqual((await appel('/a/' + PID_NV + '/api/notes')).status, 404);
  assert.strictEqual((await appel('/p/' + PID + '/' + '0'.repeat(32) + '/')).status, 404);
  assert.strictEqual((await appel('/a/../etc/api')).status, 404);
});

test('API de production : écriture, lecture, CORS ouvert, base dans le dossier production', async () => {
  const e = await appel(base + '/api/notes', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://exemple.vercel.app' }, body: JSON.stringify({ t: 'un' }) });
  assert.strictEqual(e.status, 201);
  assert.strictEqual(e.headers['access-control-allow-origin'], '*');
  const l = await appel(base + '/api/notes');
  assert.deepStrictEqual(JSON.parse(l.body), [{ t: 'un' }]);
  assert.ok(fs.existsSync(path.join(RUNTIME, PID, 'data', 'notes.json')));
});

test('pré-vérification CORS : 204 sans passer par le back-end', async () => {
  const r = await appel(base + '/api/notes', { method: 'OPTIONS', headers: { Origin: 'https://x.vercel.app', 'Access-Control-Request-Method': 'POST' } });
  assert.strictEqual(r.status, 204);
  assert.strictEqual(r.headers['access-control-allow-origin'], '*');
  assert.match(r.headers['access-control-allow-methods'], /POST/);
  // Interface livrée sur Vercel, connectée : appel avec jeton « Bearer » (salon, 23 déc. 2026).
  const j = await appel(base + '/api/notes', { method: 'OPTIONS', headers: { Origin: 'https://x.vercel.app',
    'Access-Control-Request-Method': 'PUT', 'Access-Control-Request-Headers': 'authorization, content-type' } });
  assert.strictEqual(j.status, 204);
  const permis = String(j.headers['access-control-allow-headers']).toLowerCase().split(/\s*,\s*/);
  assert.ok(permis.includes('authorization') && permis.includes('content-type'), permis.join(','));
  assert.match(j.headers['access-control-allow-methods'], /PUT/);
});

test('domaine du client (X-Mondev-Domaine: 1) : redirections et cookies à la racine ; sinon sous /a/<projet>', async () => {
  const d = await appel(base + '/api/sortie', { headers: { 'X-Mondev-Domaine': '1' } });
  assert.strictEqual(d.status, 302);
  assert.strictEqual(d.headers.location, '/merci');
  assert.match(String(d.headers['set-cookie']), /Path=\/(;|$)/);
  const a = await appel(base + '/api/sortie');
  assert.strictEqual(a.headers.location, base + '/merci');
  assert.match(String(a.headers['set-cookie']), new RegExp('Path=' + base + '/'));
  // Autre valeur que « 1 » : ignorée.
  assert.strictEqual((await appel(base + '/api/sortie', { headers: { 'X-Mondev-Domaine': 'oui' } })).headers.location, base + '/merci');
});

test('indexation (D34) : pages permises sur le domaine du client ; API et adresse /a/<projet> hors des moteurs', async () => {
  const dom = { 'X-Mondev-Domaine': '1' };
  const robots = async (chemin, headers) => (await appel(base + chemin, { headers })).headers['x-robots-tag'];
  assert.strictEqual(await robots('/', dom), undefined);
  assert.strictEqual(await robots('/taxi-repentigny', dom), undefined);
  assert.strictEqual(await robots('/apiculture', dom), undefined);
  for (const api of ['/api/notes', '/api', '/API/notes', '//api/notes', '/api?x=1']) assert.strictEqual(await robots(api, dom), 'noindex, nofollow', api);
  assert.strictEqual(await robots('/', {}), 'noindex, nofollow');
  assert.strictEqual(await robots('/', { 'X-Mondev-Domaine': 'oui' }), 'noindex, nofollow');
});

test('pas de page statique servie par l’API de production', async () => {
  assert.strictEqual((await appel(base + '/index.html')).status, 404);
});

test('projet modifié après validation : la copie validée continue de servir, la base reste', async () => {
  fs.writeFileSync(path.join(PROJETS, PID, '.git', 'HEAD'), 'b'.repeat(40) + '\n');
  svc.arreterTout();
  await new Promise((r) => setTimeout(r, 200));
  const l = await appel(base + '/api/notes');
  assert.strictEqual(l.status, 200);
  assert.deepStrictEqual(JSON.parse(l.body), [{ t: 'un' }]);
});

test('nouvelle validation d’un commit absent du dossier : 409, les données ne sont pas effacées', async () => {
  fs.writeFileSync(LISTE, JSON.stringify({ projets: { [PID]: { tete: 'c'.repeat(40) } } }));
  svc.arreterTout();
  await new Promise((r) => setTimeout(r, 200));
  const r = await appel(base + '/api/notes');
  assert.strictEqual(r.status, 409);
  assert.strictEqual(r.headers['access-control-allow-origin'], '*');
  assert.ok(fs.existsSync(path.join(RUNTIME, PID, 'data', 'notes.json')));
});

test('erreur de démarrage : aucun journal du serveur exposé au public', async () => {
  const PKO = 'p-20261213-090002-cc33';
  const d = path.join(PROJETS, PKO);
  fs.mkdirSync(path.join(d, 'serveur'), { recursive: true }); fs.mkdirSync(path.join(d, '.git'));
  fs.writeFileSync(path.join(d, 'serveur', 'index.js'), "console.error('SECRET_INTERNE'); process.exit(2);\n");
  fs.writeFileSync(path.join(d, '.git', 'HEAD'), TETE + '\n');
  fs.writeFileSync(LISTE, JSON.stringify({ projets: { [PKO]: { tete: TETE } } }));
  const r = await appel('/a/' + PKO + '/api/x');
  assert.strictEqual(r.status, 502);
  assert.ok(!r.body.includes('SECRET_INTERNE'));
});

