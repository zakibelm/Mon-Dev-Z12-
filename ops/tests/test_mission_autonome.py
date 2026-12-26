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
        self.p.update(etat='construit', phase='complet', bilan=[{'controle': 'tests', 'statut': 'pass'}, {'controle': 'lighthouse', 'statut': 'skip'}],
                      relecture={'statut': 'terminee', 'verdict': 'APPROVED', 'remarques': []})
        TURN.enchainer(self.j)
        m = self.p['mission']
        self.assertEqual(m['statut'], 'terminee')
        self.assertFalse(os.path.exists(TURN.FLAG))
        self.assertEqual(m['rapport']['verifie'], ['tests'])
        self.assertIn('lighthouse (skip)', m['rapport']['non_verifie'])

    def test_pause_design_seulement_si_l_expert_n_a_rien_propose(self):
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

    def test_fin_avec_reserves_si_relecture_revise_ou_aucun_test(self):
        TURN.do_mission(self.j, self.p['id'])
        TURN.enchainer(self.j); self.requete()
        self.p.update(etat='construit', phase='complet', bilan=[{'controle': 'html', 'statut': 'pass'}],
                      relecture={'statut': 'terminee', 'verdict': 'REVISE', 'remarques': [{'id': 'R-001', 'gravite': 'high', 'constat': 'formulaire en GET'}]})
        TURN.enchainer(self.j)
        m = self.p['mission']
        self.assertEqual(m['statut'], 'terminee')
        self.assertIn('avec réserves', m['raison'])
        self.assertIn('REVISE, 1 remarque', m['raison'])
        self.assertIn('aucun test automatique', m['raison'])
        self.assertIn('Relecture [high] formulaire en GET', m['rapport']['points_faibles'])
        self.assertFalse(os.path.exists(TURN.FLAG))

    def test_fin_avec_reserves_si_tests_ignores(self):
        TURN.do_mission(self.j, self.p['id'])
        TURN.enchainer(self.j); self.requete()
        self.p.update(etat='construit', phase='complet', relecture={'statut': 'terminee', 'verdict': 'APPROVED', 'remarques': []},
                      bilan=[{'controle': 'tests', 'statut': 'warning', 'compteurs': {'tests': 5, 'pass': 4, 'skipped': 1}}])
        TURN.enchainer(self.j)
        self.assertIn('1 test(s) ignoré(s)', self.p['mission']['raison'])
        self.assertNotIn('aucun test', self.p['mission']['raison'])

    def test_nouvelle_mission_rouvre_le_budget_de_constructions(self):
        self.p.update(etat='construction_echec', tours_construction=TURN.MAX_BUILD_ROUNDS, variante='A', questions=[])
        TURN.do_mission(self.j, self.p['id'])
        self.assertEqual(self.p['tours_construction'], 0)
        self.assertIn('Nouveau budget', self.p['mission']['journal'][-1]['texte'])
        self.p['mission']['relances'] = TURN.MISSION_RELANCES
        self.p['tours_construction'] = TURN.MAX_BUILD_ROUNDS
        TURN.enchainer(self.j)
        self.assertIn('constructions sur', self.p['mission']['raison'])

    def test_design_autonome_direction_recommandee_puis_variante(self):
        d = Path(TURN.PROJ, self.p['id'])
        ui = d / 'bac-a-sable' / 'ui'; ui.mkdir(parents=True)
        (ui / 'directions.json').write_text(json.dumps({'directions': [{'titre': 'Calme'}, {'titre': 'Vif', 'recommandee': True}]}))
        TURN.do_mission(self.j, self.p['id'])
        self.p.update(etat='construit', phase='front1', mode_eff='front')
        TURN.enchainer(self.j)
        self.assertEqual(self.p['direction'], 2)
        self.assertEqual(self.requete(), {'action': 'front2', 'id': self.p['id']})
        self.assertIn('Direction choisie (choisie par l\'expert', (d / 'PLAN.md').read_text())
        (d / 'variante-a.html').write_text('A'); (d / 'variante-b.html').write_text('B'); (d / 'index.html').write_text('B')
        self.p.update(etat='construit', phase='front2', activite=None)
        TURN.enchainer(self.j)
        self.assertEqual(self.p['variante'], 'B')
        self.assertEqual(self.p['mission']['statut'], 'en_cours')
        self.assertEqual(self.requete(), {'action': 'build', 'id': self.p['id']})

    def test_theme_de_couleurs_inscrit_dans_le_plan(self):
        TURN.do_plan(self.j, 'Un site vitrine', 'front', 'autonome', 'Client', 'bleu nuit et or')
        p = self.j['projets'][-1]
        self.assertEqual(p['theme'], 'bleu nuit et or')
        self.assertIn('## Theme de couleurs (choisi par Zaki)\n\nbleu nuit et or', Path(TURN.PROJ, p['id'], 'PLAN.md').read_text())
        TURN.do_plan(self.j, 'Autre', 'front', 'autonome', 'Client', '<script>')
        self.assertNotIn('theme', self.j['projets'][-1])


