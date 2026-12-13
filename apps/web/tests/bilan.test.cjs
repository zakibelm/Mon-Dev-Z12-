const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const B = require('../bilan.js');

test('libellés français de tous les contrôles Full stack', () => {
  assert.deepStrictEqual(
    ['nonempty', 'html', 'refs', 'filler', 'contract', 'api', 'smoke', 'interface'].map((c) => B.LIBELLES[c]),
    ['Page non vide', 'Structure HTML', 'Références locales', 'Pas de texte de remplissage',
     'Contrat front ↔ back', 'Appels API relatifs', 'Démarrage du serveur',
     'Interface vivante (données, navigation, écriture)']);
});

test('ligne : statut, libellé, motif en échec, compteurs', () => {
  assert.strictEqual(B.ligne({ controle: 'smoke', statut: 'pass', compteurs: {} }), '✅ Démarrage du serveur');
  assert.strictEqual(B.ligne({ controle: 'interface', statut: 'fail', compteurs: {}, motif: 'aucun formulaire pour créer une donnée' }),
    '❌ Interface vivante (données, navigation, écriture) : aucun formulaire pour créer une donnée');
  assert.strictEqual(B.ligne({ controle: 'interface', statut: 'error', compteurs: {}, motif: 'navigateur du banc absent (installer /opt/mondev-browser)' }),
    '❌ Interface vivante (données, navigation, écriture) : navigateur du banc absent (installer /opt/mondev-browser)');
  assert.strictEqual(B.ligne({ controle: 'refs', statut: 'pass', compteurs: {}, motif: 'ignoré' }), '✅ Références locales');
  assert.strictEqual(B.ligne({ controle: 'tests', statut: 'pass', compteurs: { tests: 3, pass: 3, fail: 0 } }),
    '✅ Tests du projet · 3 tests · 3 réussis · 0 échoué');
  assert.strictEqual(B.ligne({ controle: 'frozen', statut: 'fail', compteurs: { fail: 1 }, references: ['API-01'] }),
    '❌ Tests indépendants · 1 échoué · API-01');
  assert.strictEqual(B.ligne({ controle: 'secrets', statut: 'warning', compteurs: { alertes: 2 } }), '⚠️ Contrôle des secrets · 2 alertes');
  assert.strictEqual(B.ligne({ controle: 'inconnu', statut: 'pass' }), null);
});

test('adresse du prototype : https et chemin du projet seulement', () => {
  const pid = 'p-20261213-013822-ab12';
  const ok = 'https://prototype.z12labs.cloud/p/' + pid + '/' + 'a'.repeat(32) + '/';
  assert.strictEqual(B.urlPrototype(ok, pid), ok);
  assert.strictEqual(B.urlPrototype(ok, 'p-20261213-013822-ffff'), null);
  assert.strictEqual(B.urlPrototype(ok.replace('https', 'http'), pid), null);
  assert.strictEqual(B.urlPrototype('javascript:alert(1)', pid), null);
  assert.strictEqual(B.urlPrototype(ok + 'x', pid), null);
  assert.strictEqual(B.urlPrototype(null, pid), null);
});

test('l Atelier charge bilan.js avant atelier.js et l utilise', () => {
  const index = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(index.indexOf('bilan.js') > 0 && index.indexOf('bilan.js') < index.indexOf('atelier.js'));
  const atelier = fs.readFileSync(path.join(__dirname, '..', 'atelier.js'), 'utf8');
  assert.ok(atelier.includes('Bilan.ligne(b)'));
  assert.ok(atelier.includes("'/prototype'"));
  assert.ok(atelier.includes('Prototype vivant (front + back-end)'));
  assert.ok(atelier.includes("'allow-scripts allow-forms allow-same-origin allow-popups allow-modals'"));
  assert.ok(atelier.includes('Ouvrir dans un nouvel onglet'));
  assert.ok(atelier.includes("f.setAttribute('sandbox', 'allow-scripts')"));
});
