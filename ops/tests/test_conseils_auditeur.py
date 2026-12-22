"""Conseils de l'auditeur sur le plan : remplacés à chaque revue (constat du 22 déc. 2026 : dès la 2e correction,
les nouveaux conseils n'arrivaient plus au constructeur, la section existant déjà)."""
import importlib.machinery
import importlib.util
import os
import sys
import tempfile
import unittest
from pathlib import Path

OPS = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(OPS / 'lib'))
loader = importlib.machinery.SourceFileLoader('mondev_turn_ca', str(OPS / 'mondev-turn'))
TURN = importlib.util.module_from_spec(importlib.util.spec_from_loader('mondev_turn_ca', loader))
loader.exec_module(TURN)
PID = 'p-20261222-014438-50bd'


class ConseilsAuditeur(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp()
        os.makedirs(os.path.join(self.d, PID))
        self.plan = Path(self.d, PID, 'PLAN.md')
        self.plan.write_text('# Plan\n\n## Taches\n- T1\n\n## Tests\n- T1 teste\n', encoding='utf-8')
        saved = TURN.PROJ
        self.addCleanup(setattr, TURN, 'PROJ', saved)
        TURN.PROJ = self.d
        self.advisory = TURN.advisory
        self.addCleanup(setattr, TURN, 'advisory', self.advisory)
        TURN.advisory = lambda p: True
        # chown vers orch-exec : sans objet hors du VPS.
        run = TURN.subprocess.run
        self.addCleanup(setattr, TURN.subprocess, 'run', run)
        TURN.subprocess.run = lambda cmd, *a, **k: None if cmd[0] == 'chown' else run(cmd, *a, **k)

    def test_nouvelle_revue_remplace_les_anciens_conseils(self):
        TURN.add_advice({'id': PID, 'remarques': [{'id': 'R1', 'correctif': 'ancien conseil'}]})
        TURN.add_advice({'id': PID, 'remarques': [{'id': 'R2', 'correctif': 'envoyer la saisie d origine au serveur'}]})
        texte = self.plan.read_text(encoding='utf-8')
        self.assertIn('[R2] envoyer la saisie d origine au serveur', texte)
        self.assertNotIn('ancien conseil', texte)
        self.assertEqual(texte.count('## Recommandations du relecteur'), 1)
        self.assertIn('## Tests\n- T1 teste', texte, 'les autres sections restent')

    def test_section_suivante_gardee(self):
        TURN.add_advice({'id': PID, 'remarques': [{'id': 'R1', 'correctif': 'a'}]})
        with open(self.plan, 'a', encoding='utf-8') as f:
            f.write('\n## Regles full stack (completees automatiquement)\nregle\n')
        TURN.add_advice({'id': PID, 'remarques': [{'id': 'R2', 'correctif': 'b'}]})
        texte = self.plan.read_text(encoding='utf-8')
        self.assertIn('## Regles full stack (completees automatiquement)\nregle', texte)
        self.assertIn('[R2] b', texte)
        self.assertNotIn('[R1] a', texte)


if __name__ == '__main__':
    unittest.main()


class BanniereUnique(unittest.TestCase):
    def test_pas_de_second_bandeau_demo_dans_l_application(self):
        # Constat du 22 déc. 2026 : bannière DÉMO de Mon Dev + bandeau de l'application, l'un sous l'autre.
        self.assertIn('Pas de bandeau de demonstration general', TURN.FULLSTACK_REGLES)
        self.assertIn('seulement sur l\'ecran de connexion', TURN.FULLSTACK_REGLES)
        self.assertNotIn('une seule ligne courte, en gras et centree', TURN.FULLSTACK_REGLES)
