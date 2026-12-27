'use strict';
// Passerelle « cartes » (D22) : deux questions permises, rien d'autre ne sort.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const C = require('../cartes.cjs');

const D = fs.mkdtempSync(path.join(os.tmpdir(), 'cartes-'));
const vus = [];
let reponse = null;
const amont = http.createServer((req, res) => { vus.push(req.url); reponse(req, res); });
let base; let fermer; const sock = path.join(D, 'cartes.sock');
const json = (o, s = 200) => (req, res) => { res.writeHead(s, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };

function demander(chemin, methode = 'GET', s = sock) {
  return new Promise((ok, ko) => {
    const r = http.request({ socketPath: s, path: chemin, method: methode }, (res) => {
      let b = ''; res.on('data', (x) => { b += x; }); res.on('end', () => ok({ statut: res.statusCode, json: JSON.parse(b) }));
    });
    r.on('error', ko); r.end();
  });
}

test.before(async () => {
  await new Promise((r) => amont.listen(0, '127.0.0.1', r));
  base = 'http://127.0.0.1:' + amont.address().port;
  fermer = C.ouvrir(sock, { geocodeur: base + '/geo', osrm: base, delai: 500, parMinute: 1000 });
  await new Promise((r) => setTimeout(r, 50));
});
test.after(() => { fermer(); amont.closeAllConnections(); amont.close(); fs.rmSync(D, { recursive: true, force: true }); });

test('adresse : le géocodeur du Québec est interrogé, réponse réduite et source citée', async () => {
  reponse = json({ candidates: [{ address: '435 Boulevard Iberville, Repentigny', location: { x: -73.45, y: 45.74 }, score: 100, attributes: { Addr_type: 'x' } }, { address: 'cassé' }] });
  const r = await demander('/adresses?q=' + encodeURIComponent('435 boulevard Iberville,  Repentigny'));
  assert.equal(r.statut, 200);
  assert.equal(r.json.candidats.length, 1);
  assert.deepEqual([r.json.candidats[0].lon, r.json.candidats[0].lat], [-73.45, 45.74]);
  assert.match(r.json.source, /CC-BY 4\.0/);
  const u = new URL(vus.at(-1), base);
  assert.equal(u.pathname, '/geo');
  assert.equal(u.searchParams.get('SingleLine'), '435 boulevard Iberville, Repentigny');
});

test('itinéraire : distance et durée par la route', async () => {
  reponse = json({ code: 'Ok', routes: [{ distance: 43812.4, duration: 2640.2 }], waypoints: [{ distance: 4.2 }, { distance: 12 }] });
  const r = await demander('/itineraire?de=-73.45,45.742&a=-73.7497,45.4577');
  assert.deepEqual([r.json.distance_m, r.json.duree_s, r.json.ecarts_m], [43812, 2640, [4, 12]]);
  assert.match(vus.at(-1), /^\/route\/v1\/driving\/-73\.45,45\.742;-73\.7497,45\.4577\?/);
});

test('itinéraire : les coordonnées telles que le géocodeur les rend (14 décimales) sont acceptées', async () => {
  reponse = json({ code: 'Ok', routes: [{ distance: 43812.4, duration: 2640.2 }], waypoints: [{ distance: 4.2 }, { distance: 12 }] });
  const r = await demander('/itineraire?de=-73.45012345678901,45.742000000000004&a=-73.7497,45.4577');
  assert.equal(r.statut, 200);
  assert.match(vus.at(-1), /^\/route\/v1\/driving\/-73\.450123,45\.742;-73\.7497,45\.4577\?/);
});

test('tout le reste est refusé sans rien envoyer à l’extérieur', async () => {
  const avant = vus.length;
  for (const [chemin, statut, methode] of [['/', 404], ['/route/v1/driving/1,2;3,4', 404], ['/adresses?q=ab', 400], ['/adresses?q=' + 'a'.repeat(201), 400],
    ['/adresses?q=abc%0Adef%00', 400], ['/itineraire?de=2.35,48.85&a=-73.7,45.4', 400], ['/itineraire?de=-73.4,45.7;-73,45&a=-73.7,45.4', 400],
    ['/itineraire?de=http://x&a=-73.7,45.4', 400], ['/itineraire', 400], ['/adresses?q=montreal', 405, 'POST']]) {
    assert.equal((await demander(chemin, methode)).statut, statut, chemin.slice(0, 60));
  }
  assert.equal(vus.length, avant);
  // « //hote » en tête d'adresse : jamais relayé vers cet hôte.
  assert.equal((await demander('//exemple.org/x')).statut, 404);
  assert.equal(vus.length, avant);
});

test('panne, lenteur, redirection, réponse énorme ou illisible : service indisponible, jamais une valeur inventée', async () => {
  const cas = [json({ error: {} }), json({}, 500), (q, s) => { setTimeout(() => s.end('{}'), 900).unref(); },
    (q, s) => { s.writeHead(302, { Location: base + '/ailleurs' }); s.end(); }, (q, s) => s.end('x'), (q, s) => s.end('"' + 'a'.repeat(300000) + '"')];
  for (const f of cas) {
    reponse = f;
    for (const chemin of ['/adresses?q=montreal', '/itineraire?de=-73.4,45.7&a=-73.7,45.4']) {
      const r = await demander(chemin);
      assert.deepEqual([r.statut, r.json.erreur.code], [503, 'SERVICE_INDISPONIBLE']);
    }
  }
  assert.ok(!vus.includes('/ailleurs'));
  reponse = json({ code: 'NoRoute' });
  assert.equal((await demander('/itineraire?de=-73.4,45.7&a=-73.7,45.4')).statut, 404);
});

test('limite par projet, puis socket retiré à la fermeture', async () => {
  const s = path.join(D, 'b.sock');
  reponse = json({ candidates: [] });
  const f = C.ouvrir(s, { geocodeur: base, osrm: base, parMinute: 2 });
  await new Promise((r) => setTimeout(r, 50));
  const statuts = [];
  for (let i = 0; i < 6; i++) statuts.push((await demander('/adresses?q=montreal', 'GET', s)).statut);
  assert.ok(statuts.includes(200) && statuts.includes(429), String(statuts));
  f();
  await assert.rejects(demander('/adresses?q=montreal', 'GET', s));
});

test('service : un projet lancé reçoit sa passerelle, et le voisin désactivé n’en a pas', async () => {
  const P = require('../server.cjs');
  const pid = 'p-20261226-010203-ab12';
  const projets = path.join(D, 'projets');
  fs.mkdirSync(path.join(projets, pid, 'serveur'), { recursive: true });
  fs.writeFileSync(path.join(projets, pid, 'index.html'), '<p>x</p>');
  fs.writeFileSync(path.join(projets, pid, 'serveur', 'index.js'), `const http = require('node:http');
http.createServer((q, s) => { const sock = process.env.CARTES_SOCKET; if (!sock) return s.end('aucune');
  http.get({ socketPath: sock, path: '/itineraire?de=-73.45,45.742&a=-73.7497,45.4577' }, (r) => r.pipe(s)).on('error', () => s.end('panne')); }).listen(process.env.PORT, process.env.HOST);`);
  fs.writeFileSync(path.join(D, 'cle'), 'a'.repeat(64));
  reponse = json({ code: 'Ok', routes: [{ distance: 43812, duration: 2640 }], waypoints: [] });
  for (const [cartes, attendu] of [[true, /"distance_m":43812/], [false, /^aucune$/]]) {
    const s = path.join(D, 'p' + cartes + '.sock');
    const svc = P.creerService({ secretFile: path.join(D, 'cle'), projets, racine: path.join(D, 'run' + cartes), lanceur: 'direct', max: 2,
      inactivite: 900, demarrage: 10, portMin: 18200, portMax: 18249, reaper: 3600000, cartes, cartesOsrm: base });
    await new Promise((r) => svc.serveur.listen(s, r));
    const corps = await new Promise((ok, ko) => http.get({ socketPath: s, path: `/p/${pid}/${P.jeton('a'.repeat(64), pid)}/api/v1/x` }, (r) => {
      let b = ''; r.on('data', (x) => { b += x; }); r.on('end', () => ok(b)); }).on('error', ko));
    svc.arreterTout(); await new Promise((r) => svc.serveur.close(r));
    assert.match(corps, attendu);
  }
});
