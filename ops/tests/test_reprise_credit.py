"""Limite d'abonnement en plein passage : l'étape est refaite seule quand le crédit revient (TaxiGo, 27 déc. 2026)."""
import importlib.machinery
import importlib.util
import json
import os
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path
from unittest import mock

OPS = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(OPS / 'lib'))
PID = 'p-20261225-232012-b648'
VRAI = ('{"type":"turn.failed","error":{"message":"You’ve hit your usage limit. Upgrade to Pro, visit '
        'https://chatgpt.com/settings/usage to purchase more credits or try again at 11:56 AM."}}\n')


def charger(nom, fichier):
    loader = importlib.machinery.SourceFileLoader(nom, str(OPS / fichier))
    m = importlib.util.module_from_spec(importlib.util.spec_from_loader(nom, loader))
    loader.exec_module(m)
    return m


class Reprise(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.d = Path(self.tmp.name)
        self.env = {'MONDEV_TURN_REQ': str(self.d / 'req.json'), 'MONDEV_REPRISE': str(self.d / 'reprise.json'),
                    'MONDEV_TURN_ARTIFACTS': str(self.d / 'art'), 'MONDEV_TURNS_BLOCK': str(self.d / 'bloque'), 'TZ': 'UTC'}
        with mock.patch.dict(os.environ, self.env):
            time.tzset()
            self.T = charger('turn_reprise', 'mondev-turn')
        self.addCleanup(time.tzset)
        self.T.as_orch = lambda *a, **k: subprocess.run(a, capture_output=True, text=True, timeout=20)

    def essai(self, sous, statut, sortie):
        run = self.d / 'art' / (PID + sous) / ('claudex-' + sous)
        run.mkdir(parents=True)
        (run / 'stdout.txt').write_text(sortie)
        (run / 'stderr.txt').write_text('')
        (run / 'result.json').write_text(json.dumps({'status': statut}))

    def test_heure_annoncee(self):
        midi = 1798368000 - 1798368000 % 86400 + 10 * 3600 + 47 * 60  # 10 h 47
        self.assertEqual(self.T.heure_reprise(VRAI, midi) - midi, 70 * 60)
        self.assertEqual(self.T.heure_reprise('try again at 9:00 AM', midi) - midi, 1800, 'heure trop loin : essai dans 30 minutes')
        self.assertEqual(self.T.heure_reprise('hit your limit', midi) - midi, 1800)

    def test_revue_coupee_suite_gardee_puis_reprise(self):
        self.essai('-review', 'failed', VRAI)
        p = {'id': PID, 'etat': 'revue_echec', 'phase': 'complet', 'suite_remarques': {'etapes': 1}}
        j = {'projets': [p]}
        self.T.noter_reprise(j, {'action': 'review', 'id': PID}, 0)
        self.assertEqual(p['reprise_credit']['action'], 'review')
        self.assertIn('Reprise automatique', p['message'])
        self.T.enchainer_remarques(j)
        self.assertIn('suite_remarques', p)
        p.pop('suite_remarques')
        self.assertIn('reprise automatique', self.T.blocage_file(p))
        self.T.reprendre_credit(j)
        self.assertFalse(Path(self.env['MONDEV_TURN_REQ']).exists(), 'pas avant l’heure')
        self.assertEqual(json.loads(Path(self.env['MONDEV_REPRISE']).read_text())['id'], PID)
        p['reprise_credit']['a'] = 1
        self.T.reprendre_credit(j)
        self.assertEqual(json.loads(Path(self.env['MONDEV_TURN_REQ']).read_text()), {'action': 'review', 'id': PID})
        self.assertNotIn('reprise_credit', p)
        self.assertFalse(Path(self.env['MONDEV_REPRISE']).exists())

    def test_interrupteur_d_urgence_respecte(self):
        (self.d / 'bloque').write_text('')
        p = {'id': PID, 'reprise_credit': {'action': 'review', 'a': 1}}
        self.T.reprendre_credit({'projets': [p]})
        self.assertFalse(Path(self.env['MONDEV_TURN_REQ']).exists())

    def test_relecture_coupee_ne_reconstruit_pas(self):
        self.essai('-relecture', 'failed', VRAI)
        p = {'id': PID, 'etat': 'construit'}
        self.T.noter_reprise({'projets': [p]}, {'action': 'build', 'id': PID}, 0)
        self.assertEqual(p['reprise_credit']['action'], 'relecture')

    def test_autre_echec_ou_reussite_sans_reprise(self):
        self.essai('-review', 'failed', '{"type":"error","message":"network error"}')
        p = {'id': PID, 'etat': 'revue_echec'}
        self.T.noter_reprise({'projets': [p]}, {'action': 'review', 'id': PID}, 0)
        self.essai('-build', 'completed', VRAI)
        self.T.noter_reprise({'projets': [p]}, {'action': 'build', 'id': PID}, 0)
        self.assertNotIn('reprise_credit', p)

    def test_limite_pendant_les_tests_independants(self):
        testeur = charger('testeur_reprise', 'mondev-testeur')
        flux = lambda texte, erreur: '\n'.join(json.dumps(e) for e in (
            {'type': 'system', 'subtype': 'init', 'tools': [], 'mcp_servers': []},
            {'type': 'result', 'subtype': 'success', 'is_error': erreur, 'result': texte})).encode()
        for texte, erreur, code, attendu in (("You've hit your session limit", True, 1, 75), ('Autre panne', True, 1, 3)):
            with self.assertRaises(testeur.Refus) as vu:
                testeur.parse_stream(flux(texte, erreur), code, {})
            self.assertEqual(vu.exception.code, attendu)
        juge = b"// You've hit your limit : simple commentaire du juge"
        self.assertEqual(testeur.parse_stream(flux(juge.decode(), False), 0, {}), juge)
        p = {'id': PID, 'etat': 'revue_terminee', 'message': self.T.PAUSE_TESTEUR + ', réessayez plus tard.'}
        self.T.noter_reprise({'projets': [p]}, {'action': 'accept_build', 'id': PID}, 0)
        self.assertEqual(p['reprise_credit']['action'], 'accept_build')

    def test_essais_bornes(self):
        self.essai('-review', 'failed', VRAI)
        p = {'id': PID, 'etat': 'revue_echec', 'reprises_credit': self.T.REPRISES_MAX}
        self.T.noter_reprise({'projets': [p]}, {'action': 'review', 'id': PID}, 0)
        self.assertNotIn('reprise_credit', p)

    def test_reveil_par_la_surveillance(self):
        env = dict(os.environ, **self.env, MONDEV_CREDIT_ARTIFACTS=str(self.d / 'rien'), MONDEV_CREDIT_STATE=str(self.d / 'credit.json'),
                   MONDEV_CREDIT_REQ=str(self.d / 'reset.json'), MONDEV_CREDIT_MEM=str(self.d / 'm' / 'memo.json'),
                   MONDEV_CREDIT_WEBHOOK=str(self.d / 'hook'), MONDEV_CREDIT_NOW='1000')
        lancer = lambda: subprocess.run([sys.executable, str(OPS / 'mondev-credit-watch')], env=env, check=True, timeout=20)
        req, rep = Path(self.env['MONDEV_TURN_REQ']), Path(self.env['MONDEV_REPRISE'])
        rep.write_text(json.dumps({'a': 1001, 'id': PID}))
        lancer()
        self.assertFalse(req.exists())
        rep.write_text(json.dumps({'a': 999, 'id': PID}))
        lancer()
        self.assertEqual(json.loads(req.read_text()), {'action': 'file', 'id': PID})
        req.write_text('{"action":"build"}')
        lancer()
        self.assertEqual(req.read_text(), '{"action":"build"}', 'une demande en attente n’est jamais remplacée')


if __name__ == '__main__':
    unittest.main()
