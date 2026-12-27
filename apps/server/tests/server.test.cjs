const os = require('os');
const path = require('path');
const http = require('http');
process.env.MONDEV_SETTINGS = path.join(os.tmpdir(), 'mondev-test-' + process.pid + '.json');
const test = require('node:test');
const assert = require('node:assert');
const { makeServer } = require('../server.cjs');
const ro = makeServer(false), rw = makeServer(true);
const sock = path.join(os.tmpdir(), 'mondev-test-' + process.pid + '.sock');
let port;
test.before(async () => {
  await new Promise((r) => ro.listen(0, '127.0.0.1', r)); port = ro.address().port;
  await new Promise((r) => rw.listen(sock, r));
});
test.after(() => { ro.close(); rw.close(); });
function call(opts, body) {
  return new Promise((resolve, reject) => {
    const req = http.request(Object.assign({ path: '/api/settings/roles' }, opts), (res) => {
      let d = ''; res.on('data', (c) => { d += c; }); res.on('end', () => resolve({ status: res.statusCode, body: d }));
    });
    req.on('error', reject); if (body !== undefined) req.write(body); req.end();
  });
}
const tcp = (method, body, ct) => call({ host: '127.0.0.1', port, method, headers: { 'Content-Type': ct || 'application/json' } }, body);
const uds = (method, body, ct, p) => call({ socketPath: sock, method, path: p || '/api/settings/roles', headers: { 'Content-Type': ct || 'application/json' } }, body);
test('lecture TCP: mode par défaut', async () => assert.deepStrictEqual(JSON.parse((await tcp('GET')).body), { mode: 'auto', testeur: 'claude' }));
test('écriture refusée sur le canal TCP (405)', async () => assert.strictEqual((await tcp('PUT', JSON.stringify({ mode: 'codex_exec' }))).status, 405));
test('écriture via socket puis relecture TCP', async () => {
  assert.strictEqual((await uds('PUT', JSON.stringify({ mode: 'alternance' }))).status, 200);
  assert.deepStrictEqual(JSON.parse((await tcp('GET')).body), { mode: 'alternance', testeur: 'claude' });
});
test('testeur: choix codex garde le mode, valeur inconnue 422', async () => {
  assert.strictEqual((await uds('PUT', JSON.stringify({ testeur: 'codex' }))).status, 200);
  assert.deepStrictEqual(JSON.parse((await tcp('GET')).body), { mode: 'alternance', testeur: 'codex' });
  assert.strictEqual((await uds('PUT', JSON.stringify({ testeur: 'gpt' }))).status, 422);
  assert.strictEqual((await uds('PUT', JSON.stringify({}))).status, 422);
});
test('mode invalide 422', async () => assert.strictEqual((await uds('PUT', JSON.stringify({ mode: 'x' }))).status, 422));
test('JSON invalide 400', async () => assert.strictEqual((await uds('PUT', '{')).status, 400));
test('type non JSON 415', async () => assert.strictEqual((await uds('PUT', 'a=b', 'text/plain')).status, 415));
test('autre route 404', async () => assert.strictEqual((await uds('GET', undefined, undefined, '/x')).status, 404));

// --- /api/subscriptions (lecture seule, booléens uniquement) ---
const _fs = require('node:fs');
const SUBS = path.join(os.tmpdir(), 'mondev-subs-' + process.pid + '.json');
process.env.MONDEV_SUBS = SUBS;
const NONE = { claude: null, chatgpt: null, updated: null };
const getSubs = () => call({ host: '127.0.0.1', port, method: 'GET', path: '/api/subscriptions' });
test.after(() => { try { _fs.unlinkSync(SUBS); } catch (e) {} });
test('abonnements: fichier valide', async () => {
  _fs.writeFileSync(SUBS, '{"claude":true,"chatgpt":false,"updated":"2026-12-01T09:34:44Z"}');
  const r = await getSubs();
  assert.strictEqual(r.status, 200);
  assert.deepStrictEqual(JSON.parse(r.body), { claude: true, chatgpt: false, updated: '2026-12-01T09:34:44Z' });
});
test('abonnements: fichier absent', async () => {
  try { _fs.unlinkSync(SUBS); } catch (e) {}
  assert.deepStrictEqual(JSON.parse((await getSubs()).body), NONE);
});
test('abonnements: fichier invalide', async () => {
  _fs.writeFileSync(SUBS, '{');
  assert.deepStrictEqual(JSON.parse((await getSubs()).body), NONE);
  _fs.writeFileSync(SUBS, '{"claude":"oui","chatgpt":true,"updated":"2026-12-01T09:34:44Z"}');
  assert.deepStrictEqual(JSON.parse((await getSubs()).body), NONE);
  _fs.writeFileSync(SUBS, '{"claude":true,"chatgpt":true,"updated":"hier"}');
  assert.deepStrictEqual(JSON.parse((await getSubs()).body), NONE);
});
test('abonnements: champs en trop ignorés', async () => {
  _fs.writeFileSync(SUBS, '{"claude":true,"chatgpt":true,"updated":"2026-12-01T09:34:44Z","email":"a@b.c","token":"secret"}');
  assert.deepStrictEqual(JSON.parse((await getSubs()).body), { claude: true, chatgpt: true, updated: '2026-12-01T09:34:44Z' });
});
test('abonnements: PUT refusé sur les deux canaux (405)', async () => {
  assert.strictEqual((await call({ host: '127.0.0.1', port, method: 'PUT', path: '/api/subscriptions', headers: { 'Content-Type': 'application/json' } }, '{}')).status, 405);
  assert.strictEqual((await call({ socketPath: sock, method: 'PUT', path: '/api/subscriptions', headers: { 'Content-Type': 'application/json' } }, '{}')).status, 405);
});

