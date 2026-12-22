"""Point de reprise bloqué par un secret écrit en dur : fichier mis à l'écart, remis à sa version enregistrée."""
import importlib.machinery
import importlib.util
import os
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

OPS = Path(__file__).resolve().parents[1]


def charger():
    loader = importlib.machinery.SourceFileLoader('turn_secrets', str(OPS / 'mondev-turn'))
    spec = importlib.util.spec_from_loader(loader.name, loader)
    m = importlib.util.module_from_spec(spec)
    loader.exec_module(m)
    return m


TURN = charger()


class SecretsReprise(unittest.TestCase):
    def setUp(self):
        self.d = Path(tempfile.mkdtemp())
        self.q = Path(tempfile.mkdtemp())
        self.saved = (TURN.DRY, TURN.QUARANTAINE)
        TURN.DRY, TURN.QUARANTAINE = True, str(self.q)
        g = lambda *a: subprocess.run(['git', '-C', str(self.d), *a], check=True, capture_output=True)
        g('init', '-q'); g('config', 'user.email', 't@t'); g('config', 'user.name', 't')
        (self.d / 'serveur').mkdir()
        (self.d / 'serveur' / 'base.js').write_text("const mdp = genere();\n")
        g('add', '-A'); g('commit', '-qm', 'base')
        (self.d / 'serveur' / 'base.js').write_text("const a = 1;\nconst password = 'DemoSalon2026!';\n")
        (self.d / 'serveur' / 'nouveau.js').write_text("module.exports = { api_key: 'abcdefghijkl' };\n")
        (self.d / 'tests').mkdir()
        (self.d / 'tests' / 'a.test.js').write_text("const password = 'pour-les-tests';\n")

    def tearDown(self):
        TURN.DRY, TURN.QUARANTAINE = self.saved
        shutil.rmtree(self.d); shutil.rmtree(self.q)

    def test_reperage_sans_valeur_et_hors_tests(self):
        trouves = TURN.secrets_en_dur(str(self.d), ['serveur/base.js', 'serveur/nouveau.js', 'tests/a.test.js'])
        self.assertEqual(trouves, [('serveur/base.js', 2, 'secret_litteral'), ('serveur/nouveau.js', 1, 'secret_litteral')])
        self.assertNotIn('DemoSalon2026', repr(trouves))

    def test_quarantaine_puis_remise(self):
        trouves = TURN.secrets_en_dur(str(self.d), ['serveur/base.js', 'serveur/nouveau.js'])
        dest = Path(TURN.mettre_en_quarantaine(str(self.d), 'p-1', trouves))
        self.assertEqual((self.d / 'serveur' / 'base.js').read_text(), "const mdp = genere();\n")
        self.assertFalse((self.d / 'serveur' / 'nouveau.js').exists())
        self.assertIn('DemoSalon2026!', (dest / 'serveur__base.js').read_text())
        self.assertEqual(oct(os.stat(dest.parent).st_mode & 0o777), '0o700')
        self.assertTrue((self.d / 'tests' / 'a.test.js').exists())


if __name__ == '__main__':
    unittest.main()
