"""Un plan qui grandit dépasse 256 identifiants : le gel les accepte (TaxiGo, 26 déc. 2026)."""
import importlib.machinery
import importlib.util
import json
import sys
import tempfile
import unittest
from pathlib import Path

OPS = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(OPS / 'lib'))


def charger(nom, fichier):
    loader = importlib.machinery.SourceFileLoader(nom, str(OPS / fichier))
    m = importlib.util.module_from_spec(importlib.util.spec_from_loader(nom, loader))
    loader.exec_module(m)
    return m


GEL = charger('gel_limite', 'mondev-gel-tests')
TURN = charger('turn_limite', 'mondev-turn')


def bloc(n):
    return json.dumps({'tracabilite': [{'id': 'R-%d' % i, 'type': 'demande', 'tests': ['t'], 'statut': 'couverte', 'raison': ''} for i in range(n)]})


class Limite(unittest.TestCase):
    def test_278_entrees_acceptees_et_borne_claire(self):
        self.assertEqual(len(GEL.validate_trace([bloc(278)], ['t'], {})), 278)
        with self.assertRaisesRegex(GEL.Refus, 'trop longue'):
            GEL.validate_trace([bloc(GEL.TRACE_ENTREES + 1)], ['t'], {})
        with self.assertRaisesRegex(GEL.Refus, 'invalide'):
            GEL.validate_trace(['{"tracabilite": []}'], ['t'], {})

    def test_clic_sur_construire_rend_les_essais_du_testeur(self):
        pid = 'p-20261226-120000-ab12'
        with tempfile.TemporaryDirectory() as d:
            vus = []
            for nom, v in (('REQ', d + '/req.json'), ('STATE', d + '/turns.json'), ('BLOQUE', d + '/bloque'), ('PROJ', d), ('FILE', d + '/file'),
                           ('STOP_MISSION', d + '/stop'), ('FLAG', d + '/feu'), ('do_build', lambda j, p: vus.append(TURN.find(j, p)['tentatives_testeur']))):
                self.addCleanup(setattr, TURN, nom, getattr(TURN, nom))
                setattr(TURN, nom, v)
            for suite, attendu in ((None, 0), ({'etapes': 1}, 1)):
                p = {'id': pid, 'etat': 'revue_terminee', 'tentatives_testeur': 1 if suite else 2}
                if suite:
                    p['suite_remarques'] = suite
                Path(TURN.STATE).write_text(json.dumps({'projets': [p]}), encoding='utf-8')
                Path(TURN.REQ).write_text(json.dumps({'action': 'build', 'id': pid}), encoding='utf-8')
                TURN.main()
                self.assertEqual(vus[-1], attendu)


if __name__ == '__main__':
    unittest.main()
