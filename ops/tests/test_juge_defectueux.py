"""Un juge qui plante sur sa propre erreur est refait une fois ; un vrai écart reste un échec (TaxiGo, 27 déc. 2026)."""
import importlib.machinery
import importlib.util
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

OPS = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(OPS / 'lib'))


def charger(nom, fichier):
    loader = importlib.machinery.SourceFileLoader(nom, str(OPS / fichier))
    m = importlib.util.module_from_spec(importlib.util.spec_from_loader(nom, loader))
    loader.exec_module(m)
    return m


TURN = charger('turn_juge_defectueux', 'mondev-turn')
PROVE = charger('prove_juge_defectueux', 'lib/prove.py')
import regles_juge  # noqa: E402
PID = 'p-20261225-232012-b648'
ENTETE = "const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');\n"
NU = "test('FR-001 : base', () => { fs.readFileSync(undefined); });\n"
ABANDON = "test('FR-002 : prix', (t) => { t.skip('champs inconnus'); });\n"
ECART = "test('FR-003 : statut', () => { assert.equal(500, 200); });\n"
REPONSE = "test('FR-004 : champ', () => { const r = {}; return r.json.prix; });\n"
OK = "test('FR-005 : ok', () => {});\n"


def raison(corps):
    with tempfile.TemporaryDirectory() as d:
        f = Path(d) / 'conformite.test.js'
        f.write_text(ENTETE + corps)
        r = subprocess.run([shutil.which('node'), '--test', '--test-reporter=' + str(OPS / 'lib/frozen-reporter.cjs'), str(f)],
                           capture_output=True, timeout=60)
    return json.dumps(PROVE.frozen_events(r.stdout))


def defectueux(corps, failed=('frozen',)):
    checks = [{'name': 'frozen', 'status': 'fail', 'reason': raison(corps)}]
    with mock.patch.object(TURN, 'read_proof_checks', return_value=checks):
        return TURN.juge_defectueux(PID, 'report.json', list(failed))


@unittest.skipUnless(shutil.which('node'), 'node absent')
class Reconnaitre(unittest.TestCase):
    def test_erreur_du_juge_avec_abandons(self):
        self.assertTrue(defectueux(NU + ABANDON + OK))

    def test_un_vrai_ecart_suffit_a_dire_non(self):
        self.assertFalse(defectueux(NU + ECART))

    def test_reponse_inattendue_du_serveur_n_est_pas_une_erreur_du_juge(self):
        self.assertFalse(defectueux(REPONSE))
        self.assertFalse(defectueux(NU + REPONSE))

    def test_abandons_seuls_restent_un_echec(self):
        self.assertFalse(defectueux(ABANDON + OK))

    def test_autre_controle_en_echec(self):
        self.assertFalse(defectueux(NU, ('frozen', 'tests')))


class Refaire(unittest.TestCase):
    def refaire(self, p, erreur=None, nouveau=True):
        with tempfile.TemporaryDirectory() as d:
            racine = Path(d)
            (racine / PID).mkdir()
            (racine / PID / 'conformite.test.js').write_text('ancien')
            vus = []

            def ensure(projet, pid, mode, j=None):
                vus.append((projet['etat'], projet['tentatives_testeur'], (racine / PID).exists()))
                if nouveau:
                    (racine / PID).mkdir()
                return erreur
            with mock.patch.object(TURN, 'FROZEN_ROOT', d), mock.patch.object(TURN, 'save'), \
                    mock.patch.object(TURN, 'plan_fingerprint', return_value='a' * 64), \
                    mock.patch.object(TURN, 'frozen_file_for', side_effect=lambda pid: 'x' if (racine / pid).exists() else None), \
                    mock.patch.object(TURN, 'ensure_frozen', side_effect=ensure):
                err = TURN.refaire_juge({'projets': [p]}, p, PID)
            return err, vus, [a.name for a in racine.glob('.archive-*/gel/conformite.test.js')]

    def test_une_fois_archive_puis_nouveau(self):
        p = {'id': PID, 'etat': 'construction_en_cours', 'tentatives_testeur': 2}
        err, vus, archives = self.refaire(p)
        self.assertIsNone(err)
        self.assertEqual(vus, [('revue_terminee', 0, False)])
        self.assertEqual(len(archives), 1)
        self.assertEqual(p['etat'], 'construction_en_cours')
        err, vus, archives = self.refaire(p)
        self.assertIn('déjà été refait', err)
        self.assertEqual((vus, archives), ([], []))

    def test_echec_du_testeur_ou_juge_absent(self):
        self.assertEqual(self.refaire({'etat': 'x'}, erreur='Refus.', nouveau=False)[0], 'Refus.')
        self.assertEqual(self.refaire({'etat': 'x'}, nouveau=False)[0], 'Nouveau juge absent.')


class Annoncer(unittest.TestCase):
    def test_abandon_interdit_et_annonce(self):
        import re
        motifs = [rx for nom, rx in regles_juge.BLOCKED if 'skip' in nom]
        for texte in ("t.skip('x')", 'test.todo("x")', '{ skip: true }'):
            self.assertTrue(any(re.search(m, texte) for m in motifs), texte)
        self.assertIn('skip', regles_juge.consignes({}))
        self.assertIn('ne les devine pas', (OPS / 'lib/testeur-gabarit.txt').read_text())


if __name__ == '__main__':
    unittest.main()
