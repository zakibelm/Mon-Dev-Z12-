'use strict';
// « Valider et livrer » : validation + production vérifiée + dépôt GitHub en un appel ; prototype retiré
// seulement après l'envoi réussi. Faux GitHub et faux service de prototypes : aucun appel réseau réel.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { execFileSync } = require('node:child_process');
const Proto = require('../prototypes.cjs');
const Pub = require('../publication.cjs');

const JETON = 'github_pat_' + 'x'.repeat(30);
const PID = 'p-20261222-100000-ab12';

function git(d, ...a) { return execFileSync('git', ['-C', d, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { stdio: 'pipe' }); }

async function banc(t, o) {
  o = Object.assign({ mode: 'front', jeton: true }, o);
  const r = fs.mkdtempSync(path.join(os.tmpdir(), 'livr-'));
  const d = path.join(r, 'projets', PID);
  fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, 'index.html'), '<html><head></head><body><div data-mondev-demo>DÉMO</div><h1>Salon</h1></body></html>');
  git(d, 'init', '-q', '-b', 'main'); git(d, 'add', '-A'); git(d, 'commit', '-q', '-m', 'init');
  const projet = { id: PID, titre: 'Salon Été : réservation', etat: 'construit', phase: 'complet', mode_eff: o.mode,
    bilan: [{ controle: 'tests', statut: 'pass', compteurs: { tests: 3, pass: 3 } }, { controle: 'secrets', statut: 'pass', compteurs: { alertes: 0 } }],
    relecture: { verdict: 'REVISE', remarques: [{ id: 'R1', gravite: o.gravite || 'medium', constat: 'x' }] } };
  fs.writeFileSync(path.join(r, 'turns.json'), JSON.stringify({ projets: [projet] }));
  fs.writeFileSync(path.join(r, 'cle'), 'secret');
  const env = { MONDEV_PUB_DIR: path.join(r, 'pub'), MONDEV_PROJECTS: path.join(r, 'projets'), MONDEV_TURNS: path.join(r, 'turns.json'),
    MONDEV_PROTO_SOCKET: path.join(r, 's'), MONDEV_PROTO_SECRET_FILE: path.join(r, 'cle') };
  if (o.jeton) env.GITHUB_TOKEN = JETON;
  const retires = [];
  const service = http.createServer((q, s) => { if (q.url.startsWith('/__admin/retirer/')) retires.push(q.url.split('/').pop()); s.end('{}'); });
  await new Promise((ok) => service.listen(env.MONDEV_PROTO_SOCKET, ok));
  const gh = { depots: Object.assign({}, o.depots), panne: false, prod: 200, arbre: null, n: 0 };
  const rep = (status, obj) => ({ status, text: async () => JSON.stringify(obj) });
  const fetch = async (url, q) => {
    const u = new URL(url); const m = (q && q.method) || 'GET';
    if (u.hostname === 'api.z12labs.cloud') return rep(gh.prod, {});
    if (u.hostname !== 'api.github.com') throw new Error('hôte inattendu ' + u.hostname);
    if (gh.panne) return rep(503, { message: 'indisponible' });
    if (u.pathname === '/user/repos') {
      const b = JSON.parse(q.body);
      if (gh.depots[b.name]) return rep(422, { message: 'Repository creation failed.' });
      gh.depots[b.name] = b;
      return rep(201, { full_name: 'zaki/' + b.name, default_branch: 'main', html_url: 'https://github.com/zaki/' + b.name });
    }
    if (m === 'GET') return rep(200, { object: { sha: 'p' }, default_branch: 'main' });
    if (u.pathname.endsWith('/trees')) gh.arbre = JSON.parse(q.body).tree;
    return rep(m === 'PATCH' ? 200 : 201, { sha: 's' + (++gh.n) });
  };
  t.after(() => { service.close(); fs.rmSync(r, { recursive: true, force: true }); });
  const appel = (methode, url) => new Promise((ok) => {
    Proto.routes({ method: methode, url, headers: {} }, {}, true, (_, status, j) => ok({ status, j }), { env, fetch, projets: () => [projet] });
  });
  return { d, env, gh, retires, appel, destination: (x) => Pub.choisirDestination(Pub.config(env), fetch, PID, x), livrer: () => appel('POST', '/api/prototypes/' + PID + '/livrer'), etat: () => Pub.vueProjet(Pub.config(env), PID) };
}