// --- connexion des abonnements (demarrage/code sur socket seulement) ---
const LREQ = path.join(os.tmpdir(), 'mondev-lreq-' + process.pid + '.json');
const LDIR = path.join(os.tmpdir(), 'mondev-ldir-' + process.pid);
process.env.MONDEV_LOGIN_REQ = LREQ;
process.env.MONDEV_LOGIN_DIR = LDIR;
_fs.mkdirSync(LDIR, { recursive: true });
const rmL = () => { try { _fs.unlinkSync(LREQ); } catch (e) {} for (const f of _fs.readdirSync(LDIR)) _fs.unlinkSync(path.join(LDIR, f)); };
const setSubs = (c, g) => _fs.writeFileSync(SUBS, JSON.stringify({ claude: c, chatgpt: g, updated: '2026-12-01T09:34:44Z' }));
const postU = (p, body) => call({ socketPath: sock, method: 'POST', path: p, headers: { 'Content-Type': 'application/json' } }, body);
const postT = (p, body) => call({ host: '127.0.0.1', port, method: 'POST', path: p, headers: { 'Content-Type': 'application/json' } }, body);
const getLogin = (prov) => call({ host: '127.0.0.1', port, method: 'GET', path: '/api/subscriptions/' + prov + '/login' });
const putLogin = (prov, o) => _fs.writeFileSync(path.join(LDIR, 'login-' + prov + '.json'), JSON.stringify(o));
test.after(() => { rmL(); try { _fs.rmdirSync(LDIR); } catch (e) {} });
test('connexion: demarrage refuse si deja connecte (409)', async () => {
  setSubs(true, true); rmL();
  assert.strictEqual((await postU('/api/subscriptions/chatgpt/start')).status, 409);
  assert.strictEqual(_fs.existsSync(LREQ), false);
});
test('connexion: demarrage accepte si non connecte (202)', async () => {
  setSubs(false, false); rmL();
  assert.strictEqual((await postU('/api/subscriptions/claude/start')).status, 202);
  assert.deepStrictEqual(JSON.parse(_fs.readFileSync(LREQ, 'utf8')), { provider: 'claude', action: 'start' });
});
test('connexion: demarrage refuse si session en cours (409)', async () => {
  setSubs(false, false); rmL(); putLogin('chatgpt', { state: 'attente', url: 'https://auth.openai.com/codex/device', code: 'ABCD-1234' });
  assert.strictEqual((await postU('/api/subscriptions/chatgpt/start')).status, 409);
  assert.strictEqual(_fs.existsSync(LREQ), false);
});
test('connexion: code invalide refuse (422), code valide accepte (202)', async () => {
  rmL();
  for (const c of ['x', 'a b c d e f g h i j k', 'abc;rm -rf /ab', 'a'.repeat(201)]) assert.strictEqual((await postU('/api/subscriptions/claude/code', JSON.stringify({ code: c }))).status, 422);
  assert.strictEqual(_fs.existsSync(LREQ), false);
  assert.strictEqual((await postU('/api/subscriptions/claude/code', JSON.stringify({ code: 'abcDEF123-_#xyz' }))).status, 202);
  assert.deepStrictEqual(JSON.parse(_fs.readFileSync(LREQ, 'utf8')), { provider: 'claude', action: 'code', code: 'abcDEF123-_#xyz' });
});
test('connexion: POST refuse sur le canal TCP (405)', async () => {
  setSubs(false, false); rmL();
  assert.strictEqual((await postT('/api/subscriptions/chatgpt/start')).status, 405);
  assert.strictEqual((await postT('/api/subscriptions/claude/code', JSON.stringify({ code: 'abcDEF123-_#xyz' }))).status, 405);
  assert.strictEqual(_fs.existsSync(LREQ), false);
});
test('connexion: champs en trop et valeurs invalides ignores', async () => {
  rmL(); putLogin('chatgpt', { state: 'attente', url: 'https://auth.openai.com/codex/device', code: 'ABCD-1234', expires: '2026-12-01T10:00:00Z', token: 'secret', extra: 1 });
  assert.deepStrictEqual(JSON.parse((await getLogin('chatgpt')).body), { state: 'attente', url: 'https://auth.openai.com/codex/device', code: 'ABCD-1234', expires: '2026-12-01T10:00:00Z' });
  putLogin('claude', { state: 'attente_code', url: 'http://evil.example/x', code: '<b>x</b>', expires: 'demain' });
  assert.deepStrictEqual(JSON.parse((await getLogin('claude')).body), { state: 'attente_code' });
  putLogin('claude', { state: 'hack' });
  assert.deepStrictEqual(JSON.parse((await getLogin('claude')).body), { state: 'aucune' });
});
test('connexion: fichier absent', async () => {
  rmL();
  assert.deepStrictEqual(JSON.parse((await getLogin('claude')).body), { state: 'aucune' });
  assert.strictEqual((await call({ host: '127.0.0.1', port, method: 'GET', path: '/api/subscriptions/autre/login' })).status, 404);
});

