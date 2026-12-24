'use strict';
// Service « prototype vivant » : jeton, relais sous /p/<projet>/<jeton>/, fichiers statiques,
// refus des chemins dangereux, limites et arrêt des prototypes inactifs.
// Le bac à sable bwrap est remplacé par un lancement direct de node (MONDEV_PROTO_LAUNCHER=direct).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const P = require('../server.cjs');

const RACINE = fs.mkdtempSync(path.join(os.tmpdir(), 'proto-test-'));
const PROJETS = path.join(RACINE, 'projets');
const RUNTIME = path.join(RACINE, 'runtime');
const CLE = path.join(RACINE, 'prototype.key');
const SOCK = path.join(RACINE, 'proto.sock');
const SECRET = 'a'.repeat(64);
const PID = 'p-20261213-010203-ab12';
const PID2 = 'p-20261213-010204-cd34';
const PID_KO = 'p-20261213-010205-ef56';
fs.mkdirSync(PROJETS);
fs.writeFileSync(CLE, SECRET + '\n');

const APP = `'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const fichier = path.join(process.env.DATA_DIR, 'livres.json');
const lire = () => { try { return JSON.parse(fs.readFileSync(fichier, 'utf8')); } catch { return [{ titre: 'Les Belles-Soeurs' }]; } };
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/v1/livres' && req.method === 'GET') {
    res.setHeader('Content-Type', 'application/json'); res.setHeader('X-Frame-Options', 'DENY');
    return res.end(JSON.stringify(lire()));
  }
  if (url.pathname === '/api/v1/livres' && req.method === 'POST') {
    let b = ''; req.on('data', (d) => { b += d; });
    req.on('end', () => { const l = lire(); l.push(JSON.parse(b)); fs.writeFileSync(fichier, JSON.stringify(l)); res.statusCode = 201; res.end('{}'); });
    return;
  }
  if (url.pathname === '/echo') {
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ url: req.url, host: req.headers.host, prefixe: req.headers['x-forwarded-prefix'], connexion: req.headers['proxy-authorization'] || null, origin: req.headers.origin || null, referer: req.headers.referer || null, hotePublic: req.headers['x-forwarded-host'] || null }));
  }
  if (url.pathname === '/redir') { res.writeHead(302, { Location: '/cible', 'Set-Cookie': 's=1; Path=/; HttpOnly' }); return res.end(); }
  res.statusCode = 404; res.end('absent');
}).listen(Number(process.env.PORT), process.env.HOST);
`;

function projet(pid, fichiers) {
  const d = path.join(PROJETS, pid);
  for (const [rel, contenu] of Object.entries(fichiers)) {
    fs.mkdirSync(path.dirname(path.join(d, rel)), { recursive: true });
    fs.writeFileSync(path.join(d, rel), contenu);
  }
  return d;
}

const D1 = projet(PID, {
  'index.html': '<!doctype html><title>Bibliotheque</title><p>Accueil</p>',
  'styles.css': 'body{color:#123}',
  'serveur/package.json': JSON.stringify({ scripts: { start: 'node src/index.js' } }),
  'serveur/src/index.js': APP,
  '.env': 'SECRET=1',
  '.git/HEAD': 'ref: refs/heads/main\n',
  '.git/refs/heads/main': '1'.repeat(40) + '\n',
  'sorties/rapport.txt': 'interne',
});
fs.symlinkSync('/etc/hostname', path.join(D1, 'lien.txt'));
projet(PID2, { 'index.html': '<p>deux</p>', 'serveur/index.js': APP });
projet(PID_KO, { 'index.html': '<p>ko</p>', 'serveur/index.js': "console.error('<b>base absente</b>'); process.exit(3);\n" });

const svc = P.creerService({
  secretFile: CLE, projets: PROJETS, racine: RUNTIME, lanceur: 'direct', max: 2, inactivite: 900,
  demarrage: 10, portMin: 18150, portMax: 18199, reaper: 3600000,
});
test.before(() => new Promise((r) => svc.serveur.listen(SOCK, r)));
test.after(() => new Promise((r) => { svc.serveur.close(() => { fs.rmSync(RACINE, { recursive: true, force: true }); r(); }); svc.arreterTout(); }));

function appel(chemin, options) {
  const o = options || {};
  return new Promise((resolve, reject) => {
    const req = http.request({ socketPath: SOCK, path: chemin, method: o.method || 'GET', headers: o.headers || {} }, (res) => {
      const morceaux = []; res.on('data', (d) => morceaux.push(d));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(morceaux).toString('utf8') }));
    });
    req.on('error', reject);
    if (o.body !== undefined) req.write(o.body);
    req.end();
  });
}
const T = P.jeton(SECRET, PID);
const base = '/p/' + PID + '/' + T;

