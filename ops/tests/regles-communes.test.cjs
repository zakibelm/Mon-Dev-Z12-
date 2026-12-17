// Les règles communes avec Assistant-frontend : .claude/rules/communes.md est une copie
// identique de vendor/assistant-frontend/.claude/rules/communes.md (la source).
// La CI clone sans le sous-module (dépôt privé) : la comparaison est alors sautée, mais la
// présence et l'en-tête de la copie restent vérifiés.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const RACINE = path.resolve(__dirname, '..', '..');
const COPIE = path.join(RACINE, '.claude', 'rules', 'communes.md');
const SOURCE = path.join(RACINE, 'vendor', 'assistant-frontend', '.claude', 'rules', 'communes.md');

test('la copie des règles communes existe et nomme sa source', () => {
  const copie = fs.readFileSync(COPIE, 'utf8');
  assert.match(copie, /^# Règles communes/);
  assert.match(copie, /Source unique : `Assistant-frontend-\/\.claude\/rules\/communes\.md`/);
});

test('la copie est identique à la source du sous-module', (t) => {
  if (!fs.existsSync(SOURCE)) {
    t.skip('sous-module absent ou trop ancien : comparaison non faite (INCONNU)');
    return;
  }
  assert.equal(fs.readFileSync(COPIE, 'utf8'), fs.readFileSync(SOURCE, 'utf8'),
    'règles communes désynchronisées : cp vendor/assistant-frontend/.claude/rules/communes.md .claude/rules/communes.md');
});