// --- credit epuise ---
const CRED = path.join(os.tmpdir(), 'mondev-credit-' + process.pid + '.json');
const CREQ = path.join(os.tmpdir(), 'mondev-credit-req-' + process.pid + '.json');
process.env.MONDEV_CREDIT = CRED;
process.env.MONDEV_CREDIT_REQ = CREQ;
const NOWISO = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z');
const getCredit = async () => JSON.parse((await call({ host: '127.0.0.1', port, method: 'GET', path: '/api/credit' })).body);
test('credit: fichier absent => inconnu, rien d epuise', async () => {
  _fs.rmSync(CRED, { force: true });
  const j = await getCredit();
  assert.strictEqual(j.connu, false);
  assert.strictEqual(j.claude.epuise, false);
  assert.strictEqual(j.chatgpt.epuise, false);
});
test('credit: etat valide lu, champs inconnus et valeurs invalides ignores', async () => {
  _fs.writeFileSync(CRED, JSON.stringify({ claude: { epuise: true, depuis: '2026-12-01T10:00:00Z', prochain_essai: 'demain', token: 'secret' }, chatgpt: { epuise: 'oui' }, updated: NOWISO() }));
  const j = await getCredit();
  assert.strictEqual(j.connu, true);
  assert.deepStrictEqual(j.claude, { epuise: true, depuis: '2026-12-01T10:00:00Z', prochain_essai: null });
  assert.strictEqual(j.chatgpt.epuise, false);
  assert.ok(!JSON.stringify(j).includes('secret'));
});
test('credit: etat trop ancien => inconnu', async () => {
  _fs.writeFileSync(CRED, JSON.stringify({ claude: { epuise: false }, chatgpt: { epuise: false }, updated: '2020-01-01T00:00:00Z' }));
  assert.strictEqual((await getCredit()).connu, false);
});
test('credit: remise a zero acceptee sur le socket, refusee sur TCP', async () => {
  _fs.rmSync(CREQ, { force: true });
  assert.strictEqual((await postT('/api/credit/claude/clear')).status, 405);
  assert.strictEqual(_fs.existsSync(CREQ), false);
  assert.strictEqual((await postU('/api/credit/claude/clear')).status, 202);
  assert.deepStrictEqual(JSON.parse(_fs.readFileSync(CREQ, 'utf8')), { provider: 'claude' });
  assert.strictEqual((await postU('/api/credit/autre/clear')).status, 404);
});
test('credit: detecteur, echec epuise detecte, succes et avertissement ignores', () => {
  const { execFileSync } = require('node:child_process');
  const T = _fs.mkdtempSync(path.join(os.tmpdir(), 'mc-'));
  const mk = (n, prov, status, file, txt) => {
    _fs.mkdirSync(path.join(T, 'a', n), { recursive: true });
    _fs.writeFileSync(path.join(T, 'a', n, 'result.json'), JSON.stringify({ provider: prov, status }));
    _fs.writeFileSync(path.join(T, 'a', n, file), txt);
  };
  const env = { ...process.env, MONDEV_CREDIT_ARTIFACTS: path.join(T, 'a'), MONDEV_CREDIT_STATE: path.join(T, 's.json'), MONDEV_CREDIT_REQ: path.join(T, 'q.json'), MONDEV_CREDIT_MEM: path.join(T, 'm', 'memo.json'), MONDEV_CREDIT_WEBHOOK: path.join(T, 'none') };
  const w = path.join(__dirname, '..', '..', '..', 'ops', 'mondev-credit-watch');
  const run = (extra) => execFileSync('python3', [w], { env: { ...env, ...extra } });
  const t0 = Math.floor(Date.now() / 1000) - 100;
  run({ MONDEV_CREDIT_NOW: String(t0) });
  const later = new Date(); later.setSeconds(later.getSeconds() + 1);
  mk('r1', 'claude', 'failed', 'stderr.txt', 'Error: usage limit reached');
  mk('r2', 'codex', 'completed', 'stdout.txt', 'usage limit reached');
  mk('r3', 'codex', 'failed', 'stderr.txt', 'Approaching usage limit');
  run({});
  const s = JSON.parse(_fs.readFileSync(path.join(T, 's.json'), 'utf8'));
  assert.strictEqual(s.claude.epuise, true);
  assert.strictEqual(s.chatgpt.epuise, false);
  _fs.writeFileSync(path.join(T, 'q.json'), JSON.stringify({ provider: 'claude' }));
  run({});
  assert.strictEqual(JSON.parse(_fs.readFileSync(path.join(T, 's.json'), 'utf8')).claude.epuise, false);
  assert.strictEqual(_fs.existsSync(path.join(T, 'q.json')), false);
  _fs.rmSync(T, { recursive: true, force: true });
});