test('jeton : 32 hex de HMAC-SHA256, comparaison stricte', () => {
  assert.match(T, /^[0-9a-f]{32}$/);
  assert.strictEqual(T, require('node:crypto').createHmac('sha256', SECRET).update(PID).digest('hex').slice(0, 32));
  assert.ok(P.jetonValide(SECRET, PID, T));
  assert.ok(!P.jetonValide(SECRET, PID2, T));
  assert.ok(!P.jetonValide(SECRET, PID, T.slice(0, 31) + (T[31] === '0' ? '1' : '0')));
  assert.ok(!P.jetonValide(SECRET, PID, 'x'));
});

test('accueil sans liste de prototypes', async () => {
  const r = await appel('/');
  assert.strictEqual(r.status, 200);
  assert.match(r.body, /Prototypes Mon Dev/);
  assert.ok(!r.body.includes(PID));
  assert.strictEqual(r.headers['x-robots-tag'], 'noindex, nofollow');
});

test('mauvais jeton, projet invalide ou chemin inconnu : 404', async () => {
  assert.strictEqual((await appel('/p/' + PID + '/' + '0'.repeat(32) + '/')).status, 404);
  assert.strictEqual((await appel('/p/../etc/' + T + '/')).status, 404);
  assert.strictEqual((await appel('/p/' + PID2 + '/' + T + '/')).status, 404);
  assert.strictEqual((await appel('/autre')).status, 404);
});

test('sans barre finale : redirection 301 qui garde la requête', async () => {
  const r = await appel(base + '?x=1');
  assert.strictEqual(r.status, 301);
  assert.strictEqual(r.headers.location, base + '/?x=1');
});

test('relais : préfixe retiré, en-têtes de saut retirés, préfixe transmis', async () => {
  const r = await appel(base + '/echo?q=2', { headers: { 'Proxy-Authorization': 'Basic x' } });
  assert.strictEqual(r.status, 200);
  const j = JSON.parse(r.body);
  assert.strictEqual(j.url, '/echo?q=2');
  assert.match(j.host, /^127\.0\.0\.1:181\d\d$/);
  assert.strictEqual(j.prefixe, base);
  assert.strictEqual(j.connexion, null);
});

test('relais : l\'origine publique du lien devient locale, une autre origine reste intacte', async () => {
  // Page du prototype qui ajoute une donnée : le projet compare l'origine à son hôte local (403 sinon).
  const h = { Host: 'prototype.z12labs.cloud', 'X-Forwarded-Proto': 'https' };
  const r = await appel(base + '/echo', { method: 'POST', body: '{}', headers: Object.assign({ Origin: 'https://prototype.z12labs.cloud', Referer: 'https://prototype.z12labs.cloud' + base + '/', 'Content-Type': 'application/json' }, h) });
  const j = JSON.parse(r.body);
  assert.match(j.origin, /^http:\/\/127\.0\.0\.1:181\d\d$/);
  assert.strictEqual(j.origin, 'http://' + j.host);
  assert.strictEqual(j.referer, 'http://' + j.host + base + '/');
  assert.strictEqual(j.hotePublic, 'prototype.z12labs.cloud');
  // Un autre site garde son origine : le projet continue de le refuser.
  for (const origine of ['https://evil.example', 'https://prototype.z12labs.cloud.evil.example', 'http://prototype.z12labs.cloud']) {
    const x = JSON.parse((await appel(base + '/echo', { method: 'POST', body: '{}', headers: Object.assign({ Origin: origine }, h) })).body);
    assert.strictEqual(x.origin, origine, origine);
  }
});

test('API réelle : lecture, écriture, persistance dans le dossier data', async () => {
  const avant = await appel(base + '/api/v1/livres');
  assert.strictEqual(avant.status, 200);
  assert.deepStrictEqual(JSON.parse(avant.body), [{ titre: 'Les Belles-Soeurs' }]);
  assert.strictEqual(avant.headers['x-frame-options'], undefined);
  assert.strictEqual(avant.headers['x-robots-tag'], 'noindex, nofollow');
  const ecrit = await appel(base + '/api/v1/livres', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ titre: 'Kamouraska' }) });
  assert.strictEqual(ecrit.status, 201);
  assert.ok(JSON.parse((await appel(base + '/api/v1/livres')).body).some((l) => l.titre === 'Kamouraska'));
  assert.ok(fs.existsSync(path.join(RUNTIME, PID, 'data', 'livres.json')));
});

