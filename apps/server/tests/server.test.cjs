const os = require('os');
const path = require('path');
process.env.MONDEV_SETTINGS = path.join(os.tmpdir(), 'mondev-test-' + process.pid + '.json');
const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server.cjs');
let base;
test.before(() => new Promise((r) => server.listen(0, '127.0.0.1', () => { base = 'http://127.0.0.1:' + server.address().port + '/api/settings/roles'; r(); })));
test.after(() => server.close());
const put = (body, ct) => fetch(base, { method: 'PUT', headers: { 'Content-Type': ct || 'application/json' }, body });
test('GET renvoie le mode par défaut', async () => assert.deepStrictEqual(await (await fetch(base)).json(), { mode: 'auto' }));
test('PUT valide puis GET relit', async () => {
  assert.strictEqual((await put(JSON.stringify({ mode: 'alternance' }))).status, 200);
  assert.deepStrictEqual(await (await fetch(base)).json(), { mode: 'alternance' });
});
test('mode invalide refusé (422)', async () => assert.strictEqual((await put(JSON.stringify({ mode: 'x' }))).status, 422));
test('JSON invalide refusé (400)', async () => assert.strictEqual((await put('{')).status, 400));
test('type de contenu non JSON refusé (415)', async () => assert.strictEqual((await put('mode=auto', 'text/plain')).status, 415));
test('autre route 404', async () => assert.strictEqual((await fetch(base.replace('roles', 'x'))).status, 404));
