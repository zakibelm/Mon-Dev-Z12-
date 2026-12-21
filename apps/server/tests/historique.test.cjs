'use strict';
// Historique d'un projet : plan de départ, remarques classées, parcours, constat.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Readable } = require('node:stream');
const H = require('../historique.cjs');
const S = require('../../prototype/suivi.cjs');

const R = fs.mkdtempSync(path.join(os.tmpdir(), 'hist-'));
const PID = 'p-20261221-110000-aa11';
const env = { MONDEV_PROJECTS: path.join(R, 'projets'), MONDEV_HISTORIQUE_DIR: path.join(R, 'historique') };
fs.mkdirSync(path.join(R, 'projets', PID), { recursive: true });
fs.writeFileSync(path.join(R, 'projets', PID, 'PLAN.md'), '# Plan\n\n## Demande\n\nSite de réservation du salon H-Barber\n\n## Méthode\n\nx\n\n## Précisions choisies\n\n- Langue : Français (choix par défaut)\n');
test.after(() => fs.rmSync(R, { recursive: true, force: true }));

const projets = [{ id: PID, titre: 'Salon H-Barber', dossier: 'H-Barber', espace: 'autonome', mode_eff: 'fullstack', etat: 'construit', phase: 'complet', verdict: 'APPROVED', creee: '2026-12-21T10:00:00Z',
  bilan: [{ statut: 'pass' }, { statut: 'fail' }], mission: { statut: 'terminee', etapes: 6 } }];
const remarques = [{ texte: 'Le bouton ne fonctionne pas', categorie: 'bug', le: '2026-12-21T12:00:00Z', version: 'abcdef1234' }, { texte: 'Changer la couleur', categorie: 'design', le: '2026-12-21T12:05:00Z' }];
function appel(methode, corps, allow) {
  return new Promise((resolve) => {
    const req = Readable.from(corps === undefined ? [] : [JSON.stringify(corps)]); req.method = methode; req.url = '/api/historique/' + PID; req.headers = {};
    H.routes(req, {}, allow !== false, (_r, code, obj) => resolve({ code, obj }), { env, projets: () => projets, remarques: async () => remarques, publication: () => ({ valide: true, valide_le: '2026-12-22T09:00:00Z', production: { ok: true } }) });
  });
}

test('classement automatique des remarques', () => {
  assert.strictEqual(S.categorie('Le formulaire ne fonctionne pas'), 'bug');
  assert.strictEqual(S.categorie('Le logo est trop petit'), 'design');
  assert.strictEqual(S.categorie('Il y a une faute dans le nom'), 'contenu');
  assert.strictEqual(S.categorie('Bravo, j’adore'), 'autre');
});

test('mention de conservation (Loi 25) dans la fenêtre de remarques', () => {
  assert.match(S.scriptRemarques('/p/x/y'), /sont conservés par Z12 Web Solutions/);
});

test('historique : plan de départ, remarques par catégorie, parcours', async () => {
  const r = await appel('GET');
  assert.strictEqual(r.code, 200);
  assert.strictEqual(r.obj.plan.demande, 'Site de réservation du salon H-Barber');
  assert.match(r.obj.plan.precisions, /Langue : Français/);
  assert.deepStrictEqual(r.obj.par_categorie, { bug: 1, design: 1 });
  assert.ok(r.obj.parcours.some((t) => t.includes('1 réussies, 1 en échec')));
  assert.ok(r.obj.parcours.some((t) => t.includes('Mission autonome : terminee')));
  assert.ok(r.obj.parcours.some((t) => t === 'Production : prête.'));
  assert.strictEqual(r.obj.constat, null);
});

test('constat enregistré puis relu ; refusé hors du socket', async () => {
  const w = await appel('PUT', { constat: 'Le design a pris 3 tours : proposer les variantes plus tôt.' });
  assert.strictEqual(w.code, 200);
  assert.strictEqual((await appel('GET')).obj.constat.texte, 'Le design a pris 3 tours : proposer les variantes plus tôt.');
  assert.strictEqual((await appel('GET', undefined, false)).code, 404);
  assert.strictEqual((await appel('PUT', { constat: 'x'.repeat(9000) })).code, 422);
});
