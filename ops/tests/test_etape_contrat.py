"""Test bout en bout du 21 déc. 2026 : l'étape Contrat modifiait PLAN.md après l'approbation
(« Plan changed after approval »). Ses consignes passent maintenant à part (--feedback)."""
import importlib.machinery
import importlib.util
import inspect
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

OPS = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(OPS / 'lib'))
loader = importlib.machinery.SourceFileLoader('mondev_turn_ec', str(OPS / 'mondev-turn'))
spec = importlib.util.spec_from_loader('mondev_turn_ec', loader)
TURN = importlib.util.module_from_spec(spec)
loader.exec_module(TURN)


class EtapeContrat(unittest.TestCase):
    def test_build_ne_modifie_plus_le_plan_aux_etapes(self):
        src = inspect.getsource(TURN.build_once)
        self.assertNotIn("append_plan(p, 'Etape contrat'", src)
        self.assertNotIn("append_plan(p, 'Etape front-end", src)
        self.assertIn("consignes_etape(pid, {0: CONTRAT, 1: FRONT1, 2: FRONT2}[stage])", src)
        self.assertIn("['--feedback', stage_file]", src)

    def test_consignes_etape_ecrit_le_contrat_hors_du_plan(self):
        saved = TURN.DRY
        self.addCleanup(setattr, TURN, 'DRY', saved)
        TURN.DRY = True
        f = TURN.consignes_etape('p-20261221-120000-ab12', TURN.CONTRAT)
        texte = Path(f).read_text(encoding='utf-8')
        self.assertTrue(texte.startswith('CONSIGNES DE CETTE ETAPE'))
        self.assertIn('## Etape contrat (full stack)', texte)
        self.assertIn('SPEC.md', texte)

    def test_choix_par_defaut_suit_la_demande(self):
        q = lambda t: [x for x in TURN.make_questions(t) if x['id'] == 'envoi'][0]['defaut']
        self.assertEqual(q('Formulaire de contact qui enregistre les demandes dans SQLite'), 2)
        self.assertEqual(q('Formulaire de contact envoyé par courriel'), 1)
        self.assertEqual(q('Page avec un formulaire de contact'), 0)

    def test_revue_en_francais(self):
        self.assertIn('in French', (OPS / 'lib' / 'review-context-plan.txt').read_text(encoding='utf-8'))

    def test_deploiement_estampille_les_scripts(self):
        with tempfile.TemporaryDirectory() as d:
            f = Path(d) / 'index.html'
            f.write_text('<script src="atelier.js?v=49"></script><script src="n8n.js?v=1"></script>', encoding='utf-8')
            ligne = [l for l in (OPS / 'deploy.sh').read_text(encoding='utf-8').splitlines() if 'sed -E' in l][0]
            motif = ligne.split('sed -E "', 1)[1].split('" "$f"', 1)[0].replace('$REV', 'abc1234')
            out = subprocess.run(['sed', '-E', motif, str(f)], capture_output=True, text=True, check=True).stdout
            self.assertEqual(out, '<script src="atelier.js?v=abc1234"></script><script src="n8n.js?v=abc1234"></script>')


if __name__ == '__main__':
    unittest.main()


class PlanModifieApresRevue(unittest.TestCase):
    def test_retour_a_une_nouvelle_revue(self):
        src = inspect.getsource(TURN.build_once)
        self.assertIn("'Plan changed after approval' in", src)
        self.assertIn("etat='plan_pret'", src)

    def test_consigne_tests_interdits(self):
        self.assertIn("payload['interdit']", inspect.getsource(TURN.feedback_text))


if __name__ == '__main__':
    unittest.main()
