"""Un oubli parmi plus de 300 identifiants ne refuse plus tout le juge : il est inscrit « non_couverte » (27 déc. 2026)."""
import importlib.machinery
import importlib.util
import json
import sys
import unittest
from pathlib import Path

OPS = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(OPS / 'lib'))


def charger(nom, fichier):
    loader = importlib.machinery.SourceFileLoader(nom, str(OPS / fichier))
    m = importlib.util.module_from_spec(importlib.util.spec_from_loader(nom, loader))
    loader.exec_module(m)
    return m


TESTEUR = charger('testeur_complete', 'mondev-testeur')
GEL = charger('gel_complete', 'mondev-gel-tests')
EXPECTED = {'R-%03d' % i: 'exigence' for i in range(200)}


def juge(expected):
    rows = [{'id': i, 'type': k, 'tests': ['t'], 'statut': 'couverte', 'raison': ''} for i, k in expected.items()]
    rows.append({'id': 'DEMANDE-01', 'type': 'demande', 'tests': ['t'], 'statut': 'couverte', 'raison': ''})
    return ('/* MONDEV_TRACABILITE ' + json.dumps({'tracabilite': rows}) + ' */\n\'use strict\';\n').encode()


def bloc(source):
    texte = source.decode()
    return texte[texte.index('{'):texte.index('*/')]


class Completer(unittest.TestCase):
    def test_un_oubli_et_un_type_inverse(self):
        rendu = dict(EXPECTED, **{'R-005': 'reserve'})
        rendu.pop('R-010')
        trace = {}
        source = TESTEUR.completer_tracabilite(juge(rendu), EXPECTED, trace)
        lignes = {r['id']: r for r in GEL.validate_trace([bloc(source)], ['t'], EXPECTED)}
        self.assertEqual((lignes['R-010']['statut'], lignes['R-010']['tests']), ('non_couverte', []))
        self.assertIn('Oublié', lignes['R-010']['raison'])
        self.assertEqual(lignes['R-005']['type'], 'exigence')
        self.assertEqual(trace, {'tracabilite_absents': ['R-010'], 'tracabilite_types': ['R-005']})
        self.assertTrue(source.endswith(b"*/\n'use strict';\n"), 'le code des tests ne change pas')

    def test_trop_d_oublis_refuse_comme_avant(self):
        source = juge(dict(list(EXPECTED.items())[:180]))
        self.assertEqual(TESTEUR.completer_tracabilite(source, EXPECTED, {}), source)
        with self.assertRaises(GEL.Refus):
            GEL.validate_trace([bloc(source)], ['t'], EXPECTED)

    def test_complet_ou_illisible_inchange(self):
        for source in (juge(EXPECTED), b'sans bloc', b'/* MONDEV_TRACABILITE {casse} */'):
            self.assertEqual(TESTEUR.completer_tracabilite(source, EXPECTED, {}), source)


if __name__ == '__main__':
    unittest.main()
