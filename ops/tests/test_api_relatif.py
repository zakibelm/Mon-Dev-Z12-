"""Preuve « api » générique : l'interface appelle son API par des chemins relatifs."""
import shutil
import subprocess
import unittest
from pathlib import Path

OPS = Path(__file__).resolve().parents[1]
PREUVE = OPS / 'lib' / 'api-proof.cjs'


def verdict(script):
    r = subprocess.run(['node', '--expose-internals', str(PREUVE)], input=script.encode(),
                       stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=20)
    return r.returncode, r.stdout.decode().strip()


@unittest.skipUnless(shutil.which('node'), 'node absent')
class ApiRelatif(unittest.TestCase):
    def test_chemins_relatifs_acceptes(self):
        code, sortie = verdict("const url = `api/v1/reservations?salle=${s}`;"
                               "fetch(url, {method: 'GET'}); fetch('sante');")
        self.assertEqual(code, 0, sortie)
        self.assertIn('chemins absolus=0', sortie)

    def test_gabarit_reception_accepte(self):
        code, sortie = verdict("async function api(m, chemin) { const relatif = chemin.replace(/^\\//, '');"
                               " return fetch(relatif, {method: m}); } api('GET', 'api/v1/moi');")
        self.assertEqual(code, 0, sortie)

    def test_chemin_racine_refuse(self):
        code, sortie = verdict("const base = '/api/v1/reservations'; fetch(base);")
        self.assertEqual(code, 1)
        self.assertIn('chemins relatifs', sortie)

    def test_fetch_racine_direct_refuse(self):
        self.assertEqual(verdict("fetch('/sante');")[0], 1)

    def test_adresse_http_refusee_mais_pas_l_espace_svg(self):
        self.assertEqual(verdict("fetch('https://exemple.test/api');")[0], 1)
        code, sortie = verdict("document.createElementNS('http://www.w3.org/2000/svg', 'svg'); fetch('sante');")
        self.assertEqual(code, 0, sortie)

    def test_sans_fetch_refuse(self):
        self.assertEqual(verdict("console.log('rien');")[0], 1)

    def test_consignes_mentionnent_les_chemins_relatifs(self):
        texte = (OPS / 'mondev-turn').read_text(encoding='utf-8')
        self.assertIn("fetch('api/v1/reservations')", texte)
        self.assertIn('chemins relatifs sans barre initiale', texte)


if __name__ == '__main__':
    unittest.main()


@unittest.skipUnless(shutil.which('node'), 'node absent')
class ScriptsLocaux(unittest.TestCase):
    """L'interface peut charger son code depuis un fichier .js local (<script src="app.js">)."""

    def test_plusieurs_scripts_dont_un_module(self):
        code, sortie = verdict("console.log('inline');\0import { x } from './y.js'; fetch('api/livres');")
        self.assertEqual(code, 0, sortie)
        self.assertIn('fetch identifies=1', sortie)

    def test_absolu_dans_fichier_local_refuse(self):
        self.assertEqual(verdict("const a = 1;\0fetch('/api/livres');")[0], 1)

    def test_fichiers_locaux_lus_sans_sortir_du_projet(self):
        import importlib.machinery
        import importlib.util
        import tempfile
        loader = importlib.machinery.SourceFileLoader('prove_api', str(OPS / 'lib' / 'prove.py'))
        spec = importlib.util.spec_from_loader('prove_api', loader)
        prove = importlib.util.module_from_spec(spec)
        loader.exec_module(prove)
        with tempfile.TemporaryDirectory() as d:
            racine = Path(d) / 'projet'
            racine.mkdir()
            (racine / 'app.js').write_text("fetch('api/livres');", encoding='utf-8')
            (Path(d) / 'dehors.js').write_text("fetch('/secret');", encoding='utf-8')
            (racine / 'index.html').write_text(
                '<!doctype html><html><head><title>t</title></head><body>'
                '<script src="app.js"></script><script src="../dehors.js"></script>'
                '<script src="https://cdn.exemple/x.js"></script><script src="/abs.js"></script>'
                '<script>console.log(1)</script></body></html>', encoding='utf-8')
            ancien = prove.P
            prove.P = racine
            try:
                page = prove.html()
                self.assertEqual(prove.local_scripts(page), ["fetch('api/livres');"])
            finally:
                prove.P = ancien
