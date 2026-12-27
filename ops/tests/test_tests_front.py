"""Projet Front-end : le banc de preuves lance lui-même les tests écrits par le constructeur."""
import json
import importlib.machinery
import importlib.util
import shutil
import sys
import tempfile
import unittest
from pathlib import Path

OPS = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(OPS / 'lib'))


def charger(nom, fichier):
    loader = importlib.machinery.SourceFileLoader(nom, str(OPS / fichier))
    spec = importlib.util.spec_from_loader(nom, loader)
    m = importlib.util.module_from_spec(spec)
    loader.exec_module(m)
    return m


PROVE = charger('prove_front', 'lib/prove.py')
DRIVER = charger('driver_front', 'lib/proof_driver.py')
TURN = charger('turn_front', 'mondev-turn')
TEST_OK = "const t = require('node:test'); const a = require('node:assert'); t.test('ok', () => a.ok(true));\n"
TEST_KO = "const t = require('node:test'); const a = require('node:assert'); t.test('ko', () => a.ok(false));\n"


@unittest.skipUnless(shutil.which('node'), 'node absent')
class TestsFront(unittest.TestCase):
    def setUp(self):
        self.d = Path(tempfile.mkdtemp())
        self.saved = PROVE.P
        PROVE.P = self.d

    def tearDown(self):
        PROVE.P = self.saved
        shutil.rmtree(self.d)

    def ecrire(self, rel, texte):
        f = self.d / rel
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(texte)

    def test_sans_fichier_de_test_avertit_a_zero(self):
        self.ecrire('index.html', '<!doctype html>')
        self.assertEqual(PROVE.front_tests(), ('warning', "{'tests': 0, 'pass': 0}"))

    def test_tests_ui_cjs_lances_et_comptes(self):
        self.ecrire('tests/ui/formulaire.cjs', TEST_OK)
        self.ecrire('src/heure.test.js', TEST_OK)
        self.ecrire('node_modules/x/test/ignore.js', TEST_KO)
        self.ecrire('lib/tests/ignore.cjs', TEST_KO)
        self.ecrire('outils-front/tests/outil.test.cjs', TEST_KO)
        self.assertEqual(PROVE.test_files(), ['src/heure.test.js', 'tests/ui/formulaire.cjs'])
        self.assertIn("'pass': 2", PROVE.front_tests())

    def test_un_test_ignore_donne_un_avertissement(self):
        self.ecrire('tests/ui/a.cjs', TEST_OK)
        self.ecrire('tests/ui/nav.cjs', "require('node:test').test('nav', { skip: 'Playwright introuvable' }, () => {});\n")
        statut, compteurs = PROVE.front_tests()
        self.assertEqual(statut, 'warning')
        self.assertIn("'skipped': 1", compteurs)

    def test_un_test_en_echec_fait_echouer_la_preuve(self):
        self.ecrire('tests/ui/a.cjs', TEST_OK)
        self.ecrire('tests/ui/b.cjs', TEST_KO)
        with self.assertRaises(PROVE.ProofError):
            PROVE.front_tests()


@unittest.skipUnless(shutil.which('node'), 'node absent')
class TestsFullStack(unittest.TestCase):
    """Full stack : tests rangés hors de serveur/ (ex. tests/serveur/) trouvés par le banc."""
    def setUp(self):
        self.d = Path(tempfile.mkdtemp())
        self.saved = PROVE.P
        PROVE.P = self.d

    def tearDown(self):
        PROVE.P = self.saved
        shutil.rmtree(self.d)

    def ecrire(self, rel, texte):
        f = self.d / rel
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(texte)

    def test_tests_dans_tests_serveur(self):
        self.ecrire('serveur/index.js', 'module.exports = 1;\n')
        self.ecrire('tests/serveur/api.test.js', TEST_OK)
        self.ecrire('tests/serveur/creneaux.cjs', TEST_OK)
        self.assertIn("'pass': 2", PROVE.node_tests())

    def test_aucun_test_message_clair(self):
        self.ecrire('serveur/index.js', 'module.exports = 1;\n')
        with self.assertRaises(PROVE.ProofError) as e:
            PROVE.node_tests()
        self.assertIn('aucun test trouvé', str(e.exception))

    def test_un_echec_reste_un_echec(self):
        self.ecrire('tests/serveur/a.test.js', TEST_KO)
        with self.assertRaises(PROVE.ProofError):
            PROVE.node_tests()


