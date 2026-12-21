"""Moteur de mission autonome (protocole v2.2) : feu vert par mission, enchaînement, pauses, arrêt."""
import importlib.machinery
import importlib.util
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path

OPS = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(OPS / 'lib'))
loader = importlib.machinery.SourceFileLoader('mondev_turn_ma', str(OPS / 'mondev-turn'))
spec = importlib.util.spec_from_loader('mondev_turn_ma', loader)
TURN = importlib.util.module_from_spec(spec)
loader.exec_module(TURN)


class Mission(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        t = Path(self.tmp.name)
        saved = {k: getattr(TURN, k) for k in ('DRY', 'PROJ', 'FLAG', 'REQ', 'STOP_MISSION')}
        self.addCleanup(lambda: [setattr(TURN, k, v) for k, v in saved.items()])
        TURN.DRY, TURN.PROJ = True, str(t / 'proj')
        TURN.FLAG, TURN.REQ, TURN.STOP_MISSION = str(t / 'turns-enabled'), str(t / 'req.json'), str(t / 'mission-stop')
        self.j = {'projets': []}
        TURN.do_plan(self.j, 'Une API de tâches', 'code', 'autonome', 'Client')
        self.p = self.j['projets'][0]

    def requete(self):
        r = json.loads(Path(TURN.REQ).read_text())
        os.unlink(TURN.REQ)
        return r

    def test_lancement_pose_le_feu_et_planifie_la_revue(self):
        TURN.do_mission(self.j, self.p['id'])
        self.assertTrue(os.path.exists(TURN.FLAG))
        TURN.enchainer(self.j)
        self.assertEqual(self.requete(), {'action': 'review', 'id': self.p['id']})
        self.assertEqual(self.p['mission']['etapes'], 1)

    def test_refus_hors_espace_autonome(self):
        self.p['espace'] = 'supervise'
        TURN.do_mission(self.j, self.p['id'])
        self.assertNotIn('mission', self.p)
        self.assertFalse(os.path.exists(TURN.FLAG))

    def test_feu_existant_non_retire_a_la_fin(self):
        Path(TURN.FLAG).write_text('ouvert par Zaki\n')
        TURN.do_mission(self.j, self.p['id'])
        self.assertFalse(self.p['mission']['feu_pose'])
        TURN.do_mission_stop(self.j, self.p['id'])
        self.assertTrue(os.path.exists(TURN.FLAG))

    def test_chaine_code_jusqu_a_la_fin_et_retire_le_feu(self):
        TURN.do_mission(self.j, self.p['id'])
        TURN.enchainer(self.j); self.requete()
        self.p.update(etat='revue_terminee', verdict='APPROVED', approval={'sha': 'x'})
        TURN.enchainer(self.j)
        self.assertEqual(self.requete()['action'], 'build')
        self.p.update(etat='construit', phase='complet', bilan=[{'controle': 'tests', 'statut': 'pass'}, {'controle': 'lighthouse', 'statut': 'skip'}])
        TURN.enchainer(self.j)
        m = self.p['mission']
        self.assertEqual(m['statut'], 'terminee')
        self.assertFalse(os.path.exists(TURN.FLAG))
        self.assertEqual(m['rapport']['verifie'], ['tests'])
        self.assertIn('lighthouse (skip)', m['rapport']['non_verifie'])

    def test_pause_pour_le_choix_de_design(self):
        self.p['mode_eff'] = 'front'
        TURN.do_mission(self.j, self.p['id'])
        self.p.update(etat='construit', phase='front1')
        TURN.enchainer(self.j)
        self.assertEqual(self.p['mission']['statut'], 'en_pause')
        self.assertIn('design', self.p['mission']['raison'])
        self.assertFalse(os.path.exists(TURN.FLAG))

    def test_correction_puis_blocage_apres_deux_tours(self):
        TURN.do_mission(self.j, self.p['id'])
        self.p.update(questions=[], etat='revue_terminee', verdict='REVISE', remarques=[{'id': 'R1', 'gravite': 'high'}], tours_correction=0)
        TURN.enchainer(self.j)
        self.assertEqual(self.requete()['action'], 'resolve')
        self.p['tours_correction'] = 2
        TURN.enchainer(self.j)
        self.assertEqual(self.p['mission']['statut'], 'bloquee')

    def test_arret_demande_pris_en_compte_a_la_fin_de_l_etape(self):
        TURN.do_mission(self.j, self.p['id'])
        Path(TURN.STOP_MISSION).write_text(self.p['id'])
        TURN.enchainer(self.j)
        self.assertEqual(self.p['mission']['statut'], 'arretee')
        self.assertFalse(os.path.exists(TURN.REQ))
        self.assertFalse(os.path.exists(TURN.FLAG))

    def test_etape_sans_effet_bloque_la_boucle(self):
        TURN.do_mission(self.j, self.p['id'])
        TURN.enchainer(self.j); self.requete()
        TURN.enchainer(self.j)  # l'état n'a pas bougé
        self.assertEqual(self.p['mission']['statut'], 'bloquee')

    def test_precisions_par_defaut_appliquees(self):
        self.assertTrue(self.p['questions'])
        TURN.do_mission(self.j, self.p['id'])
        TURN.enchainer(self.j)
        self.assertEqual(self.p['questions'], [])
        plan = (Path(TURN.PROJ) / self.p['id'] / 'PLAN.md').read_text(encoding='utf-8')
        self.assertIn('(choix par défaut)', plan)
        self.assertEqual(self.requete()['action'], 'review')

    def test_budget_d_etapes(self):
        TURN.do_mission(self.j, self.p['id'])
        self.p['mission']['etapes'] = self.p['mission']['budget']
        TURN.enchainer(self.j)
        self.assertEqual(self.p['mission']['statut'], 'en_pause')
        self.assertIn('budget', self.p['mission']['raison'])

    def test_une_seule_mission_a_la_fois(self):
        TURN.do_plan(self.j, 'Autre projet', 'code', 'autonome', 'Client')
        autre = self.j['projets'][1]
        TURN.do_mission(self.j, self.p['id'])
        TURN.do_mission(self.j, autre['id'])
        self.assertNotIn('mission', autre)

    def test_passage_en_supervise_arrete_la_mission(self):
        TURN.do_mission(self.j, self.p['id'])
        TURN.do_espace(self.j, self.p['id'], 'supervise')
        self.assertEqual(self.p['mission']['statut'], 'arretee')


if __name__ == '__main__':
    unittest.main()