test('un clic : version validée, dépôt privé créé et rempli, prototype gardé en ligne (Zaki le retire)', async (t) => {
  const b = await banc(t);
  const r = await b.livrer();
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.j.github.depot, 'zaki/salon-ete');
  assert.strictEqual(b.gh.depots['salon-ete'].private, true);
  assert.ok(b.gh.arbre.some((f) => f.path === 'index.html'));
  assert.ok(b.etat().valide);
  assert.strictEqual(b.etat().vercel, null, 'aucune mise en ligne');
  assert.deepStrictEqual(b.retires, [], 'jamais de retrait automatique : un mois au plus, ou le bouton');
  const l = (await b.appel('GET', '/api/prototypes')).j.prototypes[0];
  assert.deepStrictEqual([l.valide, l.github.depot], [true, 'zaki/salon-ete']);
});

test('nom de dépôt déjà pris : un seul autre essai, avec l’identifiant du projet', async (t) => {
  const b = await banc(t, { depots: { 'salon-ete': {} } });
  assert.strictEqual((await b.livrer()).j.github.depot, 'zaki/salon-ete-ab12');
});

test('GitHub non connecté : rien n’est validé ni retiré', async (t) => {
  const b = await banc(t, { jeton: false });
  const r = await b.livrer();
  assert.strictEqual(r.status, 412);
  assert.match(r.j.message, /GitHub n’est pas connecté/);
  assert.strictEqual(b.etat().valide, false);
  assert.deepStrictEqual(b.retires, []);
});

test('remarque grave : livraison refusée, aucun dépôt', async (t) => {
  const b = await banc(t, { gravite: 'high' });
  assert.deepStrictEqual([(await b.livrer()).status, b.gh.depots, b.retires], [409, {}, []]);
});

test('panne GitHub : prototype gardé, puis reprise au clic suivant', async (t) => {
  const b = await banc(t);
  b.gh.panne = true;
  const r = await b.livrer();
  assert.strictEqual(r.status, 502);
  assert.match(r.j.message, /prototype reste en ligne/);
  assert.deepStrictEqual(b.retires, []);
  b.gh.panne = false;
  assert.strictEqual((await b.livrer()).status, 200);
  assert.deepStrictEqual(b.retires, []);
});

test('Full stack : production en panne, rien ne part sur GitHub', async (t) => {
  const b = await banc(t, { mode: 'fullstack' });
  b.gh.prod = 502;
  assert.deepStrictEqual([(await b.livrer()).status, b.gh.depots, b.retires], [502, {}, []]);
  b.gh.prod = 200;
  assert.strictEqual((await b.livrer()).status, 200);
});

test('projet reconstruit après la validation : l’ancienne version ne part pas en silence', async (t) => {
  const b = await banc(t);
  await b.appel('POST', '/api/prototypes/' + PID + '/valider');
  fs.writeFileSync(path.join(b.d, 'index.html'), '<html><body>v2</body></html>');
  git(b.d, 'commit', '-qam', 'v2');
  const r = await b.livrer();
  assert.strictEqual(r.status, 409);
  assert.match(r.j.message, /reconstruit depuis la validation/);
  assert.deepStrictEqual(b.gh.depots, {});
});

