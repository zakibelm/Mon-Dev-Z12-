"""Réserves acceptées à plusieurs lots du même projet (27 déc. 2026 : le deuxième lot était refusé, la file s'arrêtait)."""
import hashlib
import importlib.machinery
import importlib.util
import os
import sys
import tempfile
import unittest
from pathlib import Path

OPS = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(OPS / 'lib'))
loader = importlib.machinery.SourceFileLoader('turn_reserves', str(OPS / 'mondev-turn'))
TURN = importlib.util.module_from_spec(importlib.util.spec_from_loader('turn_reserves', loader))
loader.exec_module(TURN)
PID = 'p-20261226-120000-ab12'
ANCIEN = '# Plan\n\n' + TURN.RESERVES_HEADING + '\n\n- [R1-01] (medium) ancien\n\n## Remarque de Zaki\n\nSuite\n'


class Reserves(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        d = os.path.realpath(tmp.name)
        self.plan = Path(d, 'projets', PID, 'PLAN.md')
        (self.plan.parent / '.git' / 'info').mkdir(parents=True)
        (self.plan.parent / '.git' / 'info' / 'exclude').write_text('', encoding='utf-8')
        self.plan.write_text(ANCIEN, encoding='utf-8')
        Path(d, 'feu').write_text('', encoding='utf-8')
        self.construits = []
        self.relu = hashlib.sha256(ANCIEN.encode()).hexdigest()
        faux = {'PROJ': d + '/projets', 'ART': d, 'FLAG': d + '/feu', 'save': lambda j, **k: None,
                'build_provider': lambda p, pid: 'claude', 'do_build': lambda j, pid: self.construits.append(pid),
                'check_reserves_review': lambda *a, **k: self.relu, 'resolution_git_metadata': lambda r: {'git': 1},
                'resolution_git': lambda *a: '', 'resolution_replace': lambda plan, data, scratch: Path(plan).write_bytes(data)}
        for nom, v in faux.items():
            self.addCleanup(setattr, TURN, nom, getattr(TURN, nom))
            setattr(TURN, nom, v)
        self.p = {'id': PID, 'etat': 'revue_terminee', 'verdict': 'REVISE', 'mode_eff': 'fullstack',
                  'remarques': [{'id': 'R68-01', 'gravite': 'medium', 'correctif': 'nouveau'}]}

    def test_deuxieme_lot_accepte_puis_relance_sans_doublon(self):
        TURN.do_accept_build({'projets': [self.p]}, PID)
        self.assertEqual(self.construits, [PID], self.p.get('message'))
        texte = self.plan.read_text(encoding='utf-8')
        self.assertTrue(texte.startswith(ANCIEN), 'le plan relu reste intact')
        self.assertIn('- [R68-01] (medium) nouveau', texte)
        self.p['etat'] = 'construction_echec'
        TURN.do_accept_build({'projets': [self.p]}, PID)
        self.assertEqual(len(self.construits), 2)
        self.assertEqual(self.plan.read_text(encoding='utf-8'), texte, 'relance : aucun doublon')

    def test_renouvellement_du_juge_permis_en_full_stack(self):
        TURN.do_accept_build({'projets': [self.p]}, PID)
        sha = hashlib.sha256(self.plan.read_bytes()).hexdigest()
        self.assertEqual(TURN.verified_reserves_plan(self.p, PID), sha)
        self.plan.write_text(self.plan.read_text(encoding='utf-8') + 'ajout\n', encoding='utf-8')
        with self.assertRaises(TURN.ResolutionError):
            TURN.verified_reserves_plan(self.p, PID)

    def test_plan_change_depuis_la_revue_refuse(self):
        self.relu = '0' * 64
        TURN.do_accept_build({'projets': [self.p]}, PID)
        self.assertEqual(self.construits, [])
        self.assertIn('changé depuis la revue', self.p['message'])
        self.assertEqual(self.plan.read_text(encoding='utf-8'), ANCIEN)

    def test_marqueur_sans_bloc_et_remarque_grave_refuses(self):
        self.p['reserves_acceptees'] = ['R68-01']
        TURN.do_accept_build({'projets': [self.p]}, PID)
        self.assertIn('marqueur', self.p['message'])
        self.p.pop('reserves_acceptees')
        self.p['remarques'][0]['gravite'] = 'high'
        TURN.do_accept_build({'projets': [self.p]}, PID)
        self.assertEqual(self.construits, [])


if __name__ == '__main__':
    unittest.main()