// --- tours (plan, revue) ---
const TREQ = path.join(os.tmpdir(), 'mondev-turn-req-' + process.pid + '.json');
const TST = path.join(os.tmpdir(), 'mondev-turns-' + process.pid + '.json');
process.env.MONDEV_TURN_REQ = TREQ;
process.env.MONDEV_TURNS = TST;
const PID1 = 'p-20261201-120000-ab12';
const getTurns = async () => JSON.parse((await call({ host: '127.0.0.1', port, method: 'GET', path: '/api/turns' })).body);
test('tours: aucun fichier => liste vide', async () => {
  _fs.rmSync(TST, { force: true });
  assert.deepStrictEqual(await getTurns(), { projets: [] });
});
test('tours: ETag et 304 quand la liste n’a pas changé (rafraîchissement léger de l’Atelier)', async () => {
  _fs.writeFileSync(TST, JSON.stringify({ projets: [{ id: PID1, titre: 'Mon projet', etat: 'plan_pret' }] }));
  const get = (h) => new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port, method: 'GET', path: '/api/turns', headers: h || {} }, (res) => {
      let d = ''; res.on('data', (x) => { d += x; }); res.on('end', () => resolve({ status: res.statusCode, etag: res.headers.etag, body: d }));
    }); r.on('error', reject); r.end();
  });
  const a = await get();
  assert.strictEqual(a.status, 200); assert.match(a.etag, /^"[0-9a-f]{32}"$/);
  const b = await get({ 'If-None-Match': a.etag });
  assert.strictEqual(b.status, 304); assert.strictEqual(b.body, '');
  assert.strictEqual((await get({ 'If-None-Match': 'W/' + a.etag })).status, 304, 'ETag affaibli par la compression accepté');
  _fs.writeFileSync(TST, JSON.stringify({ projets: [{ id: PID1, titre: 'Mon projet', etat: 'revue_en_cours' }] }));
  const c = await get({ 'If-None-Match': a.etag });
  assert.strictEqual(c.status, 200); assert.notStrictEqual(c.etag, a.etag);
  assert.strictEqual(JSON.parse(c.body).projets[0].etat, 'revue_en_cours');
});
test('tours: remarques a appliquer apres livraison, entier borne', async () => {
  _fs.writeFileSync(TST, JSON.stringify({ projets: [
    { id: PIDF, titre: 'Salles', etat: 'construit', phase: 'complet', mode_eff: 'fullstack', remarques_a_appliquer: 2 },
    { id: PIDC, titre: 'Script', etat: 'construit', phase: 'complet', mode_eff: 'code', remarques_a_appliquer: 'x' }] }));
  const j = await getTurns();
  assert.strictEqual(j.projets.find((x) => x.id === PIDF).remarques_a_appliquer, 2);
  assert.strictEqual(j.projets.find((x) => x.id === PIDC).remarques_a_appliquer, 0);
});
test('tours: liste filtree, champs inconnus et etats invalides ignores', async () => {
  _fs.writeFileSync(TST, JSON.stringify({ projets: [
    { id: PID1, titre: 'Mon projet', etat: 'plan_pret', creee: '2026-12-01T12:00:00Z', message: 'ok', secret: 'x' },
    { id: '../etc', titre: 'mauvais', etat: 'plan_pret' },
    { id: 'p-20261201-120001-cd34', titre: 'bad etat', etat: 'hack' }] }));
  const j = await getTurns();
  assert.strictEqual(j.projets.length, 1);
  assert.strictEqual(j.projets[0].id, PID1);
  assert.ok(!JSON.stringify(j).includes('secret'));
});
test('tours: plan accepte sur le socket, refuse sur TCP, texte invalide 422, occupe 409', async () => {
  _fs.rmSync(TREQ, { force: true });
  assert.strictEqual((await postT('/api/turns/plan', JSON.stringify({ text: 'x' }))).status, 405);
  assert.strictEqual((await postU('/api/turns/plan', JSON.stringify({ text: '   ' }))).status, 422);
  assert.strictEqual((await postU('/api/turns/plan', JSON.stringify({ text: 'a'.repeat(4001) }))).status, 422);
  assert.strictEqual(_fs.existsSync(TREQ), false);
  assert.strictEqual((await postU('/api/turns/plan', JSON.stringify({ text: 'Une page vitrine' }))).status, 202);
  assert.deepStrictEqual(JSON.parse(_fs.readFileSync(TREQ, 'utf8')), { action: 'plan', text: 'Une page vitrine', mode: 'auto', espace: 'supervise' });
  assert.strictEqual((await postU('/api/turns/plan', JSON.stringify({ text: 'autre' }))).status, 409);
});
test('tours: plan garde un mode connu, remplace un mode inconnu par auto', async () => {
  _fs.rmSync(TREQ, { force: true });
  assert.strictEqual((await postU('/api/turns/plan', JSON.stringify({ text: 'Une app', mode: 'fullstack' }))).status, 202);
  assert.strictEqual(JSON.parse(_fs.readFileSync(TREQ, 'utf8')).mode, 'fullstack');
  _fs.rmSync(TREQ, { force: true });
  assert.strictEqual((await postU('/api/turns/plan', JSON.stringify({ text: 'Une app', mode: 'hack' }))).status, 202);
  assert.strictEqual(JSON.parse(_fs.readFileSync(TREQ, 'utf8')).mode, 'auto');
  _fs.rmSync(TREQ, { force: true });
});
test('tours: revue acceptee avec un identifiant valide seulement', async () => {
  _fs.rmSync(TREQ, { force: true });
  assert.strictEqual((await postU('/api/turns/..%2F..%2Fetc/review')).status, 404);
  assert.strictEqual((await postT('/api/turns/' + PID1 + '/review')).status, 405);
  assert.strictEqual((await postU('/api/turns/' + PID1 + '/review')).status, 202);
  assert.deepStrictEqual(JSON.parse(_fs.readFileSync(TREQ, 'utf8')), { action: 'review', id: PID1 });
  _fs.rmSync(TREQ, { force: true });
});

