"""Reprise d'un tour coupé (méthode Autonomous Coding Agent) : PROGRESSION.md tenu par le constructeur."""
import importlib.machinery
import importlib.util
import os
import sys
import tempfile
import unittest
from pathlib import Path

OPS = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(OPS / 'lib'))
loader = importlib.machinery.SourceFileLoader('mondev_turn_rp', str(OPS / 'mondev-turn'))
spec = importlib.util.spec_from_loader('mondev_turn_rp', loader)
TURN = importlib.util.module_from_spec(spec)
loader.exec_module(TURN)
PID = 'p-20261212-120000-abcd'


class Reprise(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        saved = TURN.PROJ
        self.addCleanup(setattr, TURN, 'PROJ', saved)
        TURN.PROJ = self.tmp.name
        self.d = Path(self.tmp.name) / PID
        self.d.mkdir()

    def ecrire(self, texte):
        (self.d / 'PROGRESSION.md').write_text(texte, encoding='utf-8')

    def test_methode_demande_progression_et_reprise(self):
        self.assertIn('PROGRESSION.md', TURN.METHODE)
        self.assertIn('`Progression : X/Y taches`', TURN.METHODE)
        self.assertIn('reprends a la premiere tache non terminee', TURN.METHODE)

    def test_lecture(self):
        self.assertIsNone(TURN.progression(self.d))
        self.ecrire('Progression : 3/7 taches\n\nFait : tâches 1 à 3.\n')
        self.assertEqual(TURN.progression(self.d), (3, 7))
        self.ecrire('# Suivi\nprogression: 2 / 4\n')
        self.assertEqual(TURN.progression(self.d), (2, 4))

    def test_valeurs_incoherentes_ignorees(self):
        for texte in ('Progression : 8/7 taches\n', 'Progression : 0/0\n', 'Rien\n'):
            self.ecrire(texte)
            self.assertIsNone(TURN.progression(self.d), texte)

    def test_lien_symbolique_ignore(self):
        cible = Path(self.tmp.name) / 'ailleurs.md'
        cible.write_text('Progression : 1/2\n', encoding='utf-8')
        os.symlink(cible, self.d / 'PROGRESSION.md')
        self.assertIsNone(TURN.progression(self.d))

    def projet_coupe(self):
        return {'projets': [{'id': PID, 'etat': 'construction_en_cours', 'activite': {'sur': 2}}]}

    def test_tour_coupe_garde_la_progression(self):
        self.ecrire('Progression : 3/7 taches\n')
        j = self.projet_coupe()
        self.assertTrue(TURN.clear_abandoned_activities(j))
        p = j['projets'][0]
        self.assertEqual(p['etat'], 'construction_echec')
        self.assertNotIn('activite', p)
        self.assertEqual(p['message'], 'Travail interrompu avant la fin. Progression gardee : 3/7 taches '
                                       '(PROGRESSION.md). Relancer la construction reprend a la tache suivante.')

    def test_tour_coupe_sans_progression_message_d_avant(self):
        j = self.projet_coupe()
        TURN.clear_abandoned_activities(j)
        self.assertEqual(j['projets'][0]['message'],
                         'Travail interrompu avant la fin. Vérifiez le dernier état avant de relancer.')

    def test_identifiant_invalide_non_lu(self):
        j = {'projets': [{'id': '../x', 'etat': 'construction_en_cours', 'activite': {}}]}
        TURN.clear_abandoned_activities(j)
        self.assertTrue(j['projets'][0]['message'].startswith('Travail interrompu avant la fin. Vérifiez'))

    def test_note_de_reprise(self):
        self.assertEqual(TURN.note_progression(self.d, 'Reprise depuis'), '')
        self.ecrire('Progression : 4/6 taches\n')
        self.assertEqual(TURN.note_progression(self.d, 'Reprise depuis'), ' Reprise depuis 4/6 taches (PROGRESSION.md).')


if __name__ == '__main__':
    unittest.main()
