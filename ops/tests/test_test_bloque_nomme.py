"""Un fichier de tests qui ne se termine pas est nommé et ne cache plus les autres échecs (TaxiGo, 26 déc. 2026)."""
import importlib.machinery
import importlib.util
import shutil
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

OPS = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(OPS / 'lib'))


def charger(nom, fichier):
    loader = importlib.machinery.SourceFileLoader(nom, str(OPS / fichier))
    spec = importlib.util.spec_from_loader(nom, loader)
    m = importlib.util.module_from_spec(spec)
    loader.exec_module(m)
    return m


PROVE = charger('prove_bloque', 'lib/prove.py')
TURN = charger('turn_bloque', 'mondev-turn')
ESSAIS = charger('essais_bloque', 'mondev-essais')
ECHEC = "require('node:test')('REV-1 : prix', () => { throw new Error('attendu 94,94'); });\n"
OUVERT = ("require('node:test')('REV-2 : serveur', () => { require('node:http').createServer().listen(0, '127.0.0.1'); });\n")


@unittest.skipUnless(shutil.which('node'), 'node absent')
class TestBloque(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.d = Path(tmp.name)
        (self.d / 'tests').mkdir()
        (self.d / 'tests/a.test.cjs').write_text(OUVERT)
        (self.d / 'tests/b.test.cjs').write_text(ECHEC)
        p = mock.patch.object(PROVE, 'P', self.d)
        p.start()
        self.addCleanup(p.stop)

    def raison(self, fonction, **delais):
        with mock.patch.multiple(PROVE, **delais), self.assertRaises(PROVE.ProofError) as e:
            fonction()
        return str(e.exception)

    def test_le_fichier_bloque_est_nomme_et_l_autre_echec_garde_son_message(self):
        for fonction in (PROVE.node_tests, PROVE.front_tests):
            raison = self.raison(fonction, TEST_FILE_SECONDS=3)
            compteurs, titres = TURN.proof_details('tests', raison)
            self.assertEqual((compteurs['pass'], compteurs['fail'], compteurs['cancelled']), (1, 1, 1))
            self.assertTrue(any(t.startswith('fichier a.test.cjs : ne se termine pas') for t in titres), titres)
            self.assertIn('REV-1 : prix', titres)
            texte = ESSAIS.resume({'status': 'fail', 'reason': raison})
            self.assertIn('fichier a.test.cjs : ne se termine pas', texte)
            self.assertIn('attendu 94,94', texte)

    def test_delai_global_depasse_rend_les_resultats_partiels(self):
        (self.d / 'tests/a.test.cjs').write_text(ECHEC)
        (self.d / 'tests/b.test.cjs').write_text(OUVERT)
        raison = self.raison(PROVE.node_tests, TEST_SUITE_SECONDS=3)
        compteurs, titres = TURN.proof_details('tests', raison)
        self.assertEqual(compteurs['fail'], 1)
        self.assertIn('résultats partiels', titres[0])
        self.assertIn('REV-1 : prix', titres)

    def test_une_erreur_de_chargement_garde_son_libelle(self):
        (self.d / 'tests/a.test.cjs').write_text("throw new Error('chargement');\n")
        self.assertIn('fichier a.test.cjs : erreur hors des tests', self.raison(PROVE.node_tests, TEST_FILE_SECONDS=20))


if __name__ == '__main__':
    unittest.main()