// --- /api/conso (consommation estimée par ccusage, lecture seule) ---
const fsConso = require('fs');
const CONSO = path.join(os.tmpdir(), 'mondev-conso-' + process.pid + '.json');
const getConso = () => call({ host: '127.0.0.1', port, method: 'GET', path: '/api/conso' });
test('conso: absente = non disponible, toujours une estimation', async () => {
  process.env.MONDEV_CONSO = CONSO + '.absent';
  assert.deepStrictEqual(JSON.parse((await getConso()).body), { disponible: false, estimation: true });
});
test('conso: fichier valide relu, champs inconnus ignorés', async () => {
  const jour = { jetons: 3500, valeur_api_usd: 0.0111, valeur_api_cad_estimee: 0.02 };
  fsConso.writeFileSync(CONSO, JSON.stringify({ source: 'ccusage 20.1.3', maj: '2026-12-12T22:00:00Z', estimation: true,
    note: 'Estimation', taux_usd_cad: 1.38, claude: { aujourdhui: jour, trente_jours: jour, par_jour: [], fenetre_5h: null },
    codex: null, secret: 'x' }));
  process.env.MONDEV_CONSO = CONSO;
  const r = JSON.parse((await getConso()).body);
  assert.strictEqual(r.disponible, true);
  assert.strictEqual(r.estimation, true);
  assert.strictEqual(r.claude.aujourdhui.jetons, 3500);
  assert.strictEqual(r.codex, null);
  assert.strictEqual(r.secret, undefined);
});
test('conso: fichier sans marque estimation refusé', async () => {
  fsConso.writeFileSync(CONSO, JSON.stringify({ maj: '2026-12-12T22:00:00Z', estimation: false }));
  process.env.MONDEV_CONSO = CONSO;
  assert.strictEqual(JSON.parse((await getConso()).body).disponible, false);
  fsConso.unlinkSync(CONSO);
});
test('conso: écriture refusée (405)', async () => {
  assert.strictEqual((await call({ host: '127.0.0.1', port, method: 'POST', path: '/api/conso', headers: { 'Content-Type': 'application/json' } }, '{}')).status, 405);
});

// --- prototype vivant, bilan Full stack, relance en double ---
const KEY = path.join(os.tmpdir(), 'mondev-proto-key-' + process.pid);
process.env.MONDEV_PROTO_SECRET_FILE = KEY;
process.env.MONDEV_PROTO_BASE = 'https://prototype.z12labs.cloud';
const PIDF = 'p-20261213-013822-ab12';
const PIDC = 'p-20261213-013823-cd34';
const getU = (p) => call({ socketPath: sock, method: 'GET', path: p });
test.after(() => { try { _fs.unlinkSync(KEY); } catch (e) {} });
test('prototype: lien secret pour un projet Full stack, sur le socket seulement', async () => {
  _fs.writeFileSync(TST, JSON.stringify({ projets: [
    { id: PIDF, titre: 'Bibliothèque', etat: 'construit', mode_eff: 'fullstack' },
    { id: PIDC, titre: 'Script', etat: 'construit', mode_eff: 'code' }] }));
  _fs.rmSync(KEY, { force: true });
  assert.strictEqual((await getU('/api/projects/' + PIDF + '/prototype')).status, 404);
  _fs.writeFileSync(KEY, 'b'.repeat(64) + '\n');
  const r = await getU('/api/projects/' + PIDF + '/prototype');
  assert.strictEqual(r.status, 200);
  const jeton = require('node:crypto').createHmac('sha256', 'b'.repeat(64)).update(PIDF).digest('hex').slice(0, 32);
  assert.deepStrictEqual(JSON.parse(r.body), { url: 'https://prototype.z12labs.cloud/p/' + PIDF + '/' + jeton + '/' });
  assert.strictEqual((await getU('/api/projects/' + PIDC + '/prototype')).status, 404);
  assert.strictEqual((await getU('/api/projects/p-20261213-000000-ffff/prototype')).status, 404);
  assert.strictEqual((await call({ host: '127.0.0.1', port, method: 'GET', path: '/api/projects/' + PIDF + '/prototype' })).status, 404);
  assert.strictEqual((await postU('/api/projects/' + PIDF + '/prototype')).status, 405);
});
test('construction: seconde demande refusée (409) pendant une construction du même projet', async () => {
  _fs.rmSync(TREQ, { force: true });
  _fs.writeFileSync(TST, JSON.stringify({ projets: [
    { id: PIDF, titre: 'Bibliothèque', etat: 'construction_en_cours', mode_eff: 'fullstack' },
    { id: PIDC, titre: 'Script', etat: 'construction_echec', mode_eff: 'code', activite: { etape: 'verification' } }] }));
  for (const [pid, action] of [[PIDF, 'build'], [PIDF, 'accept-build'], [PIDC, 'build'], [PIDC, 'accept-build']]) {
    const r = await postU('/api/turns/' + pid + '/' + action);
    assert.strictEqual(r.status, 409, pid + ' ' + action);
    assert.deepStrictEqual(JSON.parse(r.body), { error: 'en_cours' });
  }
  assert.strictEqual(_fs.existsSync(TREQ), false);
  _fs.writeFileSync(TST, JSON.stringify({ projets: [{ id: PIDF, titre: 'Bibliothèque', etat: 'construction_echec', mode_eff: 'fullstack' }] }));
  assert.strictEqual((await postU('/api/turns/' + PIDF + '/build')).status, 202);
  assert.deepStrictEqual(JSON.parse(_fs.readFileSync(TREQ, 'utf8')), { action: 'build', id: PIDF });
  _fs.rmSync(TREQ, { force: true });
});
test('bilan Full stack: contrôles du banc et motif court, zip inchangé', async () => {
  const bilan = [
    { controle: 'secrets', statut: 'pass', compteurs: { fichiers: 4, alertes: 0 } },
    { controle: 'tests', statut: 'pass', compteurs: { tests: 3, pass: 3 } },
    { controle: 'refs', statut: 'pass', compteurs: {} },
    { controle: 'interface', statut: 'fail', compteurs: {}, motif: 'aucun formulaire\npour créer une donnée' + 'x'.repeat(300) },
    { controle: 'smoke', statut: 'pass', compteurs: {}, motif: 'ignoré si réussi' },
    { controle: 'inconnu', statut: 'pass', compteurs: {} }];
  _fs.writeFileSync(TST, JSON.stringify({ projets: [
    { id: PIDF, titre: 'Bibliothèque', etat: 'construction_echec', mode_eff: 'fullstack', bilan, preuves: '/x/report.json', message: 'm'.repeat(450) },
    { id: PIDC, titre: 'Script', etat: 'construit', phase: 'complet', mode_eff: 'code', preuves: '/x/report.json',
      bilan: [bilan[0], bilan[1], { controle: 'refs', statut: 'pass', compteurs: {} }] }] }));
  const j = await getTurns();
  const p = j.projets.find((x) => x.id === PIDF);
  assert.deepStrictEqual(p.bilan.map((b) => b.controle), ['secrets', 'tests', 'refs', 'interface', 'smoke']);
  const i = p.bilan.find((b) => b.controle === 'interface');
  assert.ok(i.motif.startsWith('aucun formulaire pour créer une donnée'));
  assert.ok(i.motif.length <= 160);
  assert.strictEqual(p.bilan.find((b) => b.controle === 'smoke').motif, undefined);
  assert.strictEqual(p.message.length, 400);
  // Mode Code : un contrôle hors tests/frozen/secrets rend le zip indisponible, comme avant.
  assert.strictEqual(j.projets.find((x) => x.id === PIDC).zip_disponible, false);
});

