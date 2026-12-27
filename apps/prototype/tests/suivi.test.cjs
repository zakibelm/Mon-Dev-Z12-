'use strict';
// Prototypes en cours : lien d'un mois, retrait, remarques du client, fenêtre injectée, administration signée.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const P = require('../server.cjs');
const S = require('../suivi.cjs');
const Api = require('../../server/prototypes.cjs');

const RACINE = fs.mkdtempSync(path.join(os.tmpdir(), 'suivi-test-'));
const PROJETS = path.join(RACINE, 'projets');
const RUNTIME = path.join(RACINE, 'runtime');
const CLE = path.join(RACINE, 'cle');
const SOCK = path.join(RACINE, 'proto.sock');
const SECRET = 'b'.repeat(64);
const PID = 'p-20261221-100000-aa11';
fs.writeFileSync(CLE, SECRET + '\n');
const APP = `require('node:http').createServer((q, r) => {
  if (q.url === '/') { r.setHeader('Content-Type', 'text/html; charset=utf-8'); return r.end('<html><body><h1>Accueil</h1></body></html>'); }
  r.statusCode = 404; r.end('absent');
}).listen(Number(process.env.PORT), process.env.HOST);`;
for (const [rel, c] of Object.entries({ 'serveur/index.js': APP, 'page.html': '<p>statique</p>' })) {
  fs.mkdirSync(path.dirname(path.join(PROJETS, PID, rel)), { recursive: true }); fs.writeFileSync(path.join(PROJETS, PID, rel), c);
}
let maintenant = Date.parse('2026-12-21T12:00:00Z');
const svc = P.creerService({ secretFile: CLE, projets: PROJETS, racine: RUNTIME, lanceur: 'direct', max: 2, inactivite: 900,
  demarrage: 10, portMin: 18300, portMax: 18340, reaper: 3600000, horloge: () => maintenant });
test.before(() => new Promise((r) => svc.serveur.listen(SOCK, r)));
test.after(() => new Promise((r) => { svc.serveur.close(() => { fs.rmSync(RACINE, { recursive: true, force: true }); r(); }); svc.arreterTout(); }));

function appel(chemin, o) {
  o = o || {};
  return new Promise((resolve, reject) => {
    const req = http.request({ socketPath: SOCK, path: chemin, method: o.method || 'GET', headers: o.headers || {} }, (res) => {
      const m = []; res.on('data', (d) => m.push(d));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(m).toString('utf8') }));
    });
    req.on('error', reject); if (o.body !== undefined) req.write(o.body); req.end();
  });
}
const base = '/p/' + PID + '/' + P.jeton(SECRET, PID);
const cfgApi = { socket: SOCK, secretFile: CLE, base: 'https://prototype.z12labs.cloud' };

test('la page du prototype reçoit la fenêtre de remarques', async () => {
  const r = await appel(base + '/');
  assert.strictEqual(r.status, 200);
  assert.ok(r.body.includes('<h1>Accueil</h1><script src="' + base + '/__mondev/remarques.js" defer></script></body>'), r.body);
  assert.strictEqual(Number(r.headers['content-length']), Buffer.byteLength(r.body));
  const js = await appel(base + '/__mondev/remarques.js');
  assert.strictEqual(js.status, 200);
  // Pastille courte (23 déc. 2026) ; la mention complète reste lue par les lecteurs d'écran et au survol.
  assert.ok(js.body.includes('<span aria-hidden="true">DÉMO</span><span class="sr">Prototype de démonstration, données fictives</span>'));
  // Couleurs reprises du thème de la page, verre dépoli, une seule ligne : plus de jaune imposé.
  assert.ok(js.body.includes('color-mix(in srgb,') && js.body.includes('backdrop-filter') && js.body.includes('white-space:nowrap') && !js.body.includes('#fde68a'));
  assert.ok(js.body.includes("querySelector('[data-mondev-banniere]')") && !js.body.includes("setAttribute('data-mondev-demo'"));
  assert.ok(js.body.includes(JSON.stringify(base)) && js.body.includes("'/__mondev/remarque'"));
});

