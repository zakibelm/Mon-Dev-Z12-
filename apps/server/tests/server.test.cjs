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