test('redirections et cookies ramenés sous le préfixe', async () => {
  const r = await appel(base + '/redir');
  assert.strictEqual(r.status, 302);
  assert.strictEqual(r.headers.location, base + '/cible');
  assert.match(r.headers['set-cookie'][0], new RegExp('Path=' + base.replace(/\//g, '\\/') + '\\/'));
});

test('fichiers statiques quand le back-end répond 404', async () => {
  const racine = await appel(base + '/');
  assert.strictEqual(racine.status, 200);
  assert.match(racine.headers['content-type'], /^text\/html/);
  assert.match(racine.body, /Bibliotheque/);
  const css = await appel(base + '/styles.css');
  assert.strictEqual(css.status, 200);
  assert.match(css.headers['content-type'], /^text\/css/);
});

test('jamais de fichier caché, hors de la copie, lien symbolique ou sortie interne', async () => {
  for (const chemin of ['/.env', '/.git/HEAD', '/..%2f..%2fprototype.key', '/%2e%2e/%2e%2e/prototype.key', '/lien.txt', '/sorties/rapport.txt', '/serveur/../.env']) {
    const r = await appel(base + chemin);
    assert.strictEqual(r.status, 404, chemin);
    assert.strictEqual(r.body, 'absent', chemin);
  }
  const app = path.join(RUNTIME, PID, 'app');
  assert.ok(!fs.existsSync(path.join(app, '.git')));
  assert.ok(!fs.existsSync(path.join(app, 'sorties')));
  assert.ok(!fs.existsSync(path.join(app, 'lien.txt')));
  assert.strictEqual(P.fichierStatique(app, '/../../prototype.key'), null);
  assert.strictEqual(P.fichierStatique(app, '/%00index.html'), null);
  assert.strictEqual(P.fichierStatique(app, '/serveur'), null);
  assert.strictEqual(P.fichierStatique(app, '/'), path.join(app, 'index.html'));
});

test('corps de plus de 1 Mo : 413', async () => {
  const r = await appel(base + '/api/v1/livres', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: 'x'.repeat(1024 * 1024 + 10) });
  assert.strictEqual(r.status, 413);
});

test('démarrage en échec : 502 avec les dernières lignes du journal, échappées', async () => {
  const r = await appel('/p/' + PID_KO + '/' + P.jeton(SECRET, PID_KO) + '/');
  assert.strictEqual(r.status, 502);
  assert.match(r.body, /&lt;b&gt;base absente&lt;\/b&gt;/);
  assert.ok(!r.body.includes('<b>base absente'));
});

test('nouvelle tête Git : la copie est refaite, les données repartent à zéro (prototype jetable)', async () => {
  fs.writeFileSync(path.join(D1, 'index.html'), '<!doctype html><title>Version 2</title>');
  assert.match((await appel(base + '/')).body, /Bibliotheque/);
  fs.writeFileSync(path.join(D1, '.git/refs/heads/main'), '2'.repeat(40) + '\n');
  assert.match((await appel(base + '/')).body, /Version 2/);
  assert.ok(!JSON.parse((await appel(base + '/api/v1/livres')).body).some((l) => l.titre === 'Kamouraska'));
});

test('au plus N prototypes : le moins récent est arrêté', async () => {
  assert.ok(svc.actifs.has(PID));
  assert.strictEqual((await appel('/p/' + PID2 + '/' + P.jeton(SECRET, PID2) + '/api/v1/livres')).status, 200);
  assert.strictEqual(svc.actifs.size, 2);
  svc.actifs.get(PID).dernier = 1;
  await svc.assurer(PID_KO).catch(() => {});
  assert.ok(!svc.actifs.has(PID));
  assert.ok(svc.actifs.has(PID2));
});

test('prototype inactif arrêté par le moissonneur', async () => {
  assert.strictEqual((await appel(base + '/echo')).status, 200);
  assert.ok(svc.actifs.has(PID));
  const enfant = svc.actifs.get(PID).enfant;
  svc.moissonner(Date.now() + 901 * 1000);
  assert.strictEqual(svc.actifs.size, 0);
  await new Promise((r) => (enfant.exitCode !== null || enfant.signalCode !== null ? r() : enfant.once('exit', r)));
});

test('projet absent ou lien symbolique : 404', async () => {
  const faux = 'p-20261213-010206-aaaa';
  fs.symlinkSync(D1, path.join(PROJETS, faux));
  assert.strictEqual((await appel('/p/' + faux + '/' + P.jeton(SECRET, faux) + '/')).status, 404);
  const absent = 'p-20261213-010207-bbbb';
  assert.strictEqual((await appel('/p/' + absent + '/' + P.jeton(SECRET, absent) + '/')).status, 404);
});

test('point d entrée : scripts.start puis candidats', () => {
  assert.strictEqual(P.pointEntree(path.join(RUNTIME, PID, 'app')), 'serveur/src/index.js');
  const vide = fs.mkdtempSync(path.join(RACINE, 'vide-'));
  assert.strictEqual(P.pointEntree(vide), null);
});

// 23 déc. 2026 : une construction en échec (non enregistrée) ne part plus en ligne avec le clone.
test('copie d’un commit : les fichiers non enregistrés de l’arbre de travail ne sont pas servis', () => {
  const { execFileSync } = require('node:child_process');
  const Srv = require('../server.cjs');
  const src = fs.mkdtempSync(path.join(os.tmpdir(), 'commit-src-'));
  const g = (...a) => execFileSync('git', ['-C', src, ...a], { stdio: 'pipe' }).toString().trim();
  g('init', '-q'); g('config', 'user.email', 't@t'); g('config', 'user.name', 't');
  fs.mkdirSync(path.join(src, 'serveur'));
  fs.writeFileSync(path.join(src, 'index.html'), 'version validée');
  fs.writeFileSync(path.join(src, 'serveur', 'index.js'), '// ok');
  g('add', '-A'); g('commit', '-q', '-m', 'v1');
  const sha = g('rev-parse', 'HEAD');
  fs.writeFileSync(path.join(src, 'index.html'), 'construction en échec');
  fs.writeFileSync(path.join(src, 'brouillon.js'), 'non enregistré');
  fs.symlinkSync('/etc/passwd', path.join(src, 'lien'));
  const dest = fs.mkdtempSync(path.join(os.tmpdir(), 'commit-dest-'));
  try {
    Srv.copierCommit(src, sha, path.join(dest, 'app'));
    assert.strictEqual(fs.readFileSync(path.join(dest, 'app', 'index.html'), 'utf8'), 'version validée');
    assert.ok(fs.existsSync(path.join(dest, 'app', 'serveur', 'index.js')));
    assert.ok(!fs.existsSync(path.join(dest, 'app', 'brouillon.js')));
    assert.ok(!fs.existsSync(path.join(dest, 'app', 'lien')));
    assert.ok(!fs.existsSync(path.join(dest, 'app', '.git')));
    assert.throws(() => Srv.copierCommit(src, 'pas-un-sha', path.join(dest, 'x')), /commit invalide/);
  } finally {
    fs.rmSync(src, { recursive: true, force: true }); fs.rmSync(dest, { recursive: true, force: true });
  }
});

test('le prototype vise la dernière construction réussie, pas un point de reprise en échec', () => {
  const { execFileSync } = require('node:child_process');
  const Srv = require('../server.cjs');
  const src = fs.mkdtempSync(path.join(os.tmpdir(), 'ref-src-'));
  const g = (...a) => execFileSync('git', ['-C', src, ...a], { stdio: 'pipe' }).toString().trim();
  try {
    g('init', '-q'); g('config', 'user.email', 't@t'); g('config', 'user.name', 't');
    fs.writeFileSync(path.join(src, 'index.html'), 'réussie'); g('add', '-A'); g('commit', '-q', '-m', 'Construction par Claude');
    const ok = g('rev-parse', 'HEAD');
    assert.strictEqual(Srv.teteConstruite(src), null, 'sans référence : repli sur HEAD');
    g('update-ref', 'refs/mondev/construction-reussie', ok);
    fs.writeFileSync(path.join(src, 'index.html'), 'en échec'); g('add', '-A'); g('commit', '-q', '-m', 'Point de reprise : construction en echec');
    assert.strictEqual(Srv.teteConstruite(src), 'git:' + ok);
    assert.notStrictEqual(Srv.teteProjet(src), 'git:' + ok);
    const dest = path.join(src, '..', path.basename(src) + '-app');
    Srv.copierCommit(src, ok, dest);
    assert.strictEqual(fs.readFileSync(path.join(dest, 'index.html'), 'utf8'), 'réussie');
    fs.rmSync(dest, { recursive: true, force: true });
  } finally { fs.rmSync(src, { recursive: true, force: true }); }
});
