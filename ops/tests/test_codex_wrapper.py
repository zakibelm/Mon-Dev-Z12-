"""Modele de l'auditeur (D30) : Terra par defaut, un choix explicite garde la priorite."""
import os
import pathlib
import subprocess
import tempfile
import unittest

WRAPPER = pathlib.Path(__file__).resolve().parents[1] / 'orch' / 'codex-wrapper'
DEFAUT = 'model="gpt-6.1-terra"'


class CodexWrapper(unittest.TestCase):
    def lancer(self, *args):
        with tempfile.TemporaryDirectory() as d:
            faux = pathlib.Path(d) / 'sudo'
            faux.write_text('#!/bin/sh\nfor a in "$@"; do printf "%s\\n" "$a"; done\n')
            faux.chmod(0o755)
            env = dict(os.environ, PATH=d + os.pathsep + os.environ['PATH'])
            r = subprocess.run(['sh', str(WRAPPER), *args], env=env, capture_output=True, text=True, timeout=10)
        self.assertEqual(r.returncode, 0, r.stderr)
        lignes = r.stdout.splitlines()
        return lignes[lignes.index('/home/cx-exec/.local/bin/codex') + 1:]

    def test_terra_par_defaut(self):
        self.assertEqual(self.lancer('exec', '--json', '-'), ['-c', DEFAUT, 'exec', '--json', '-'])

    def test_terra_aussi_en_reprise_de_session(self):
        self.assertEqual(self.lancer('exec', 'resume', 'abc', '-'), ['-c', DEFAUT, 'exec', 'resume', 'abc', '-'])

    def test_modele_explicite_respecte(self):
        for choix in (['-m', 'gpt-6.3-astra'], ['--model=gpt-6.3-astra'], ['-c', 'model="gpt-6.3-astra"']):
            args = ['exec', *choix, '-']
            self.assertEqual(self.lancer(*args), args)

    def test_autres_commandes_inchangees(self):
        self.assertEqual(self.lancer('--version'), ['--version'])

    def test_effort_seul_garde_terra(self):
        args = ['exec', '-c', 'model_reasoning_effort="high"', '-']
        self.assertEqual(self.lancer(*args), ['-c', DEFAUT, *args])


if __name__ == '__main__':
    unittest.main()
