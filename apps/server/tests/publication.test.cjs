'use strict';
// Publication de production : validation du prototype, export (sans démo, orienté vers l'API du VPS),
// envoi GitHub et déploiement Vercel contre de faux fournisseurs (aucun appel réseau réel).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const http = require('node:http');
const Pub = require('../publication.cjs');

const RACINE = fs.mkdtempSync(path.join(os.tmpdir(), 'pub-test-'));
const PROJETS = path.join(RACINE, 'projets');
const ETAT = path.join(RACINE, 'publication');
const TURNS = path.join(RACINE, 'turns.json');
const PID = 'p-20261213-100000-ab12';
const PID_FRONT = 'p-20261213-100001-cd34';
const PID_ECHEC = 'p-20261213-100002-ef56';
const PID_SECRET = 'p-20261213-100003-aa77';
const PID_CODE = 'p-20261213-100004-bb88';
const PID_IGNORE = 'p-20261213-100005-cc99';
const PID_GRAVE = 'p-20261213-100006-dd00';
const env = { MONDEV_PUB_DIR: ETAT, MONDEV_PROJECTS: PROJETS, MONDEV_TURNS: TURNS, MONDEV_PROD_BASE: 'https://api.z12labs.cloud' };
test.after(() => fs.rmSync(RACINE, { recursive: true, force: true }));