// --- fichiers sensibles (avertissement, jamais bloquant) et relecture du diff ---
test('fichiers sensibles: projection filtrée et décision envoyée au tour', async () => {
  _fs.rmSync(TREQ, { force: true });
  _fs.writeFileSync(TST, JSON.stringify({ projets: [
    { id: PIDF, titre: 'Bibliothèque', etat: 'construit', phase: 'complet', mode_eff: 'fullstack',
      sensibles: { fichiers: [{ chemin: '.env', type: 'secret', etat: 'A' }, { chemin: 'x', type: 'autre', etat: 'A' },
        { chemin: 'Dockerfile', type: 'deploiement', etat: 'M' }], total: 2, decision: null, date: '2026-12-15T10:00:00Z' },
      relecture: { statut: 'terminee', auditeur: 'ChatGPT', verdict: 'REVISE', resume: 'r', base: 'a'.repeat(40),
        remarques: [{ id: 'F1', gravite: 'high', fichier: 'serveur/index.js', constat: 'c', correctif: 'f' }] } }] }));
  const p = (await getTurns()).projets.find((x) => x.id === PIDF);
  assert.deepStrictEqual(p.sensibles, { fichiers: [{ chemin: '.env', type: 'secret', etat: 'A' },
    { chemin: 'Dockerfile', type: 'deploiement', etat: 'M' }], total: 2, decision: null });
  assert.strictEqual(p.relecture.verdict, 'REVISE');
  assert.strictEqual(p.relecture.relancable, true);
  assert.deepStrictEqual(p.relecture.remarques[0], { id: 'F1', gravite: 'high', fichier: 'serveur/index.js', constat: 'c', correctif: 'f' });
  assert.strictEqual((await postU('/api/turns/' + PIDF + '/sensibles/refuser')).status, 202);
  assert.deepStrictEqual(JSON.parse(_fs.readFileSync(TREQ, 'utf8')), { action: 'sensibles', id: PIDF, decision: 'refuser' });
  _fs.rmSync(TREQ, { force: true });
  assert.strictEqual((await postU('/api/turns/' + PIDF + '/sensibles/effacer')).status, 404);
  assert.strictEqual((await call({ host: '127.0.0.1', port, method: 'POST', path: '/api/turns/' + PIDF + '/sensibles/accepter' })).status, 405);
  // Feu vert au clic (23 déc. 2026) : la relance de la relecture part au clic ; seul l'interrupteur d'urgence la refuse.
  const BLOC = path.join(os.tmpdir(), 'mondev-bloque-' + process.pid);
  process.env.MONDEV_TURNS_BLOCK = BLOC;
  _fs.writeFileSync(BLOC, '');
  assert.strictEqual((await postU('/api/turns/' + PIDF + '/relecture')).status, 403);
  assert.strictEqual(_fs.existsSync(TREQ), false);
  _fs.rmSync(BLOC, { force: true });
  assert.strictEqual((await postU('/api/turns/' + PIDF + '/relecture')).status, 202);
  assert.deepStrictEqual(JSON.parse(_fs.readFileSync(TREQ, 'utf8')), { action: 'relecture', id: PIDF });
  _fs.rmSync(TREQ, { force: true });
  delete process.env.MONDEV_TURNS_BLOCK;
});
test('fichiers sensibles: décision refusée pendant un travail en cours', async () => {
  _fs.rmSync(TREQ, { force: true });
  _fs.writeFileSync(TST, JSON.stringify({ projets: [
    { id: PIDF, titre: 'Bibliothèque', etat: 'construit', phase: 'complet', mode_eff: 'fullstack',
      activite: { etape: 'relecture' }, sensibles: { fichiers: [{ chemin: '.env', type: 'secret', etat: 'A' }], decision: null } }] }));
  assert.strictEqual((await postU('/api/turns/' + PIDF + '/sensibles/accepter')).status, 409);
  assert.strictEqual(_fs.existsSync(TREQ), false);
});

