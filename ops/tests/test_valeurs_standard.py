"""Valeurs standard : pas d'exigences de formulaire pour une page qui n'en a pas."""
import importlib.machinery
import importlib.util
import sys
import tempfile
import unittest
from pathlib import Path

OPS = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(OPS / 'lib'))
loader = importlib.machinery.SourceFileLoader('mondev_turn_vs', str(OPS / 'mondev-turn'))
spec = importlib.util.spec_from_loader('mondev_turn_vs', loader)
TURN = importlib.util.module_from_spec(spec)
loader.exec_module(TURN)


class ValeursStandard(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        saved = (TURN.DRY, TURN.PROJ)
        self.addCleanup(lambda: (setattr(TURN, 'DRY', saved[0]), setattr(TURN, 'PROJ', saved[1])))
        TURN.DRY, TURN.PROJ = True, self.tmp.name

    def plan_avec(self, demande):
        j = {'projets': []}
        TURN.do_plan(j, demande)
        p = j['projets'][0]
        TURN.add_standard(p)
        return (Path(self.tmp.name) / p['id'] / 'PLAN.md').read_text(encoding='utf-8')

    def test_landing_page_sans_formulaire(self):
        plan = self.plan_avec('Landing page du café Le Grain Doré avec un bouton Nous appeler')
        self.assertIn('## Valeurs standard', plan)
        self.assertIn('Pas de formulaire', plan)
        for interdit in ('- Champs :', '- Validation :', '- Soumission :'):
            self.assertNotIn(interdit, plan)

    def test_formulaire_de_contact_garde_ses_champs(self):
        plan = self.plan_avec('Page de contact avec un formulaire')
        self.assertIn('- Champs : courriel (obligatoire), sujet (obligatoire)', plan)
        self.assertIn('- Soumission :', plan)

    def test_formulaire_generique(self):
        plan = self.plan_avec('Une page avec un formulaire de devis')
        self.assertIn('- Champs : champs usuels pour cette demande.', plan)

    def test_hors_interface_rien_ajoute(self):
        plan = self.plan_avec('Corriger le calcul des taxes du serveur')
        self.assertNotIn('## Valeurs standard', plan)


if __name__ == '__main__':
    unittest.main()