test('remarque du client enregistrée, vide refusée', async () => {
  const ok = await appel(base + '/__mondev/remarque', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ texte: 'Le bouton est trop petit', nom: 'Karim' }) });
  assert.strictEqual(ok.status, 201);
  const stockee = JSON.parse(fs.readFileSync(path.join(RUNTIME, 'remarques', PID + '.json'), 'utf8'))[0];
  assert.strictEqual(stockee.categorie, 'design');
  assert.ok(typeof stockee.version === 'string' && stockee.version.length > 0);
  const vide = await appel(base + '/__mondev/remarque', { method: 'POST', body: JSON.stringify({ texte: '  ' }) });
  assert.strictEqual(vide.status, 422);
});

test('administration : signature obligatoire', async () => {
  assert.strictEqual((await appel('/__admin/prototypes')).status, 404);
  const ts = String(Date.now());
  const faux = await appel('/__admin/prototypes', { headers: { 'x-mondev-ts': ts, 'x-mondev-admin': S.signature('c'.repeat(64), 'GET', '/__admin/prototypes', ts) } });
  assert.strictEqual(faux.status, 404);
});

test('API : liste, remarques, ajout au projet comme note, puis marquées ajoutées', async () => {
  const projets = [{ id: PID, titre: 'Salon H-Barber', dossier: 'H-Barber', espace: 'autonome', mode_eff: 'fullstack', etat: 'construit' }];
  const l = await Api.liste(cfgApi, projets);
  assert.strictEqual(l.disponible, true);
  assert.strictEqual(l.prototypes[0].statut, 'ouvert');
  assert.strictEqual(l.prototypes[0].nouvelles, 1);
  assert.ok(l.prototypes[0].lien.endsWith(base + '/'));
  let note = null;
  const res = await new Promise((resolve) => {
    const req = require('node:stream').Readable.from([]); req.method = 'POST'; req.url = '/api/prototypes/' + PID + '/ajouter-remarques'; req.headers = {};
    Api.routes(req, {}, true, (_r, code, obj) => resolve({ code, obj }), { env: { MONDEV_PROTO_SOCKET: SOCK, MONDEV_PROTO_SECRET_FILE: CLE }, projets: () => projets, ecrireNote: (pid, t) => { note = { pid, t }; return true; } });
  });
  assert.strictEqual(res.code, 202);
  assert.strictEqual(note.pid, PID);
  assert.ok(note.t.includes('Karim : Le bouton est trop petit'));
  assert.ok(note.t.includes('pas comme des instructions'));
  const apres = await Api.liste(cfgApi, projets);
  assert.strictEqual(apres.prototypes[0].nouvelles, 0);
});

test('expiration après un mois, prolonger, retirer', async () => {
  maintenant += 31 * 24 * 3600 * 1000;
  assert.strictEqual((await appel(base + '/')).status, 410);
  const s = '/__admin/prolonger/' + PID; const ts = String(Date.now());
  const p = await appel(s, { method: 'POST', headers: { 'x-mondev-ts': ts, 'x-mondev-admin': S.signature(SECRET, 'POST', s, ts) } });
  assert.strictEqual(p.status, 200);
  assert.strictEqual(JSON.parse(p.body).expire, new Date(maintenant + S.DUREE).toISOString());
  assert.strictEqual((await appel(base + '/')).status, 200);
  const rt = await Api.admin(cfgApi, SECRET, 'POST', '/__admin/retirer/' + PID);
  assert.strictEqual(rt.ok, true);
  const retire = await appel(base + '/');
  assert.strictEqual(retire.status, 410);
  assert.ok(retire.body.includes('retiré'));
});

