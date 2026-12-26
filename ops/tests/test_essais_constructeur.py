"""Le constructeur lance les tests du projet, par une seule commande exacte (D21, accord de Zaki du 26 déc. 2026)."""
import importlib.machinery
import importlib.util
import io
import os
import re
import subprocess
import sys
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path
from unittest import mock

OPS = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(OPS / 'lib'))
PID = 'p-20261225-232012-b648'
DROIT = '--allowedTools=Bash(/usr/local/sbin/mondev-essais)'


def charger(nom, fichier):
    loader = importlib.machinery.SourceFileLoader(nom, str(OPS / fichier))
    spec = importlib.util.spec_from_loader(nom, loader)
    m = importlib.util.module_from_spec(spec)
    loader.exec_module(m)
    return m


ESSAIS = charger('mondev_essais', 'mondev-essais')
TURN = charger('turn_essais', 'mondev-turn')


class Commande(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.base = Path(tmp.name).resolve()
        (self.base / PID / 'serveur').mkdir(parents=True)
        (self.base / 'autre').mkdir()
        for objet, nom, valeur in ((ESSAIS, 'PROJETS', self.base), (ESSAIS, 'LIB', OPS / 'lib')):
            p = mock.patch.object(objet, nom, valeur)
            p.start()
            self.addCleanup(p.stop)
        self.addCleanup(os.chdir, os.getcwd())

    def lancer(self, dossier, item=None, options=()):
        import proof_driver
        os.chdir(dossier)
        sortie = io.StringIO()
        with mock.patch.object(proof_driver, 'run_check', return_value=item) as banc, \
                mock.patch.object(sys, 'argv', ['mondev-essais', *options]), \
                redirect_stdout(sortie), redirect_stderr(sortie):
            code = ESSAIS.main()
        return code, sortie.getvalue(), banc

    def test_refuse_hors_d_un_projet_et_toute_option(self):
        for dossier, options in ((self.base, ()), (self.base / 'autre', ()), ('/', ()), (self.base / PID, ('x',))):
            code, _, banc = self.lancer(dossier, options=options)
            self.assertEqual(code, 2)
            banc.assert_not_called()

    def test_passe_par_le_bac_du_banc_sur_une_copie(self):
        code, texte, banc = self.lancer(self.base / PID / 'serveur',
                                        {'name': 'tests', 'status': 'pass', 'reason': "{'tests': 3, 'pass': 3}"})
        self.assertEqual(code, 0)
        self.assertIn('RÉUSSI tests 3, pass 3', texte)
        copie, nom = banc.call_args[0]
        self.assertEqual(nom, 'tests')
        self.assertNotIn(self.base, copie.parents)

    def test_echec_avec_son_message(self):
        raison = ("code=1; compteurs={'tests': 2, 'pass': 1, 'fail': 1}; echecs=[\"REV-1\"]; "
                  'messages=[{"titre": "REV-1 : prix", "message": "attendu 94,94"}]')
        code, texte, _ = self.lancer(self.base / PID, {'name': 'tests', 'status': 'fail', 'reason': raison})
        self.assertEqual(code, 1)
        self.assertIn('ÉCHEC tests 2, pass 1, fail 1', texte)
        self.assertIn('REV-1 : prix\n    attendu 94,94', texte)


class Droit(unittest.TestCase):
    def arguments(self, *args):
        with tempfile.TemporaryDirectory() as d:
            faux = Path(d) / 'sudo'
            faux.write_text('#!/bin/sh\nfor a in "$@"; do echo "$a"; done\n')
            faux.chmod(0o755)
            r = subprocess.run(['sh', str(OPS / 'orch/claude-wrapper'), *args], capture_output=True, text=True,
                               env={'PATH': d + ':/usr/bin:/bin'})
        return r.stdout.splitlines()

    def test_construction_seulement(self):
        self.assertIn(DROIT, self.arguments('-p', '--permission-mode', 'acceptEdits', '--effort', 'high'))
        for mode in ('dontAsk', 'plan'):
            self.assertNotIn(DROIT, self.arguments('-p', '--permission-mode', mode))

    def test_un_seul_droit_exact(self):
        texte = (OPS / 'orch/claude-wrapper').read_text(encoding='utf-8')
        self.assertEqual(re.findall(r'--allowedTools\S*"', texte), [DROIT + '"'])

    def test_le_constructeur_est_prevenu(self):
        self.assertIn('/usr/local/sbin/mondev-essais', TURN.ESSAIS)
        self.assertIn('sans option', TURN.ESSAIS)


if __name__ == '__main__':
    unittest.main()
