"""mondev-conso résume les rapports ccusage en agrégats estimés, sans contenu de conversation."""
import importlib.machinery
import importlib.util
import json
import unittest
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

OPS = Path(__file__).resolve().parents[1]
FX = OPS / 'tests' / 'fixtures'


def charger():
    loader = importlib.machinery.SourceFileLoader('mondev_conso', str(OPS / 'mondev-conso'))
    spec = importlib.util.spec_from_loader('mondev_conso', loader)
    m = importlib.util.module_from_spec(spec)
    loader.exec_module(m)
    return m


C = charger()
CLAUDE = json.loads((FX / 'ccusage-claude-daily.json').read_text())
BLOCS = json.loads((FX / 'ccusage-blocks.json').read_text())
CODEX = json.loads((FX / 'ccusage-codex-daily.json').read_text())
MIDI = datetime(2026, 12, 12, 17, 0, tzinfo=ZoneInfo('UTC'))


class Conso(unittest.TestCase):
    def test_resume_claude_du_jour(self):
        r = C.resumer(CLAUDE, BLOCS, CODEX, MIDI, 1.38)
        self.assertTrue(r['estimation'])
        self.assertEqual(r['source'], 'ccusage 20.1.3')
        self.assertEqual(r['maj'], '2026-12-12T17:00:00Z')
        self.assertEqual(r['claude']['aujourdhui'], {'jetons': 3500, 'valeur_api_usd': 0.0111,
                                                     'valeur_api_cad_estimee': 0.02})
        self.assertEqual(r['claude']['trente_jours']['jetons'], 3500)
        self.assertEqual(r['codex']['aujourdhui']['jetons'], 0)
        self.assertIn('limite exacte du plan Max', r['note'])

    def test_fenetre_terminee_sert_de_repere(self):
        f = C.resumer(CLAUDE, BLOCS, None, MIDI, 1.38)['claude']['fenetre_5h']
        self.assertFalse(f['active'])
        self.assertEqual(f['repere_plus_grosse_fenetre'], 3500)

    def test_fenetre_active(self):
        blocs = json.loads(json.dumps(BLOCS))
        blocs['blocks'][0].update(isActive=True, projection={'totalTokens': 9000})
        f = C.fenetre(blocs)
        self.assertEqual((f['active'], f['jetons'], f['projection_jetons'], f['fin']),
                         (True, 3500, 9000, '2026-12-12T20:00:00.000Z'))

    def test_jour_local_de_toronto(self):
        # 3 h UTC le 13 = 22 h le 12 à Toronto : la journée du 12 reste « aujourd'hui ».
        tard = datetime(2026, 12, 13, 3, 0, tzinfo=ZoneInfo('UTC'))
        self.assertEqual(C.resumer(CLAUDE, None, None, tard, 1.38)['claude']['aujourdhui']['jetons'], 3500)

    def test_outil_illisible(self):
        r = C.resumer(None, None, None, MIDI, 1.38)
        self.assertIsNone(r['claude'])
        self.assertIsNone(r['codex'])
        r = C.resumer({'daily': 'x'}, {'blocks': None}, {}, MIDI, 1.38)
        self.assertEqual(r['claude']['trente_jours']['jetons'], 0)
        self.assertIsNone(r['claude']['fenetre_5h'])

    def test_valeurs_negatives_ou_booleennes_ignorees(self):
        r = C.jours({'daily': [{'date': '2026-12-12', 'totalTokens': -5, 'totalCost': True}]}, '2026-12-12', 1.38)
        self.assertEqual(r['aujourdhui']['jetons'], 0)
        self.assertEqual(r['aujourdhui']['valeur_api_usd'], 0.0)

    def test_aucun_contenu_de_conversation(self):
        sortie = json.dumps(C.resumer(CLAUDE, BLOCS, CODEX, MIDI, 1.38))
        for interdit in ('sessionId', 'content', 'cwd', 'modelBreakdowns'):
            self.assertNotIn(interdit, sortie)

    def test_telemetrie_coupee_et_compte_dedie(self):
        source = (OPS / 'mondev-conso').read_text()
        self.assertIn("'CCUSAGE_TELEMETRY_DISABLED=1'", source)
        self.assertIn("'--offline'", source)
        self.assertEqual(C.COMPTES['claude'][0], 'cl-exec')

    def test_version_figee_partout(self):
        paquet = json.loads((OPS / 'conso' / 'package.json').read_text())
        verrou = json.loads((OPS / 'conso' / 'package-lock.json').read_text())
        self.assertEqual(paquet['dependencies']['ccusage'], C.VERSION)
        self.assertEqual(verrou['packages']['node_modules/ccusage']['version'], C.VERSION)


if __name__ == '__main__':
    unittest.main()
