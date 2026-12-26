"""Un test indépendant ignoré est nommé au constructeur (TaxiGo, 26 déc. 2026 : 16/17, deux constructions perdues)."""
import importlib.machinery
import importlib.util
import json
import sys
import unittest
from pathlib import Path
from unittest import mock

OPS = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(OPS / 'lib'))


def charger(nom, fichier):
    loader = importlib.machinery.SourceFileLoader(nom, str(OPS / fichier))
    spec = importlib.util.spec_from_loader(nom, loader)
    m = importlib.util.module_from_spec(spec)
    loader.exec_module(m)
    return m


PROVE = charger('prove_ignore', 'lib/prove.py')
TURN = charger('turn_ignore', 'mondev-turn')


def sortie(*cas):
    lignes = [dict(event='test:pass', line=10 + i, column=1, nesting=0, title=t, **extra)
              for i, (t, extra) in enumerate(cas)]
    n = sum(1 for _, e in cas if e.get('skipped'))
    lignes.append({'event': 'summary', 'counts': {'tests': len(cas), 'pass': len(cas) - n, 'fail': 0,
                                                  'cancelled': 0, 'skipped': n, 'todo': 0}})
    return ('\n'.join(json.dumps(x) for x in lignes) + '\n').encode()


class TestIgnoreNomme(unittest.TestCase):
    def test_le_banc_nomme_le_test_ignore(self):
        v = PROVE.frozen_events(sortie(('FR-001 : réponse', {}), ('REV-72 : manifeste', {'skipped': True})))
        self.assertEqual(v['compteurs']['skipped'], 1)
        self.assertEqual([(d['exigence'], d['nature']) for d in v['diagnostics']], [('REV-72', 'ignore')])

    def test_rien_de_nomme_quand_tout_passe(self):
        v = PROVE.frozen_events(sortie(('FR-001 : réponse', {})))
        self.assertEqual((v['echecs'], v['diagnostics']), ([], []))

    def test_le_constructeur_recoit_l_identifiant_et_la_consigne(self):
        raison = json.dumps(PROVE.frozen_events(sortie(('REV-72 : manifeste', {'skipped': True}))), ensure_ascii=False)
        controle = [{'name': 'frozen', 'status': 'fail', 'reason': raison}]
        with mock.patch.object(TURN, 'contract_ids_for', return_value={'REV-72'}), \
                mock.patch.object(TURN, 'read_proof_checks', return_value=controle):
            r = json.loads(TURN.feedback_text('p', 'r', ['frozen']))['resultats'][0]
        self.assertEqual(r['tests_en_echec'][0]['exigence'], 'REV-72')
        self.assertEqual(r['tests_en_echec'][0]['nature'], 'ignore')
        self.assertIn('construis ce qui manque', r['test_ignore'])


if __name__ == '__main__':
    unittest.main()