test('tours: plan transmet espace et dossier, refuse un dossier invalide', async () => {
  _fs.rmSync(TREQ, { force: true });
  assert.strictEqual((await postU('/api/turns/plan', JSON.stringify({ text: 'Site', espace: 'autonome', dossier: ' H-Barber / Site vitrine ', theme: ' bleu nuit et or ' }))).status, 202);
  assert.deepStrictEqual(JSON.parse(_fs.readFileSync(TREQ, 'utf8')), { action: 'plan', text: 'Site', mode: 'auto', espace: 'autonome', dossier: 'H-Barber/Site vitrine', theme: 'bleu nuit et or' });
  _fs.rmSync(TREQ, { force: true });
  // Autonome : le thème de couleurs est obligatoire à la création ; jamais de balise.
  assert.strictEqual((await postU('/api/turns/plan', JSON.stringify({ text: 'Site', espace: 'autonome' }))).status, 422);
  assert.strictEqual((await postU('/api/turns/plan', JSON.stringify({ text: 'Site', espace: 'autonome', theme: '<b>rouge</b>' }))).status, 422);
  assert.strictEqual(_fs.existsSync(TREQ), false);
  _fs.rmSync(TREQ, { force: true });
  for (const dossier of ['../x', 'a/b/c', '<script>', 'a'.repeat(61)]) {
    assert.strictEqual((await postU('/api/turns/plan', JSON.stringify({ text: 'Site', dossier }))).status, 422, dossier);
  }
  assert.strictEqual((await postU('/api/turns/plan', JSON.stringify({ text: 'Site', espace: 'partage' }))).status, 202);
  assert.strictEqual(JSON.parse(_fs.readFileSync(TREQ, 'utf8')).espace, 'supervise');
  _fs.rmSync(TREQ, { force: true });
});
test('tours: passage dans l\'autre espace seulement sur le socket, espace inconnu 422', async () => {
  _fs.rmSync(TREQ, { force: true });
  const id = 'p-20261221-120000-ab12';
  assert.strictEqual((await postT('/api/turns/' + id + '/espace', JSON.stringify({ espace: 'supervise' }))).status, 405);
  assert.strictEqual((await postU('/api/turns/' + id + '/espace', JSON.stringify({ espace: 'partage' }))).status, 422);
  assert.strictEqual((await postU('/api/turns/' + id + '/espace', JSON.stringify({ espace: 'supervise' }))).status, 202);
  assert.deepStrictEqual(JSON.parse(_fs.readFileSync(TREQ, 'utf8')), { action: 'espace', id, espace: 'supervise' });
  _fs.rmSync(TREQ, { force: true });
});
test('mission autonome : lancement et arrêt seulement sur le socket', async () => {
  _fs.rmSync(TREQ, { force: true });
  const id = 'p-20261221-130000-cd34';
  const stop = require('node:path').join(require('node:path').dirname(TREQ), 'mission-stop');
  _fs.rmSync(stop, { force: true });
  assert.strictEqual((await postT('/api/turns/' + id + '/mission', '{}')).status, 405);
  assert.strictEqual((await postU('/api/turns/' + id + '/mission', '{}')).status, 202);
  assert.deepStrictEqual(JSON.parse(_fs.readFileSync(TREQ, 'utf8')), { action: 'mission', id });
  assert.strictEqual((await postU('/api/turns/' + id + '/mission', '{}')).status, 409);
  assert.strictEqual((await postU('/api/turns/' + id + '/mission-stop', '{}')).status, 202);
  assert.strictEqual(_fs.readFileSync(stop, 'utf8').trim(), id);
  _fs.rmSync(TREQ, { force: true }); _fs.rmSync(stop, { force: true });
});
test('tours: espace, dossier, mission et heures transmis à l’interface (bornés)', async () => {
  _fs.writeFileSync(TST, JSON.stringify({ projets: [
    { id: PID1, titre: 'Carnet', etat: 'construction_echec', espace: 'autonome', dossier: 'Test bout en bout', debut: '2026-12-21T18:00:00Z', fin: '2026-12-21T18:05:00Z',
      mission: { statut: 'en_pause', etapes: 5, budget: 14, raison: 'choix de design', feu_pose: true, debut: '2026-12-21T17:00:00Z', fin: '2026-12-21T17:30:00Z', journal: [{ le: 'x', texte: 'Étape 1 : revue.' }], rapport: { verifie: ['tests'], non_verifie: [], points_faibles: ['x'.repeat(500)], a_revoir: [] } } },
    { id: PIDF, titre: 'Ancien', etat: 'plan_pret', espace: 'partage' }] }));
  const j = await getTurns();
  const a = j.projets.find((x) => x.id === PID1);
  assert.strictEqual(a.espace, 'autonome');
  assert.strictEqual(a.dossier, 'Test bout en bout');
  assert.strictEqual(a.fin, '2026-12-21T18:05:00Z');
  assert.strictEqual(a.mission.statut, 'en_pause');
  // Dates de la mission : la carte dit si le projet a été repris après la fin de la mission.
  assert.strictEqual(a.mission.fin, '2026-12-21T17:30:00Z');
  assert.strictEqual(a.mission.debut, '2026-12-21T17:00:00Z');
  assert.strictEqual(a.mission.journal[0].texte, 'Étape 1 : revue.');
  assert.strictEqual(a.mission.rapport.points_faibles[0].length, 300);
  assert.strictEqual(a.mission.feu_pose, undefined);
  const b = j.projets.find((x) => x.id === PIDF);
  assert.strictEqual(b.espace, 'supervise');
  assert.strictEqual(b.mission, null);
});