class SecretsEtEchecs(unittest.TestCase):
    def test_phrase_d_interface_n_est_pas_un_secret(self):
        import re
        rx = re.compile(PROVE.RULES['secret_litteral'])
        for ligne, alerte in (("mot_de_passe: 'Indiquez le mot de passe.'", False),
                              ('password: "Entrez votre mot de passe :"', False),
                              ("e.mot_de_passe = '12 caractères au moins.'", False),
                              ("password: '12 chevaux bleus.'", True),
                              ("password: 'DemoSalon2026!'", True),
                              ("api_key: 'abcdefghijkl'", True),
                              ("password: 'correct horse battery'", True)):
            m = rx.search(ligne)
            self.assertTrue(m, ligne)
            self.assertEqual(not PROVE.est_phrase('secret_litteral', m.group(0)), alerte, ligne)

    def test_titre_d_un_svg_n_est_pas_un_second_titre_de_page(self):
        def page(corps, tete='<title>TaxiGo</title>'):
            h = PROVE.Html(); h.feed('<!doctype html><html><head>' + tete + '</head><body>' + corps + '</body></html>'); h.close()
            return h.tags['title'], h.ends['title']
        self.assertEqual(page('<svg><title>Carte</title><path/></svg>'), (1, 1))
        self.assertEqual(page('<title>Deux</title>'), (2, 2))
        self.assertEqual(page('<svg><title>Carte</title></svg>', ''), (0, 0))

    def test_titres_des_tests_en_echec(self):
        tap = "not ok 1 - API-003 : refuse un creneau deja pris\n  ---\nnot ok 2 - tests/serveur/a.test.js\nok 3 - x\n"
        # Node 20+ : la ligne d'un fichier n'est en échec que s'il échoue hors de ses tests ; elle est nommée.
        self.assertEqual(PROVE.echecs_tap(tap), ['API-003 : refuse un creneau deja pris',
                                                'fichier a.test.js : erreur hors des tests (chargement ou erreur asynchrone)'])
        compteurs, titres = TURN.proof_details('tests', "code=1; compteurs={'tests': 3, 'pass': 2, 'fail': 1}; echecs=[\"API-003 : refuse\"]")
        self.assertEqual(compteurs['fail'], 1)
        self.assertEqual(titres, ['API-003 : refuse'])


class ProfilFront(unittest.TestCase):
    def test_profil_et_affichage(self):
        self.assertIn('tests_front', DRIVER.CHECKS['front'])
        self.assertGreaterEqual(DRIVER.LIMIT['tests_front'], 260)
        self.assertGreaterEqual(DRIVER.LIMIT['tests'], 260)
        # Le délai total du banc couvre la somme des limites du profil Full stack.
        self.assertLess(sum(DRIVER.LIMIT[n] for n in DRIVER.CHECKS['fullstack']), TURN.PROOF_BANK_TIMEOUT)
        self.assertIn('jamais ecrits en dur', TURN.FULLSTACK_REGLES if hasattr(TURN, 'FULLSTACK_REGLES') else open(TURN.__file__, encoding='utf-8').read())
        self.assertIn('tests_front', TURN.PROOF_NAMES)
        # Pas de correction automatique en Front-end (décision existante) : un test en échec arrête la construction.
        self.assertNotIn('front', TURN.RETRYABLE_BY_MODE)
        self.assertEqual(TURN.proof_details('tests', "{'tests': 0, 'pass': 0}")[0], {'tests': 0, 'pass': 0})



class LimiteNginx(unittest.TestCase):
    def test_demande_de_4000_caracteres_acceptee_par_nginx(self):
        import json
        import re
        texte = (OPS / 'nginx' / 'mondev.z12.agency').read_text()
        limites = [int(n) * 1024 for n in re.findall(r'client_max_body_size (\d+)k;', texte)]
        corps = json.dumps({'text': 'é' * 4000, 'mode': 'fullstack', 'espace': 'autonome', 'dossier': 'x' * 120,
                            'theme': 'é' * 200}, ensure_ascii=False).encode('utf-8')
        self.assertTrue(limites)
        self.assertTrue(all(limite >= len(corps) for limite in limites))

if __name__ == '__main__':
    unittest.main()


class MessagesEchec(unittest.TestCase):
    """Message exact des tests en échec transmis au constructeur (23 déc. 2026 : trois tours à l'aveugle)."""

    TAP = """TAP version 13
# Subtest: chaque section tient en entier
not ok 1 - chaque section tient en entier
  ---
  duration_ms: 12.5
  location: '/p/tests/ergonomie.test.cjs:10:1'
  failureType: 'testCodeFailure'
  error: |-
    Paramètres > Coiffeurs : la liste fait 96 px, une ligne en demande 132 (tablette 768 x 1024)
  code: 'ERR_ASSERTION'
  expected: true
  actual: false
  stack: |-
    at Test.run
  ...
ok 2 - menu latéral
1..2
# tests 2
# pass 1
# fail 1
"""

    def test_message_relevé(self):
        m = PROVE.messages_tap(self.TAP)
        self.assertEqual(len(m), 1)
        self.assertEqual(m[0]['titre'], 'chaque section tient en entier')
        self.assertIn('la liste fait 96 px, une ligne en demande 132', m[0]['message'])
        self.assertIn('expected : true', m[0]['message'])

    def test_message_dans_le_retour(self):
        reason = ("code=1; compteurs={'tests': 2, 'pass': 1, 'fail': 1}; echecs=[\"chaque section tient en entier\"]; messages="
                  + json.dumps(PROVE.messages_tap(self.TAP), ensure_ascii=False))
        self.assertEqual(TURN.proof_details('tests', reason)[1], ['chaque section tient en entier'])
        self.assertIn('96 px', TURN.proof_messages(reason)['chaque section tient en entier'])
