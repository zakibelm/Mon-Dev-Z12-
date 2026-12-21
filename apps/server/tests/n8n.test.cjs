'use strict';
// Connexion n8n contre une fausse instance (aucun appel réseau réel).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Readable } = require('node:stream');
const N8n = require('../n8n.cjs');

const RACINE = fs.mkdtempSync(path.join(os.tmpdir(), 'n8n-test-'));
const env = { MONDEV_N8N_DIR: path.join(RACINE, 'n8n'), MONDEV_N8N_URL: 'http://127.0.0.1:5678/' };
test.after(() => fs.rmSync(RACINE, { recursive: true, force: true }));
const CLE = 'eyJhbGciOiJIUzI1NiJ9.ZmF1c3NlLWNsZQ.c2lnbmF0dXJl';

function fauxFetch(appels, statut) {
  return async (url, o) => {
    appels.push({ url, o });
    const s = typeof statut === 'function' ? statut(url, o) : statut;
    return { ok: s >= 200 && s < 300, status: s, text: async () => '{"recu":true}' };
  };
}
function appel(methode, url, corps, fetchFn) {
  return new Promise((resolve) => {
    const req = Readable.from(corps === undefined ? [] : [JSON.stringify(corps)]);
    req.method = methode; req.url = url; req.headers = corps === undefined ? {} : { 'content-type': 'application/json' };
    const res = {};
    const send = (_r, code, obj) => resolve({ code, obj });
    assert.strictEqual(N8n.routes(req, res, true, send, { env, fetch: fetchFn }), true);
  });
}

test('sans clé : non connecté, rien n’est appelé', async () => {
  const appels = [];
  const r = await appel('GET', '/api/n8n?verifier=1', undefined, fauxFetch(appels, 200));
  assert.strictEqual(r.code, 200);
  assert.strictEqual(r.obj.connecte, false);
  assert.strictEqual(r.obj.url, 'http://127.0.0.1:5678');
  assert.strictEqual(appels.length, 0);
});

test('clé au mauvais format refusée', async () => {
  const r = await appel('PUT', '/api/n8n/cle', { cle: 'court' }, fauxFetch([], 200));
  assert.strictEqual(r.code, 422);
  assert.ok(!fs.existsSync(path.join(env.MONDEV_N8N_DIR, 'cle.json')));
});

test('clé enregistrée en 0600, vérifiée, jamais renvoyée', async () => {
  const appels = [];
  const r = await appel('PUT', '/api/n8n/cle', { cle: CLE }, fauxFetch(appels, 200));
  assert.strictEqual(r.code, 200);
  assert.strictEqual(r.obj.connecte, true);
  assert.strictEqual(r.obj.source, 'parametres');
  assert.ok(!JSON.stringify(r.obj).includes(CLE));
  assert.strictEqual(appels[0].url, 'http://127.0.0.1:5678/api/v1/workflows?limit=1');
  assert.strictEqual(appels[0].o.headers['X-N8N-API-KEY'], CLE);
  const mode = fs.statSync(path.join(env.MONDEV_N8N_DIR, 'cle.json')).mode & 0o777;
  assert.strictEqual(mode, 0o600);
});

test('clé refusée par n8n signalée', async () => {
  const r = await appel('GET', '/api/n8n?verifier=1', undefined, fauxFetch([], 401));
  assert.strictEqual(r.obj.connecte, false);
  assert.strictEqual(r.obj.erreur, 'cle_refusee');
});

test('instance injoignable signalée sans perdre la clé', async () => {
  const r = await appel('GET', '/api/n8n?verifier=1', undefined, async () => { throw new Error('ECONNREFUSED'); });
  assert.strictEqual(r.obj.connecte, true);
  assert.strictEqual(r.obj.erreur, 'injoignable');
});

test('déclenchement d’un webhook existant', async () => {
  const appels = [];
  const r = await appel('POST', '/api/n8n/declencher', { chemin: 'mondev/rapport-quotidien', donnees: { projet: 'x' } }, fauxFetch(appels, 200));
  assert.strictEqual(r.code, 200);
  assert.deepStrictEqual(r.obj, { ok: true, statut: 200, reponse: { recu: true } });
  assert.strictEqual(appels[0].url, 'http://127.0.0.1:5678/webhook/mondev/rapport-quotidien');
  assert.strictEqual(appels[0].o.body, '{"projet":"x"}');
});

test('chemin de webhook invalide refusé', async () => {
  for (const chemin of ['../api/v1/workflows', 'a b', '', 'x/../../y']) {
    const r = await appel('POST', '/api/n8n/declencher', { chemin }, fauxFetch([], 200));
    assert.strictEqual(r.code, 422, chemin);
  }
});

test('écriture refusée sans droit d’écriture', async () => {
  await new Promise((resolve) => {
    const req = Readable.from([]); req.method = 'PUT'; req.url = '/api/n8n/cle'; req.headers = { 'content-type': 'application/json' };
    N8n.routes(req, {}, false, (_r, code) => { assert.strictEqual(code, 405); resolve(); }, { env, fetch: fauxFetch([], 200) });
  });
});

test('retrait de la clé', async () => {
  const r = await appel('DELETE', '/api/n8n/cle', undefined, fauxFetch([], 200));
  assert.strictEqual(r.obj.connecte, false);
  assert.ok(!fs.existsSync(path.join(env.MONDEV_N8N_DIR, 'cle.json')));
});

test('clé du serveur prioritaire et non modifiable depuis la page', async () => {
  const c = N8n.config(Object.assign({}, env, { MONDEV_N8N_API_KEY: CLE }));
  assert.deepStrictEqual(N8n.cle(c), { valeur: CLE, source: 'serveur' });
});