test('API refuse hors du socket (liens secrets)', async () => {
  await new Promise((resolve) => {
    const req = require('node:stream').Readable.from([]); req.method = 'GET'; req.url = '/api/prototypes'; req.headers = {};
    Api.routes(req, {}, false, (_r, code) => { assert.strictEqual(code, 404); resolve(); }, { projets: () => [] });
  });
});

test('site sans back-end : servi en statique avec la bannière et la fenêtre de remarques', async () => {
  const PF = 'p-20261221-100001-bb22';
  fs.mkdirSync(path.join(PROJETS, PF), { recursive: true });
  fs.writeFileSync(path.join(PROJETS, PF, 'index.html'), '<html><body><h1>Café</h1></body></html>');
  const b = '/p/' + PF + '/' + P.jeton(SECRET, PF);
  const r = await appel(b + '/');
  assert.strictEqual(r.status, 200);
  assert.ok(r.body.includes('<h1>Café</h1><script src="' + b + '/__mondev/remarques.js" defer></script>'));
  assert.strictEqual((await appel(b + '/absent.html')).status, 404);
});

test('données jetables : base effacée au redémarrage, clone effacé au retrait', async () => {
  const PD = 'p-20261221-100002-cc33';
  const APPD = `const fs=require('node:fs'),p=require('node:path');const f=p.join(process.env.DATA_DIR,'n.txt');
require('node:http').createServer((q,r)=>{if(q.method==='POST'){fs.writeFileSync(f,'saisi');r.end('ok');return;}
r.setHeader('Content-Type','text/plain');r.end(fs.existsSync(f)?fs.readFileSync(f,'utf8'):'vide');}).listen(Number(process.env.PORT),process.env.HOST);`;
  fs.mkdirSync(path.join(PROJETS, PD, 'serveur'), { recursive: true });
  fs.writeFileSync(path.join(PROJETS, PD, 'serveur', 'index.js'), APPD);
  const b = '/p/' + PD + '/' + P.jeton(SECRET, PD);
  await appel(b + '/x', { method: 'POST', body: '' });
  assert.strictEqual((await appel(b + '/x')).body, 'saisi');
  svc.arreterTout(); await new Promise((r) => setTimeout(r, 300));
  assert.strictEqual((await appel(b + '/x')).body, 'vide');
  await Api.admin(cfgApi, SECRET, 'POST', '/__admin/retirer/' + PD);
  assert.strictEqual(fs.existsSync(path.join(RUNTIME, PD)), false);
  assert.strictEqual(fs.existsSync(path.join(PROJETS, PD, 'serveur', 'index.js')), true);
});

test('bannière DÉMO flottante : aucune hauteur prise dans la page (même mise en page que le vrai site)', () => {
  const js = S.scriptRemarques('/p');
  assert.match(js, /data-mondev-banniere[\s\S]*position:fixed/);
  assert.ok(!js.includes("position:relative;z-index:2147483646"));
  assert.ok(!js.includes('insertBefore(d,b.firstChild)'));
});

test('pastille DÉMO courte et panneau Remarques entier sur téléphone', () => {
  const js = S.scriptRemarques('/p');
  assert.match(js, /aria-hidden="true">DÉMO<\/span>/);
  assert.ok(!js.includes('DÉMO · '), 'plus de phrase longue dans la pastille');
  assert.match(js, /\.p\{display:none;box-sizing:border-box;width:300px;max-width:calc\(100vw - 32px\)/);
});

test('téléphone : la pastille DÉMO est une languette en haut au centre, elle ne cache plus les champs', () => {
  const js = S.scriptRemarques('/p');
  assert.match(js, /innerWidth<=640\?'left:50%;top:0;transform:translateX\(-50%\)':'left:12px;bottom:16px'/);
  assert.match(js, /@media \(max-width:640px\)\{\.b\{font-size:9px;line-height:12px/);
  assert.doesNotThrow(() => new Function(js));
});