const INDEX = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Bibliothèque</title></head><body>
<div class="bandeau-demo" role="note">Données de démonstration</div>
<main><h1>Bibliothèque</h1><ul id="liste"></ul></main>
<script>fetch('api/livres').then(r => r.json());</script>
</body></html>`;

function projetGit(pid, fichiers) {
  const d = path.join(PROJETS, pid);
  for (const [rel, c] of Object.entries(fichiers)) { fs.mkdirSync(path.dirname(path.join(d, rel)), { recursive: true }); fs.writeFileSync(path.join(d, rel), c); }
  const g = (...a) => execFileSync('git', ['-C', d, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { stdio: 'pipe' });
  g('init', '-q', '-b', 'main'); g('add', '-A'); g('commit', '-q', '-m', 'init');
  return d;
}
projetGit(PID, {
  'index.html': INDEX, 'styles.css': 'body{}',
  'serveur/package.json': '{"scripts":{"start":"node index.js"}}', 'serveur/index.js': '// back-end SQLite\n',
  'tests/api.test.js': '//', 'SPEC.md': 'spec', 'CONTRAT.md': 'c', 'TACHES.md': 't', 'sorties/rapport.json': '{}',
  'bac-a-sable/ui/directions.json': '{}', 'variante-a.html': '<p>a</p>', '.env': 'X=1',
  'entrees/ui/BRIEF.md': 'brief', 'references/ui/directions.html': '<p>r</p>',
});
projetGit(PID_FRONT, { 'index.html': '<p>front</p>' });
projetGit(PID_ECHEC, { 'index.html': '<p>x</p>', 'serveur/index.js': '' });
projetGit(PID_CODE, { 'index.html': '<p>c</p>' });
projetGit(PID_IGNORE, { 'index.html': '<p>i</p>' });
projetGit(PID_GRAVE, { 'index.html': '<p>g</p>' });
projetGit(PID_SECRET, { 'index.html': '<p>x</p>', 'app.js': 'const k = "ghp_' + 'A'.repeat(36) + '";' });
const bilanOk = [{ controle: 'tests', statut: 'pass', compteurs: { tests: 10, pass: 10, fail: 0 } }, { controle: 'secrets', statut: 'pass', compteurs: { alertes: 0 } }];
fs.writeFileSync(TURNS, JSON.stringify({ projets: [
  { id: PID, titre: 'Bibliothèque de quartier', etat: 'construit', phase: 'complet', mode_eff: 'fullstack', bilan: bilanOk },
  { id: PID_FRONT, titre: 'Café', etat: 'construit', phase: 'complet', mode_eff: 'front', bilan: bilanOk,
    relecture: { statut: 'terminee', verdict: 'REVISE', remarques: [{ id: 'REV-001', gravite: 'medium', constat: 'test trop permissif' }] } },
  { id: PID_CODE, titre: 'Script', etat: 'construit', phase: 'complet', mode_eff: 'code', bilan: bilanOk },
  { id: PID_IGNORE, titre: 'Ignoré', etat: 'construit', phase: 'complet', mode_eff: 'front',
    bilan: [{ controle: 'tests', statut: 'warning', compteurs: { tests: 5, pass: 4, skipped: 1 } }, bilanOk[1]] },
  { id: PID_GRAVE, titre: 'Grave', etat: 'construit', phase: 'complet', mode_eff: 'front', bilan: bilanOk,
    relecture: { statut: 'terminee', verdict: 'REVISE', remarques: [{ id: 'R-001', gravite: 'high', constat: 'données dans l’adresse' }] } },
  { id: PID_ECHEC, titre: 'Salles', etat: 'construit', phase: 'complet', mode_eff: 'fullstack', bilan: [{ controle: 'api', statut: 'fail', compteurs: {} }] },
  { id: PID_SECRET, titre: 'Secret', etat: 'construit', phase: 'complet', mode_eff: 'fullstack', bilan: bilanOk },
] }));

// Faux GitHub + faux Vercel.
function fauxFournisseurs() {
  const appels = [];
  const depots = {};
  let n = 0;
  const rep = (status, obj) => ({ status, text: async () => JSON.stringify(obj) });
  async function f(url, o) {
    o = o || {};
    const m = o.method || 'GET';
    const auth = (o.headers || {}).Authorization;
    appels.push({ url, m, auth, body: o.body });
    const u = new URL(url);
    if (u.hostname === 'api.github.com') {
      if (auth !== 'Bearer github_pat_' + 'x'.repeat(30)) return rep(401, { message: 'Bad credentials' });
      if (u.pathname === '/user') return rep(200, { login: 'zakibelm' });
      if (u.pathname === '/user/repos' && m === 'POST') {
        const b = JSON.parse(o.body);
        if (depots['zakibelm/' + b.name]) return rep(422, { message: 'name already exists on this account' });
        depots['zakibelm/' + b.name] = { prive: b.private, ref: 'init0', arbres: {} };
        return rep(201, { full_name: 'zakibelm/' + b.name, default_branch: 'main', html_url: 'https://github.com/zakibelm/' + b.name });
      }
      const r = /^\/repos\/(zakibelm\/[^/]+)(\/git\/(ref|refs|blobs|trees|commits)(?:\/heads\/main)?)?$/.exec(u.pathname);
      if (r && depots[r[1]]) {
        const d = depots[r[1]];
        if (!r[2]) return rep(200, { default_branch: 'main', html_url: 'https://github.com/' + r[1] });
        if (r[3] === 'ref') return rep(200, { object: { sha: d.ref } });
        if (r[3] === 'blobs') return rep(201, { sha: 'blob' + (++n) });
        if (r[3] === 'trees') { const t = JSON.parse(o.body).tree; const sha = 'tree' + (++n); d.arbres[sha] = t; return rep(201, { sha }); }
        if (r[3] === 'commits') { const b = JSON.parse(o.body); d.dernier = b; return rep(201, { sha: 'commit' + (++n) }); }
        if (r[3] === 'refs' && m === 'PATCH') { d.ref = JSON.parse(o.body).sha; return rep(200, { object: { sha: d.ref } }); }
      }
      return rep(404, { message: 'Not Found' });
    }
    if (u.hostname === 'api.vercel.com') {
      if (auth !== 'Bearer vercel_jeton_de_test_123') return rep(403, { error: { message: 'forbidden' } });
      if (u.pathname === '/v2/user') return rep(200, { user: { username: 'zaki' } });
      if (u.pathname === '/v2/files') {
        const sha = crypto.createHash('sha1').update(o.body).digest('hex');
        return sha === o.headers['x-vercel-digest'] ? rep(200, {}) : rep(400, { error: { message: 'digest' } });
      }
      if (u.pathname === '/v13/deployments') {
        const b = JSON.parse(o.body);
        return rep(200, { id: 'dpl_1', projectId: 'prj_1', url: b.name + '-abc123-equipe.vercel.app', alias: [b.name + '-equipe.vercel.app'], readyState: 'QUEUED' });
      }
      if (u.pathname === '/v9/projects/prj_1/domains') {
        return rep(200, { domains: [{ name: 'bibliotheque-quartier.vercel.app' }] });
      }
    }
    return rep(500, {});
  }
  return { f, appels, depots };
}
const c = () => Pub.config(env);

test('validation refusée : mode Code, preuves en échec, test ignoré, remarque grave, introuvable', async () => {
  await assert.rejects(Pub.valider(c(), PID_CODE), /pas_web/);
  await assert.rejects(Pub.valider(c(), PID_IGNORE), /tests_incomplets/);
  await assert.rejects(Pub.valider(c(), PID_GRAVE), /relecture_grave/);
  await assert.rejects(Pub.valider(c(), PID_ECHEC), /preuves_echec/);
  await assert.rejects(Pub.valider(c(), 'p-20261213-999999-ffff'), /introuvable/);
});

test('Front-end validable avec un REVISE sans remarque grave : réserves gardées, pas de back-end, export statique (D13)', async () => {
  const v = await Pub.valider(c(), PID_FRONT);
  assert.strictEqual(v.valide, true);
  assert.strictEqual(v.type, 'front');
  assert.strictEqual(v.api, null);
  assert.deepStrictEqual(v.reserves, [{ id: 'REV-001', gravite: 'medium', constat: 'test trop permissif' }]);
  const prod = await Pub.verifierProduction(c(), async () => { throw new Error('aucun appel réseau attendu'); }, PID_FRONT);
  assert.strictEqual(prod.ok, true);
  assert.strictEqual(prod.type, 'front');
  const ex = await Pub.construireExport(c(), PID_FRONT, {});
  assert.deepStrictEqual(ex.fichiers.map((f) => f.chemin).sort(), ['README.md', 'index.html']);
  const liste = JSON.parse(fs.readFileSync(path.join(ETAT, 'production.json'), 'utf8'));
  assert.strictEqual(liste.projets[PID_FRONT], undefined);
});

test('remarque grave acceptée comme compromis par Zaki : validation possible, liée au texte exact (D14)', async () => {
  await assert.rejects(Pub.valider(c(), PID_GRAVE), /relecture_grave/);
  const vue = Pub.vueProjet(c(), PID_GRAVE);
  assert.deepStrictEqual(vue.graves.map((r) => [r.id, r.acceptee]), [['R-001', false]]);
  assert.throws(() => Pub.accepterCompromis(c(), PID_GRAVE, 'R-999'), /remarque_inconnue/);
  const v = Pub.accepterCompromis(c(), PID_GRAVE, 'R-001');
  assert.strictEqual(v.compromis[0].id, 'R-001');
  assert.strictEqual(v.compromis[0].par, 'Zaki');
  // Un accord sur un autre texte ne vaut pas : la relecture modifiée bloque de nouveau.
  assert.strictEqual(Pub.motifNonValidable({ id: PID_GRAVE, etat: 'construit', phase: 'complet', mode_eff: 'front', bilan: bilanOk,
    relecture: { statut: 'terminee', verdict: 'REVISE', remarques: [{ id: 'R-001', gravite: 'high', constat: 'autre défaut' }] } }, v.compromis), 'relecture_grave');
  const ok = await Pub.valider(c(), PID_GRAVE);
  assert.strictEqual(ok.valide, true);
});

test('validation : commit figé et liste de production écrite', async () => {
  const v = await Pub.valider(c(), PID);
  assert.strictEqual(v.valide, true);
  assert.strictEqual(v.api, 'https://api.z12labs.cloud/a/' + PID + '/api/');
  const liste = JSON.parse(fs.readFileSync(path.join(ETAT, 'production.json'), 'utf8'));
  const tete = execFileSync('git', ['-C', path.join(PROJETS, PID), 'rev-parse', 'HEAD']).toString().trim();
  assert.strictEqual(liste.projets[PID].tete, tete);
  // Code d'installation du premier compte en production : généré, transmis par la liste, montré au propriétaire.
  assert.match(liste.projets[PID].installation, /^[A-Za-z0-9_-]{24,64}$/);
  assert.strictEqual(v.installation, liste.projets[PID].installation);
});

test('export par défaut : interface seulement, sans démo, orientée vers l’API du VPS', async () => {
  const ex = await Pub.construireExport(c(), PID, {});
  const noms = ex.fichiers.map((f) => f.chemin);
  assert.deepStrictEqual(noms, ['README.md', '_redirects', 'config-api.js', 'index.html', 'styles.css', 'vercel.json']);
  const index = ex.fichiers.find((f) => f.chemin === 'index.html').contenu.toString();
  assert.ok(!/d[ée]mo/i.test(index), 'mention démo retirée');
  assert.strictEqual(ex.demo.retraits, 1);
  assert.match(index, /<head[^>]*>\n<script src="config-api.js"><\/script>/);
  const conf = ex.fichiers.find((f) => f.chemin === 'config-api.js').contenu.toString();
  assert.match(conf, new RegExp('window.MONDEV_API = "https://api.z12labs.cloud/a/' + PID + '/";'));
  const vj = JSON.parse(ex.fichiers.find((f) => f.chemin === 'vercel.json').contenu.toString());
  assert.deepStrictEqual(vj.rewrites, [{ source: '/api/:path*', destination: 'https://api.z12labs.cloud/a/' + PID + '/api/:path*' }]);
  assert.match(ex.fichiers.find((f) => f.chemin === 'README.md').contenu.toString(), /SQLite propre à ce projet/);
});

test('config-api.js : les appels relatifs api/... partent vers le VPS, les autres ne bougent pas', async () => {
  const ex = await Pub.construireExport(c(), PID, {});
  const conf = ex.fichiers.find((f) => f.chemin === 'config-api.js').contenu.toString();
  const vus = [];
  const window = { fetch: (u) => { vus.push(u); return Promise.resolve(); } };
  vm.runInNewContext(conf, { window, location: { origin: 'https://site.vercel.app' }, URL, Request: undefined });
  window.fetch('api/livres'); window.fetch('/api/livres?x=1'); window.fetch('./api/livres'); window.fetch('https://autre.ca/api/x'); window.fetch('styles.css');
  const b = 'https://api.z12labs.cloud/a/' + PID + '/';
  assert.deepStrictEqual(vus, [b + 'api/livres', b + 'api/livres?x=1', b + 'api/livres', 'https://autre.ca/api/x', 'styles.css']);
});

test('export « le client prend le back-end » : serveur/ et tests inclus, toujours relié au VPS', async () => {
  const ex = await Pub.construireExport(c(), PID, { choix: 'client' });
  const noms = ex.fichiers.map((f) => f.chemin);
  assert.ok(noms.includes('serveur/index.js') && noms.includes('tests/api.test.js'));
  assert.ok(!noms.some((n) => /SPEC|CONTRAT|TACHES|sorties|bac-a-sable|variante|\.env/.test(n)));
  assert.match(ex.fichiers.find((f) => f.chemin === 'config-api.js').contenu.toString(), /api\.z12labs\.cloud/);
});

test('export refusé si un fichier contient un secret', async () => {
  await Pub.valider(c(), PID_SECRET);
  await assert.rejects(Pub.construireExport(c(), PID_SECRET, {}), (e) => e.message === 'secrets' && e.fichier === 'app.js');
});

test('jetons : format vérifié, jamais renvoyés, fichier 0600', async () => {
  assert.strictEqual(Pub.enregistrerJeton(c(), 'github', 'pas-un-jeton'), 'format');
  assert.strictEqual(Pub.enregistrerJeton(c(), 'github', 'github_pat_' + 'x'.repeat(30)), null);
  const st = fs.statSync(path.join(ETAT, 'jetons.json'));
  assert.strictEqual(st.mode & 0o777, 0o600);
  const { f } = fauxFournisseurs();
  const e = await Pub.etatConnexions(c(), f, true);
  assert.deepStrictEqual(e.github, { nom: 'GitHub', connecte: true, source: 'parametres', compte: 'zakibelm', erreur: null });
  assert.strictEqual(e.vercel.connecte, false);
  assert.ok(!JSON.stringify(e).includes('github_pat_'));
  const envServeur = Object.assign({}, env, { VERCEL_TOKEN: 'mauvais_jeton_vercel_00' });
  const e2 = await Pub.etatConnexions(Pub.config(envServeur), f, true);
  assert.strictEqual(e2.vercel.source, 'serveur');
  assert.strictEqual(e2.vercel.erreur, 'jeton_refuse');
});

test('Vercel sans GitHub : refusé ; GitHub sans jeton : 412', async () => {
  const { f } = fauxFournisseurs();
  await assert.rejects(Pub.deployerVercel(Pub.config(Object.assign({}, env, { VERCEL_TOKEN: 'vercel_jeton_de_test_123' })), f, PID), /github_dabord/);
  const sansJeton = Pub.config(Object.assign({}, env, { MONDEV_PUB_DIR: path.join(RACINE, 'vide') }));
  await assert.rejects(Pub.publierGithub(sansJeton, f, PID, { nom: 'x-y' }), (e) => e.status === 412);
});

test('GitHub : dépôt privé créé, interface poussée en un commit, puis mise à jour sans recréer', async () => {
  const { f, appels, depots } = fauxFournisseurs();
  await assert.rejects(Pub.publierGithub(c(), f, PID, { nom: 'Mauvais Nom!' }), /nom/);
  const v = await Pub.publierGithub(c(), f, PID, { nom: 'bibliotheque-quartier' });
  assert.strictEqual(v.github.depot, 'zakibelm/bibliotheque-quartier');
  assert.strictEqual(depots['zakibelm/bibliotheque-quartier'].prive, true);
  const d = depots['zakibelm/bibliotheque-quartier'];
  assert.deepStrictEqual(d.dernier.parents, ['init0']);
  const arbre = d.arbres[d.dernier.tree].map((x) => x.path);
  assert.ok(arbre.includes('index.html') && arbre.includes('config-api.js') && !arbre.includes('serveur/index.js'));
  assert.ok(appels.some((a) => a.m === 'PATCH' && /refs\/heads\/main$/.test(a.url)));
  const avant = appels.filter((a) => a.url.endsWith('/user/repos')).length;
  const v2 = await Pub.publierGithub(c(), f, PID, { choix: 'client' });
  assert.strictEqual(appels.filter((a) => a.url.endsWith('/user/repos')).length, avant, 'pas de second dépôt');
  assert.strictEqual(v2.choix, 'client');
  assert.ok(d.arbres[d.dernier.tree].some((x) => x.path === 'serveur/index.js'));
  assert.ok(appels.every((a) => !String(a.body || '').includes('github_pat_')), 'jeton jamais dans un corps');
});

test('Vercel : fichiers envoyés avec leur empreinte, déploiement de production, adresse .vercel.app', async () => {
  const { f, appels } = fauxFournisseurs();
  const cv = Pub.config(Object.assign({}, env, { VERCEL_TOKEN: 'vercel_jeton_de_test_123' }));
  const v = await Pub.deployerVercel(cv, f, PID);
  assert.strictEqual(v.vercel.url, 'https://bibliotheque-quartier.vercel.app');
  const dep = appels.find((a) => a.url.includes('/v13/deployments'));
  const b = JSON.parse(dep.body);
  assert.strictEqual(b.target, 'production');
  assert.ok(b.files.some((x) => x.file === 'vercel.json') && b.files.some((x) => x.file === 'serveur/index.js'));
  assert.strictEqual(appels.filter((a) => a.url.includes('/v2/files')).length, b.files.length);
});

test('nom de dépôt proposé : court, sans accents ni sous-titre', () => {
  assert.strictEqual(Pub.slug('Bibliothèque de quartier — une petite application full stack'), 'bibliotheque-de-quartier');
  assert.strictEqual(Pub.slug('Réservation de salles'), 'reservation-de-salles');
  assert.ok(Pub.slug('a'.repeat(30) + ' ' + 'b'.repeat(30)).length <= 40);
});

test('domaine public Vercel : personnalisé, puis <nom>.vercel.app, jamais l’alias d’équipe', () => {
  assert.strictEqual(Pub.choisirDomaine(['app-zaks-projects-f05d04ab.vercel.app', 'app.vercel.app'], 'app'), 'app.vercel.app');
  assert.strictEqual(Pub.choisirDomaine(['app.vercel.app', 'biblio.client.ca'], 'app'), 'biblio.client.ca');
  assert.strictEqual(Pub.choisirDomaine([], 'app'), '');
});

test('retrait du démo : bandeau marqué data-mondev-demo, texte long gardé et signalé', () => {
  const r = Pub.retirerDemo('<header><span data-mondev-demo>Démo</span><h1>Titre</h1></header><p class="note-demo">' + 'x'.repeat(400) + ' démo</p>');
  assert.strictEqual(r.retraits, 1);
  assert.ok(!r.html.includes('data-mondev-demo'));
  assert.strictEqual(r.restes.length, 1);
});

// Routes HTTP montées sur le vrai serveur de l'API.
test('routes : écriture refusée sur TCP, lecture de l’état sans jeton exposé', async () => {
  Object.assign(process.env, env);
  const { makeServer } = require('../server.cjs');
  const ro = makeServer(false);
  await new Promise((r) => ro.listen(0, '127.0.0.1', r));
  const port = ro.address().port;
  const get = (p, m) => new Promise((resolve) => {
    const req = http.request({ host: '127.0.0.1', port, path: p, method: m || 'GET', headers: { 'Content-Type': 'application/json' } }, (res) => {
      let d = ''; res.on('data', (x) => { d += x; }); res.on('end', () => resolve({ status: res.statusCode, body: d }));
    });
    req.end(m && m !== 'GET' ? '{}' : undefined);
  });
  try {
    assert.strictEqual((await get('/api/publication/' + PID + '/valider', 'POST')).status, 405);
    const r = await get('/api/publication/' + PID);
    assert.strictEqual(r.status, 200);
    assert.strictEqual(JSON.parse(r.body).valide, true);
    const cx = await get('/api/publication/connexions');
    assert.ok(!cx.body.includes('github_pat_'));
    assert.strictEqual((await get('/api/publication/' + PID + '/export?choix=vps')).status, 200);
    assert.strictEqual((await get('/api/publication/xx')).status, 404);
  } finally { ro.close(); }
});

test('routes : « en attente » marque un projet validé, sans rien publier ; refusé avant validation', async () => {
  Object.assign(process.env, env);
  const { makeServer } = require('../server.cjs');
  const rw = makeServer(true);
  await new Promise((r) => rw.listen(0, '127.0.0.1', r));
  const port = rw.address().port;
  const post = (p, corps) => new Promise((resolve) => {
    const req = http.request({ host: '127.0.0.1', port, path: p, method: 'POST', headers: { 'Content-Type': 'application/json' } }, (res) => {
      let d = ''; res.on('data', (x) => { d += x; }); res.on('end', () => resolve({ status: res.statusCode, j: JSON.parse(d || '{}') }));
    });
    req.end(JSON.stringify(corps));
  });
  try {
    await Pub.valider(c(), PID);
    let r = await post('/api/publication/' + PID + '/attente', {});
    assert.strictEqual(r.status, 200);
    assert.ok(r.j.attente && r.j.attente.le);
    r = await post('/api/publication/' + PID + '/attente', { attente: false });
    assert.strictEqual(r.j.attente, null);
    assert.strictEqual((await post('/api/publication/' + PID_CODE + '/attente', {})).status, 409);
  } finally { rw.close(); }
});

test('vérification de la production : prête, absente, en panne', async () => {
  await Pub.valider(c(), PID);
  const repond = (status, corps) => async () => ({ status, text: async () => corps || '' });
  let r = await Pub.verifierProduction(c(), repond(200, '<p>ok</p>'), PID);
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.url, 'https://api.z12labs.cloud/a/' + PID + '/');
  assert.deepStrictEqual(Pub.vueProjet(c(), PID).production.ok, true);
  r = await Pub.verifierProduction(c(), repond(404, 'Aucun projet de production a cette adresse.'), PID);
  assert.strictEqual(r.ok, false); assert.match(r.raison, /ne connaît pas/);
  r = await Pub.verifierProduction(c(), repond(502, 'panne'), PID);
  assert.strictEqual(r.ok, false); assert.match(r.raison, /HTTP 502/);
  r = await Pub.verifierProduction(c(), async () => { throw new Error('ECONNREFUSED'); }, PID);
  assert.strictEqual(r.ok, false); assert.match(r.raison, /ne répond pas/);
});

test('nouvelle version : validée directement par-dessus l’ancienne, sans retrait ni coupure de la production', async () => {
  Object.assign(process.env, env);
  await Pub.valider(c(), PID);
  const racine = path.join(PROJETS, PID);
  const g = (...a) => execFileSync('git', ['-C', racine, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { stdio: 'pipe' }).toString().trim();
  const ancienne = g('rev-parse', 'HEAD');
  // Une remarque seule (PLAN.md) ou une image jointe ne construit rien : pas de « nouvelle version ».
  fs.appendFileSync(path.join(racine, 'PLAN.md'), '\n- Remarque de Zaki\n');
  fs.mkdirSync(path.join(racine, 'assets', 'remarques'), { recursive: true });
  fs.writeFileSync(path.join(racine, 'assets', 'remarques', 'logo.png'), 'x');
  g('add', '-A'); g('commit', '-q', '-m', 'Remarque de Zaki');
  const { makeServer } = require('../server.cjs');
  const ro = makeServer(false);
  await new Promise((r) => ro.listen(0, '127.0.0.1', r));
  const lire = () => new Promise((resolve) => {
    http.get({ host: '127.0.0.1', port: ro.address().port, path: '/api/publication/' + PID }, (res) => {
      let d = ''; res.on('data', (x) => { d += x; }); res.on('end', () => resolve(JSON.parse(d)));
    });
  });
  const prod = () => JSON.parse(fs.readFileSync(path.join(env.MONDEV_PUB_DIR, 'production.json'), 'utf8')).projets[PID];
  try {
    let v = await lire();
    assert.strictEqual(v.nouvelle_version, false, 'une remarque seule n’affiche pas « Valider la nouvelle version »');
    fs.writeFileSync(path.join(racine, 'nouveau.txt'), 'nouvelle version\n');
    g('add', '-A'); g('commit', '-q', '-m', 'nouvelle version');
    const nouvelle = g('rev-parse', 'HEAD');
    v = await lire();
    assert.strictEqual(v.valide, true);
    assert.strictEqual(v.nouvelle_version, true);
    assert.strictEqual(prod().tete, ancienne, 'la production sert l’ancienne version jusqu’au clic');
    await Pub.valider(c(), PID); // sans DELETE : jamais de moment sans version validée
    assert.strictEqual(prod().tete, nouvelle);
    v = await lire();
    assert.strictEqual(v.valide, true);
    assert.strictEqual(v.nouvelle_version, false);
  } finally { ro.close(); }
});
