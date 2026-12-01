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
test('lecture TCP: mode par défaut', async () => assert.deepStrictEqual(JSON.parse((await tcp('GET')).body), { mode: 'auto' }));
test('écriture refusée sur le canal TCP (405)', async () => assert.strictEqual((await tcp('PUT', JSON.stringify({ mode: 'codex_exec' }))).status, 405));
test('écriture via socket puis relecture TCP', async () => {
  assert.strictEqual((await uds('PUT', JSON.stringify({ mode: 'alternance' }))).status, 200);
  assert.deepStrictEqual(JSON.parse((await tcp('GET')).body), { mode: 'alternance' });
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
