"""Fichiers sensibles (avertissement, jamais bloquant) et relecture du diff par l'auditeur."""
import contextlib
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

OPS = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(OPS / 'lib'))
loader = importlib.machinery.SourceFileLoader('mondev_turn_sr', str(OPS / 'mondev-turn'))
spec = importlib.util.spec_from_loader('mondev_turn_sr', loader)
TURN = importlib.util.module_from_spec(spec)
loader.exec_module(TURN)
PID = 'p-20261215-120000-abcd'


def git(d, *args):
    return subprocess.run(['git', '-C', str(d), '-c', 'user.name=t', '-c', 'user.email=t@t', *args],
                          check=True, capture_output=True, text=True).stdout


class Base(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        root = Path(self.tmp.name)
        for name, value in (('PROJ', str(root / 'projets')), ('SENSIBLES_DIR', str(root / 'sensibles')),
                            ('ART', str(root / 'art')), ('DRY', True)):
            self.addCleanup(setattr, TURN, name, getattr(TURN, name))
            setattr(TURN, name, value)
        self.d = root / 'projets' / PID
        self.d.mkdir(parents=True)
        git(self.d, 'init', '-q')
        (self.d / '.gitignore').write_text('.env\n')
        (self.d / 'Dockerfile').write_text('FROM node:22\n')
        (self.d / 'index.js').write_text('console.log(1)\n')
        git(self.d, 'add', '-A')
        git(self.d, 'commit', '-q', '-m', 'depart')
        self.p = {'id': PID, 'etat': 'construit', 'phase': 'complet', 'message': 'Construction terminee.'}
        self.j = {'projets': [self.p]}


class Classement(unittest.TestCase):
    def test_types(self):
        for path, kind in (('.env', 'secret'), ('serveur/.env.local', 'secret'), ('cles/prod.pem', 'secret'),
                           ('id_rsa', 'secret'), ('.npmrc', 'secret'), ('Dockerfile', 'deploiement'),
                           ('docker-compose.yml', 'deploiement'), ('.github/workflows/ci.yml', 'deploiement'),
                           ('vercel.json', 'deploiement'), ('ops/mondev.service', 'deploiement'),
                           ('.env.example', None), ('index.js', None), ('README.md', None), ('keyboard.js', None)):
            self.assertEqual(TURN.sensitive_kind(path), kind, path)


class Sensibles(Base):
    def construire(self):
        """Simule un tour : un fichier ignoré ajouté, un fichier suivi modifié, un fichier normal."""
        before = TURN.sensitive_baseline(self.p, PID, TURN.sensitive_scan(str(self.d)))
        (self.d / '.env').write_text('CLE=secrete\n')
        (self.d / 'Dockerfile').write_text('FROM node:22\nEXPOSE 80\n')
        (self.d / 'index.js').write_text('console.log(2)\n')
        git(self.d, 'add', '-A')
        git(self.d, 'commit', '-q', '-m', 'Construction par Claude')
        return TURN.record_sensitive(self.p, PID, before, str(self.d))

    def test_avertissement_sans_blocage(self):
        notice = self.construire()
        self.assertIn('Attention : 2 fichiers sensibles touchés', notice)
        self.assertEqual(self.p['etat'], 'construit')
        self.assertEqual(self.p['sensibles']['fichiers'], [
            {'chemin': '.env', 'type': 'secret', 'etat': 'A'},
            {'chemin': 'Dockerfile', 'type': 'deploiement', 'etat': 'M'}])
        self.assertIsNone(self.p['sensibles']['decision'])
        self.assertNotIn('secrete', json.dumps(self.j))
        backup = Path(TURN.sensitive_backup_path(PID))
        self.assertEqual(backup.stat().st_mode & 0o777, 0o600)

    def test_aucun_fichier_sensible(self):
        before = TURN.sensitive_scan(str(self.d))
        (self.d / 'index.js').write_text('console.log(3)\n')
        self.assertEqual(TURN.record_sensitive(self.p, PID, before, str(self.d)), '')
        self.assertNotIn('sensibles', self.p)

    def test_accepter(self):
        self.construire()
        TURN.do_sensitive(self.j, PID, 'accepter')
        self.assertEqual(self.p['sensibles']['decision'], 'acceptee')
        self.assertTrue((self.d / '.env').exists())

    def test_refuser_remet_l_etat_d_avant(self):
        self.construire()
        TURN.do_sensitive(self.j, PID, 'refuser')
        self.assertEqual(self.p['sensibles']['decision'], 'refusee', self.p['message'])
        self.assertFalse((self.d / '.env').exists())
        self.assertEqual((self.d / 'Dockerfile').read_text(), 'FROM node:22\n')
        self.assertEqual((self.d / 'index.js').read_text(), 'console.log(2)\n')
        self.assertIn('refusés par l’utilisateur', git(self.d, 'log', '-1', '--format=%s'))
        self.assertEqual(git(self.d, 'status', '--porcelain'), '')
        self.assertIn('2 fichier(s) remis', self.p['message'])

    def test_refus_garde_un_fichier_modifie_depuis(self):
        self.construire()
        (self.d / '.env').write_text('CLE=autre\n')
        TURN.do_sensitive(self.j, PID, 'refuser')
        self.assertTrue((self.d / '.env').exists())
        self.assertEqual((self.d / 'Dockerfile').read_text(), 'FROM node:22\n')
        self.assertEqual(self.p['sensibles']['non_restaures'], ['.env'])

    def test_refus_impossible_si_depot_modifie(self):
        self.construire()
        (self.d / 'index.js').write_text('pas enregistre\n')
        TURN.do_sensitive(self.j, PID, 'refuser')
        self.assertIsNone(self.p['sensibles']['decision'])
        self.assertTrue((self.d / '.env').exists())

    def test_second_tour_garde_la_reference_du_premier(self):
        self.construire()
        before = TURN.sensitive_baseline(self.p, PID, TURN.sensitive_scan(str(self.d)))
        (self.d / 'vercel.json').write_text('{}\n')
        git(self.d, 'add', '-A')
        git(self.d, 'commit', '-q', '-m', 'Construction par Claude')
        TURN.record_sensitive(self.p, PID, before, str(self.d))
        self.assertEqual([f['chemin'] for f in self.p['sensibles']['fichiers']], ['.env', 'Dockerfile', 'vercel.json'])
        TURN.do_sensitive(self.j, PID, 'refuser')
        self.assertEqual((self.d / 'Dockerfile').read_text(), 'FROM node:22\n')
        self.assertFalse((self.d / 'vercel.json').exists())

    def test_pas_de_decision_en_attente(self):
        TURN.do_sensitive(self.j, PID, 'refuser')
        self.assertIn('Aucun changement', self.p['message'])


FAUX_RUNNER = r'''#!/usr/bin/env python3
import json, sys
args = sys.argv[1:]
out = {'args': args, 'consigne': open(args[args.index('--feedback') + 1], encoding='utf-8').read()}
json.dump(out, open(sys.argv[0] + '.appel.json', 'w'))
print(json.dumps({'provider': 'codex', 'mode': 'inspect', 'artifacts': args[args.index('--artifacts') + 1] + '/claudex-1'}))
'''


class Relecture(Base):
    def setUp(self):
        super().setUp()
        root = Path(self.tmp.name)
        self.runner = root / 'claudex-run'
        self.runner.write_text(FAUX_RUNNER)
        self.runner.chmod(0o755)
        flag = root / 'turns-enabled'
        flag.write_text('')
        self.base = git(self.d, 'rev-parse', 'HEAD').strip()
        self.record = {'status': 'completed', 'mode': 'inspect', 'response': {
            'verdict': 'REVISE', 'summary': 'Un défaut.', 'coverage': [], 'limitations': [],
            'findings': [{'id': 'F1', 'severity': 'high', 'path': 'index.js', 'evidence': 'e', 'fix': 'f'}]}}
        modes = []
        self.modes = modes

        def fake_review(stdout, out, mode='review'):
            modes.append(mode)
            return self.record, 'x', 'y'

        @contextlib.contextmanager
        def fake_feedback(text):
            path = root / 'consigne.txt'
            path.write_text(text, encoding='utf-8')
            yield path

        for name, value in (('RUN', str(self.runner)), ('FLAG', str(flag)), ('GATE', '/bin/true'),
                            ('current_review', fake_review), ('host_feedback', fake_feedback),
                            ('service_deadline', lambda: time.monotonic() + 3000), ('save', lambda j, **k: None)):
            self.addCleanup(setattr, TURN, name, getattr(TURN, name))
            setattr(TURN, name, value)

    def appel(self):
        return json.loads(Path(str(self.runner) + '.appel.json').read_text())

    def test_l_auditeur_relit_le_diff_sans_le_rapport_du_constructeur(self):
        notice = TURN.run_inspection(self.j, self.p, PID, self.base, 'claude')
        call = self.appel()
        args = call['args']
        self.assertEqual(args[0], 'inspect')
        self.assertEqual(args[args.index('--provider') + 1], 'codex')
        self.assertEqual(args[args.index('--builder') + 1], 'claude')
        self.assertEqual(args[args.index('--base') + 1], self.base)
        self.assertNotIn('--resume', args)
        self.assertIn('Aucun rapport, résumé ni justification du constructeur', call['consigne'])
        self.assertEqual(self.modes, ['inspect'])
        self.assertEqual(notice, ' Relecture du diff par ChatGPT : REVISE (1 remarque).')
        rl = self.p['relecture']
        self.assertEqual((rl['statut'], rl['verdict'], rl['auditeur']), ('terminee', 'REVISE', 'ChatGPT'))
        self.assertEqual(rl['remarques'][0]['fichier'], 'index.js')
        self.assertEqual(self.p['etat'], 'construit')
        self.assertNotIn('activite', self.p)

    def test_codex_constructeur_relu_par_claude(self):
        TURN.run_inspection(self.j, self.p, PID, self.base, 'codex')
        args = self.appel()['args']
        self.assertEqual(args[args.index('--provider') + 1], 'claude')

    def test_echec_non_bloquant(self):
        self.record = {'status': 'failed', 'error': 'Codex exited 1'}
        notice = TURN.run_inspection(self.j, self.p, PID, self.base, 'claude')
        self.assertIn('échouée', notice)
        self.assertEqual(self.p['relecture']['statut'], 'echec')
        self.assertEqual(self.p['etat'], 'construit')

    def test_temps_insuffisant(self):
        TURN.service_deadline = lambda: time.monotonic() + 30
        notice = TURN.run_inspection(self.j, self.p, PID, self.base, 'claude')
        self.assertIn('temps restant insuffisant', notice)
        self.assertFalse(Path(str(self.runner) + '.appel.json').exists())

    def test_relance_depuis_la_carte(self):
        self.p['relecture'] = {'statut': 'echec', 'base': self.base, 'constructeur': 'Claude'}
        TURN.do_inspection(self.j, PID)
        self.assertEqual(self.p['relecture']['statut'], 'terminee')
        self.assertTrue(self.p['message'].startswith('Relecture du diff relancée.'))

    def test_relance_refusee_sans_base(self):
        TURN.do_inspection(self.j, PID)
        self.assertIn('après une construction complète', self.p['message'])


if __name__ == '__main__':
    unittest.main()