test('après GitHub : domaine noté, stand-by, rien ne part en ligne ; avant GitHub : refusé', async (t) => {
  const b = await banc(t, { mode: 'fullstack' });
  // Avant validation : tout est refusé. Validé sans GitHub : « Plus tard » permis (rien ne part), domaine et Vercel refusés.
  await assert.rejects(b.destination({ type: 'attente' }), /non_valide/);
  await assert.rejects(b.destination({ type: 'domaine', domaine: 'salon-ete.ca' }), /non_valide/);
  await Pub.valider(Pub.config(b.env), PID);
  assert.strictEqual((await b.destination({ type: 'attente' })).attente !== null, true);
  await assert.rejects(b.destination({ type: 'domaine', domaine: 'salon-ete.ca' }), /github_dabord/);
  await assert.rejects(b.destination({ type: 'vercel' }), /github_dabord/);
  assert.deepStrictEqual(b.gh.depots, {}, 'rien n’est parti sur GitHub');
  await b.livrer();
  assert.strictEqual(b.etat().destination.type, 'attente', '« Plus tard » reste noté après GitHub');
  await Pub.choisirDestination(Pub.config(b.env), async () => { throw new Error('aucun réseau'); }, PID, { type: 'attente' });
  assert.strictEqual((await b.destination({ type: 'attente' })).destination.type, 'attente');
  assert.strictEqual((await b.destination({ type: 'domaine', domaine: ' https://Salon-Ete.ca/ ' })).destination.domaine, 'salon-ete.ca');
  for (const domaine of ['', 'salon', 'a b.ca', 'x.ca; rm', '../x.ca', '-a.ca']) await assert.rejects(b.destination({ type: 'domaine', domaine }), /domaine/);
  await assert.rejects(b.destination({ type: 'autre' }), /destination/);
  await assert.rejects(b.destination({ type: 'vercel' }), /vercel_non_connecte/);
  assert.strictEqual(b.etat().destination.domaine, 'salon-ete.ca', 'un échec ne change pas le choix');
  assert.strictEqual(b.etat().vercel, null);
});

test('GET refusé', async (t) => {
  const b = await banc(t);
  assert.strictEqual((await b.appel('GET', '/api/prototypes/' + PID + '/livrer')).status, 405);
});

test('domaine perso : liste demandée à mondev-domaines (domaine -> projet), retirée avec « Plus tard » ; site vitrine refusé', async (t) => {
  const b = await banc(t, { mode: 'fullstack' });
  const lire = (f) => JSON.parse(fs.readFileSync(path.join(b.env.MONDEV_PUB_DIR, f), 'utf8'));
  await b.livrer();
  const v = await b.destination({ type: 'domaine', domaine: 'salon-ete.ca' });
  assert.deepStrictEqual(lire('domaines.json').domaines, { 'salon-ete.ca': PID });
  assert.strictEqual(v.domaine_etat.etat, 'en_cours', 'pas encore d’état écrit par mondev-domaines');
  // État écrit par mondev-domaines (root) : relu tel quel, et l'adresse du serveur pour le DNS.
  fs.writeFileSync(path.join(b.env.MONDEV_PUB_DIR, 'domaines-etat.json'), JSON.stringify({ ip: '203.0.113.10',
    domaines: { 'salon-ete.ca': { pid: PID, etat: 'dns_attente', message: 'Le domaine ne pointe pas encore sur le serveur.', dns: ['198.51.100.7'] } } }));
  const e = b.etat();
  assert.strictEqual(e.ip, '203.0.113.10');
  assert.strictEqual(e.domaine_etat.etat, 'dns_attente');
  assert.deepStrictEqual(e.domaine_etat.dns, ['198.51.100.7']);
  const avant = lire('domaines.json').demande;
  await new Promise((r) => setTimeout(r, 1100));
  Pub.verifierDomaine(Pub.config(b.env), PID);
  assert.notStrictEqual(lire('domaines.json').demande, avant, '« Vérifier » réécrit la demande (déclenche mondev-domaines)');
  await b.destination({ type: 'attente' });
  assert.deepStrictEqual(lire('domaines.json').domaines, {});
  assert.throws(() => Pub.verifierDomaine(Pub.config(b.env), PID), /pas_de_domaine/);
});

test('domaine perso refusé pour un site vitrine (pas encore branché)', async (t) => {
  const b = await banc(t);
  await b.livrer();
  await assert.rejects(b.destination({ type: 'domaine', domaine: 'vitrine.ca' }), /domaine_front/);
});
