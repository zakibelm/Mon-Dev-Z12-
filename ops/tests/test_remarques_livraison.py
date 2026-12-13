"""Modifier une solution déjà construite : la remarque est marquée « à appliquer », la revue la consomme."""
import importlib.machinery
import importlib.util
import os
import sys
import tempfile
import unittest
from pathlib import Path

OPS = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(OPS / 'lib'))
os.environ['MONDEV_TURN_DRY'] = '1'
loader = importlib.machinery.SourceFileLoader('mondev_turn_rl', str(OPS / 'mondev-turn'))
spec = importlib.util.spec_from_loader('mondev_turn_rl', loader)
TURN = importlib.util.module_from_spec(spec)
loader.exec_module(TURN)
PID = 'p-20261213-031327-f200'
WEB = (OPS.parent / 'apps' / 'web' / 'atelier.js').read_text(encoding='utf-8')


class RemarquesApresLivraison(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        for name, value in (('PROJ', self.tmp.name), ('DRY', True)):
            self.addCleanup(setattr, TURN, name, getattr(TURN, name))
            setattr(TURN, name, value)
        self.d = Path(self.tmp.name) / PID
        self.d.mkdir()
        (self.d / 'PLAN.md').write_text('# Plan\n', encoding='utf-8')

    def projet(self, **etat):
        return {'projets': [dict({'id': PID}, **etat)]}

    def test_remarque_sur_solution_construite(self):
        j = self.projet(etat='construit', phase='complet', variante='A')
        TURN.do_note(j, PID, 'Afficher les réservations à venir sur la liste.')
        TURN.do_note(j, PID, 'Garder les données.')
        p = j['projets'][0]
        self.assertEqual(p['remarques_a_appliquer'], 2)
        self.assertIn('Appliquer mes remarques', p['message'])
        self.assertIn('Afficher les réservations à venir', (self.d / 'PLAN.md').read_text(encoding='utf-8'))

    def test_remarque_apres_revue_d_une_solution_livree(self):
        for etat in ('revue_terminee', 'construction_echec'):
            j = self.projet(etat=etat, phase='complet', variante='A', tours_construction=3)
            TURN.do_note(j, PID, 'Encore une modification.')
            self.assertEqual(j['projets'][0]['remarques_a_appliquer'], 1, etat)

    def test_remarque_pendant_un_tour_non_marquee(self):
        j = self.projet(etat='construction_en_cours', phase='complet')
        TURN.do_note(j, PID, 'Pendant le tour.')
        self.assertNotIn('remarques_a_appliquer', j['projets'][0])

    def test_remarque_avant_livraison_inchangee(self):
        j = self.projet(etat='revue_terminee', phase='front2')
        TURN.do_note(j, PID, 'Une remarque.')
        p = j['projets'][0]
        self.assertNotIn('remarques_a_appliquer', p)
        self.assertIn('prise en compte au prochain tour', p['message'])

    def test_remarque_refusee_ne_marque_rien(self):
        j = self.projet(etat='construit', phase='complet')
        TURN.do_note(j, PID, '   ')
        self.assertNotIn('remarques_a_appliquer', j['projets'][0])

    def test_revue_ordinaire_garde_les_compteurs(self):
        from types import SimpleNamespace
        from unittest import mock
        j = self.projet(etat='revue_terminee', phase='complet', mode_eff='fullstack',
                         tours_construction=2, tours_correction=1)
        flag = Path(self.tmp.name) / 'turns-enabled'
        flag.write_text('', encoding='utf-8')
        with mock.patch.object(TURN, 'FLAG', str(flag)), mock.patch.object(TURN, 'save', lambda *a, **k: None), \
                mock.patch.object(TURN.subprocess, 'run', return_value=SimpleNamespace(returncode=0, stdout='', stderr='')), \
                mock.patch.object(TURN, 'review_resume', return_value=([], None)), \
                mock.patch.object(TURN, 'as_orch', return_value=SimpleNamespace(returncode=1, stdout='')):
            TURN.do_review(j, PID)
        p = j['projets'][0]
        self.assertEqual((p['tours_construction'], p['tours_correction']), (2, 1))

    def test_la_revue_consomme_les_remarques(self):
        j = self.projet(etat='construit', phase='complet', remarques_a_appliquer=1)
        saved = TURN.FLAG
        self.addCleanup(setattr, TURN, 'FLAG', saved)
        TURN.FLAG = str(Path(self.tmp.name) / 'absent')
        TURN.do_review(j, PID)
        # Appels au modèle fermés : rien ne tourne, la remarque reste à appliquer.
        self.assertEqual(j['projets'][0]['etat'], 'revue_desactivee')
        self.assertEqual(j['projets'][0]['remarques_a_appliquer'], 1)

    def test_revue_lancee_retire_le_marqueur(self):
        from types import SimpleNamespace
        from unittest import mock
        j = self.projet(etat='construit', phase='complet', remarques_a_appliquer=1, mode_eff='fullstack',
                         tours_construction=3, tours_correction=2)
        flag = Path(self.tmp.name) / 'turns-enabled'
        flag.write_text('', encoding='utf-8')
        etats = []
        with mock.patch.object(TURN, 'FLAG', str(flag)), \
                mock.patch.object(TURN, 'save', lambda *a, **k: etats.append(dict(j['projets'][0]))), \
                mock.patch.object(TURN.subprocess, 'run', return_value=SimpleNamespace(returncode=0, stdout='', stderr='')), \
                mock.patch.object(TURN, 'review_resume', return_value=([], None)), \
                mock.patch.object(TURN, 'as_orch', return_value=SimpleNamespace(returncode=1, stdout='')):
            TURN.do_review(j, PID)
        self.assertEqual(etats[0]['etat'], 'revue_en_cours')
        self.assertNotIn('remarques_a_appliquer', etats[0])
        self.assertNotIn('remarques_a_appliquer', j['projets'][0])
        self.assertEqual((etats[0]['tours_construction'], etats[0]['tours_correction']), (0, 0))

    def test_atelier_propose_le_bouton(self):
        self.assertIn("act(box, 'Appliquer mes remarques', 'review', pr);", WEB)
        self.assertIn('pr.remarques_a_appliquer > 0', WEB)
        self.assertIn('Les données déjà enregistrées dans le prototype sont gardées', WEB)
        self.assertIn("pr.phase === 'complet' && pr.remarques_a_appliquer > 0 && !running && (pr.etat === 'revue_terminee' || pr.etat === 'construction_echec')", WEB)


if __name__ == '__main__':
    unittest.main()
