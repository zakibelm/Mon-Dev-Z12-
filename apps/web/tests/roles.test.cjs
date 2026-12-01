const test = require('node:test');
const assert = require('node:assert');
const R = require('../roles.js');
test('mode par défaut automatique', () => assert.strictEqual(R.DEFAULT, 'auto'));
test('4 modes', () => assert.deepStrictEqual(Object.keys(R.MODES), ['auto', 'claude_exec', 'codex_exec', 'alternance']));
test('exécuteur différent de l auditeur partout', () => {
  for (const m of Object.keys(R.MODES)) for (let i = 0; i < R.PHASES.length; i++) {
    const a = R.assign(m, i);
    assert.notStrictEqual(a.executor, a.auditor);
  }
});
test('modes fixes', () => {
  for (let i = 0; i < R.PHASES.length; i++) {
    assert.strictEqual(R.assign('claude_exec', i).executor, 'claude');
    assert.strictEqual(R.assign('codex_exec', i).auditor, 'claude');
  }
});
test('alternance inverse les rôles', () => {
  assert.strictEqual(R.assign('alternance', 0).executor, 'claude');
  assert.strictEqual(R.assign('alternance', 1).executor, 'codex');
});
test('automatique: backend par Codex', () => assert.strictEqual(R.assign('auto', 1).executor, 'codex'));
test('entrées invalides refusées', () => {
  assert.throws(() => R.assign('x', 0));
  assert.throws(() => R.assign('auto', 9));
});
