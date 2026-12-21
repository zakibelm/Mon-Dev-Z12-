"""Espaces Supervisé / Autonome et dossiers de projets (docs/MODES_AUTONOMIE.md, section 7)."""
import importlib.machinery
import importlib.util
import sys
import tempfile
import unittest
from pathlib import Path

OPS = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(OPS / 'lib'))
loader = importlib.machinery.SourceFileLoader('mondev_turn_ed', str(OPS / 'mondev-turn'))
spec = importlib.util.spec_from_loader('mondev_turn_ed', loader)
TURN = importlib.util.module_from_spec(spec)
loader.exec_module(TURN)


class EspacesDossiers(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        saved = (TURN.DRY, TURN.PROJ)
        self.addCleanup(lambda: (setattr(TURN, 'DRY', saved[0]), setattr(TURN, 'PROJ', saved[1])))
        TURN.DRY, TURN.PROJ = True, self.tmp.name

    def test_defaut_supervise_sans_dossier(self):
        j = {'projets': []}
        TURN.do_plan(j, 'Une API de tâches')
        self.assertEqual(j['projets'][0]['espace'], 'supervise')
        self.assertEqual(j['projets'][0]['dossier'], '')

    def test_espace_et_dossier_enregistres(self):
        j = {'projets': []}
        TURN.do_plan(j, 'Site du salon', 'front', 'autonome', 'H-Barber/Site vitrine')
        p = j['projets'][0]
        self.assertEqual((p['espace'], p['dossier']), ('autonome', 'H-Barber/Site vitrine'))

    def test_valeurs_invalides_ramenees_au_defaut(self):
        j = {'projets': []}
        TURN.do_plan(j, 'Test', 'auto', 'partage', '../../etc')
        p = j['projets'][0]
        self.assertEqual((p['espace'], p['dossier']), ('supervise', ''))

    def test_dossier_ok(self):
        for bon in ('Coop Taxi', 'Café Le Grain', 'Client/Sous-dossier', "L'Atelier & Co"):
            self.assertTrue(TURN.dossier_ok(bon), bon)
        for mauvais in ('', '/a', 'a/', 'a/b/c', ' a', 'a ', '../x', 'a' * 61, None):
            self.assertFalse(TURN.dossier_ok(mauvais), mauvais)

    def test_passage_dans_l_autre_espace_a_la_demande(self):
        j = {'projets': []}
        TURN.do_plan(j, 'Projet', 'auto', 'autonome', 'Client')
        pid = j['projets'][0]['id']
        TURN.do_espace(j, pid, 'supervise')
        self.assertEqual(j['projets'][0]['espace'], 'supervise')
        self.assertEqual(j['projets'][0]['dossier'], 'Client')

    def test_pas_de_passage_pendant_un_tour(self):
        j = {'projets': []}
        TURN.do_plan(j, 'Projet', 'auto', 'autonome', 'Client')
        j['projets'][0]['activite'] = {'type': 'build'}
        TURN.do_espace(j, j['projets'][0]['id'], 'supervise')
        self.assertEqual(j['projets'][0]['espace'], 'autonome')


if __name__ == '__main__':
    unittest.main()