// --- image jointe à une remarque (bouton « + » de l'Atelier, 23 déc. 2026) ---
const PIECES = path.join(os.tmpdir(), 'mondev-pieces-' + process.pid);
process.env.MONDEV_PIECES_DIR = PIECES;
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(40, 1)]);
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(40, 2)]);
const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP'), Buffer.alloc(40, 3)]);
const piece = (corps, ct, chemin) => call({ socketPath: sock, method: 'POST', path: chemin || '/api/turns/' + PID1 + '/piece', headers: { 'Content-Type': ct || 'image/png' } }, corps);
test('image jointe : PNG, JPEG et WebP acceptés d’après leurs octets, rangés sous le projet', async () => {
  for (const [buf, ext] of [[PNG, 'png'], [JPG, 'jpg'], [WEBP, 'webp']]) {
    const r = await piece(buf, 'image/' + (ext === 'jpg' ? 'jpeg' : ext));
    assert.strictEqual(r.status, 201, r.body);
    const j = JSON.parse(r.body);
    assert.match(j.fichier, new RegExp('^[0-9a-f]{16}\\.' + ext + '$'));
    assert.ok(_fs.readFileSync(path.join(PIECES, PID1, j.fichier)).equals(buf));
  }
});
test('image jointe : SVG, texte déguisé et fichier trop lourd refusés ; écriture refusée sur TCP', async () => {
  assert.strictEqual((await piece(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), 'image/svg+xml')).status, 415);
  assert.strictEqual((await piece(Buffer.from('ceci n est pas une image, juste du texte'), 'image/png')).status, 415);
  assert.strictEqual((await piece(Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024)]))).status, 413);
  const t = await call({ host: '127.0.0.1', port, method: 'POST', path: '/api/turns/' + PID1 + '/piece', headers: { 'Content-Type': 'image/png' } }, PNG);
  assert.strictEqual(t.status, 405);
});
test('file d’attente : ajout pendant une étape, ordre, retrait, refus', async () => {
  const dir = _fs.mkdtempSync(path.join(os.tmpdir(), 'mondev-file-')); process.env.MONDEV_FILE_DIR = dir;
  _fs.rmSync(TREQ, { force: true });
  _fs.writeFileSync(TST, JSON.stringify({ projets: [{ id: PID1, titre: 'P', etat: 'construction_en_cours', file_motif: 'essai.' }] }));
  const poster = (suffixe, corps, pid) => uds('POST', JSON.stringify(corps), 'application/json', '/api/turns/' + (pid || PID1) + suffixe);
  try {
    assert.strictEqual((await poster('/file', { text: 'Premier lot\ndétail' })).status, 202);
    assert.deepStrictEqual(JSON.parse(_fs.readFileSync(TREQ, 'utf8')), { action: 'file', id: PID1 }, 'l’orchestrateur est réveillé');
    await new Promise((ok) => setTimeout(ok, 5));
    assert.strictEqual((await poster('/file', { text: 'Second lot' })).status, 202, 'accepté même si une demande attend');
    let p = (await getTurns()).projets[0];
    assert.deepStrictEqual(p.file.map((l) => l.texte), ['Premier lot', 'Second lot']);
    assert.strictEqual(p.file_motif, undefined, 'pas d’ancienne raison d’arrêt pendant une étape');
    _fs.writeFileSync(TST, JSON.stringify({ projets: [{ id: PID1, titre: 'P', etat: 'construction_echec', file_motif: 'essai.' }] }));
    assert.strictEqual((await getTurns()).projets[0].file_motif, 'essai.');
    assert.strictEqual((await poster('/file', { text: ' ' })).status, 422);
    assert.strictEqual((await poster('/file', { text: 'x'.repeat(3001) })).status, 422);
    assert.strictEqual((await poster('/file', { text: 'x', pieces: ['../a.png'] })).status, 422);
    assert.strictEqual((await poster('/file', { text: 'x' }, 'p-20261201-120000-ffff')).status, 404, 'projet inconnu');
    assert.strictEqual((await poster('/file-retirer', { lot: '../../x' })).status, 422);
    assert.strictEqual((await poster('/file-retirer', { lot: p.file[0].id })).status, 202);
    assert.strictEqual((await poster('/file-retirer', { lot: p.file[0].id })).status, 404, 'déjà parti');
    p = (await getTurns()).projets[0];
    assert.deepStrictEqual(p.file.map((l) => l.texte), ['Second lot']);
    for (let i = 1; i < 20; i += 1) assert.strictEqual((await poster('/file', { text: 'lot ' + i })).status, 202);
    assert.strictEqual((await poster('/file', { text: 'de trop' })).status, 409);
    const tcp = await call({ host: '127.0.0.1', port, method: 'POST', path: '/api/turns/' + PID1 + '/file' });
    assert.strictEqual(tcp.status, 405, 'écriture refusée hors du socket');
  } finally { delete process.env.MONDEV_FILE_DIR; _fs.rmSync(dir, { recursive: true, force: true }); _fs.rmSync(TREQ, { force: true }); }
});
test('remarque avec image : la demande de passage cite l’image ; nom inconnu ou forgé refusé', async () => {
  _fs.rmSync(TREQ, { force: true });
  const nom = JSON.parse((await piece(PNG)).body).fichier;
  const note = (corps) => uds('POST', JSON.stringify(corps), 'application/json', '/api/turns/' + PID1 + '/note');
  assert.strictEqual((await note({ text: 'Logo', pieces: ['../../etc/passwd'] })).status, 422);
  assert.strictEqual((await note({ text: 'Logo', pieces: ['0123456789abcdef.png'] })).status, 422, 'image jamais envoyée');
  assert.strictEqual((await note({ text: 'Utilise ce logo dans l’en-tête', pieces: [nom] })).status, 202);
  assert.deepStrictEqual(JSON.parse(_fs.readFileSync(TREQ, 'utf8')), { action: 'note', id: PID1, text: 'Utilise ce logo dans l’en-tête', pieces: [nom] });
  _fs.rmSync(TREQ, { force: true });
  _fs.rmSync(PIECES, { recursive: true, force: true });
});