class NiveauFront(unittest.TestCase):
    def test_consignes_modernes_et_sans_palette_imposee(self):
        for texte in (TURN.FRONT1, TURN.FRONT2):
            self.assertIn('Niveau front-end attendu', texte)
            self.assertIn('Glassmorphisme', texte)
            self.assertIn('perf-basse', texte)
            self.assertIn('document.hidden', texte)
            self.assertIn('dollars canadiens', texte)
            self.assertIn('## Skills appliques', texte)
        self.assertNotIn('#f4ecdc', TURN.FRONT2)
        self.assertNotIn('Fraunces', TURN.FRONT2)
        self.assertIn('lib/gsap.min.js', TURN.FRONT2)
        self.assertIn('Skills appliques', TURN.PROOF2)

    def test_skills_appliques_reconnus_et_inconnus(self):
        with tempfile.TemporaryDirectory() as t:
            r = Path(t, 'POINT2.md')
            r.write_text('# Point 2\n\n## Skills appliques\n\n- motion-design : entrees decalees\n- invente : rien\n\n## Suite\n- typographie\n')
            ok, inconnus = TURN.skills_appliques(r, {'motion-design', 'typographie'})
            self.assertEqual(ok, ['motion-design'])
            self.assertEqual(inconnus, ['invente'])
            self.assertEqual(TURN.skills_appliques(Path(t, 'absent.md'), {'x'}), ([], []))

    def test_livrer_libs_copie_sans_ecraser(self):
        with tempfile.TemporaryDirectory() as t:
            front, d = Path(t, 'front'), Path(t, 'projet'); d.mkdir()
            (front / 'node_modules/gsap/dist').mkdir(parents=True)
            (front / 'node_modules/gsap/dist/gsap.min.js').write_text('gsap')
            (front / 'node_modules/@fontsource/inter/files').mkdir(parents=True)
            (front / 'node_modules/@fontsource/inter/files/inter-latin-400-normal.woff2').write_bytes(b'w')
            saved = TURN.FRONT, TURN.LIBS_SITE; TURN.FRONT = str(front); TURN.LIBS_SITE = str(Path(t, 'absent'))
            try:
                self.assertEqual(TURN.livrer_libs(str(d)), ['gsap.min.js', 'polices/inter-latin-400-normal.woff2'])
                self.assertEqual((d / 'lib/gsap.min.js').read_text(), 'gsap')
                self.assertEqual(TURN.livrer_libs(str(d)), [])
            finally:
                TURN.FRONT, TURN.LIBS_SITE = saved

    def test_livrer_libs_prend_gsap_de_mon_dev_sans_node_modules(self):
        # Constat du 25 déc. 2026 (TaxiGo) : node_modules absent, le projet partait sans GSAP.
        with tempfile.TemporaryDirectory() as t:
            front, d = Path(t, 'front'), Path(t, 'projet'); front.mkdir(); d.mkdir()
            saved = TURN.FRONT, TURN.LIBS_SITE
            TURN.FRONT, TURN.LIBS_SITE = str(front), str(Path(__file__).resolve().parents[2] / 'apps/web/vendor')
            try:
                self.assertEqual(TURN.livrer_libs(str(d)), ['gsap.min.js', 'ScrollTrigger.min.js'])
                self.assertIn('GSAP', (d / 'lib/gsap.min.js').read_text(encoding='utf-8')[:200])
                (front / 'node_modules/gsap/dist').mkdir(parents=True)
                (front / 'node_modules/gsap/dist/gsap.min.js').write_text('front')
                d2 = Path(t, 'projet2'); d2.mkdir()
                self.assertEqual(TURN.livrer_libs(str(d2)), ['gsap.min.js', 'ScrollTrigger.min.js'])
                self.assertEqual((d2 / 'lib/gsap.min.js').read_text(), 'front')
            finally:
                TURN.FRONT, TURN.LIBS_SITE = saved


if __name__ == '__main__':
    unittest.main()
