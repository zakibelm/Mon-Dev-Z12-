"""Méthode Superpowers : plan en tâches (TACHES.md) écrit par le constructeur, bilan non bloquant."""
import importlib.machinery
import importlib.util
import sys
import tempfile
import unittest
from pathlib import Path

OPS = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(OPS / 'lib'))


def charger(nom, fichier):
    loader = importlib.machinery.SourceFileLoader(nom, str(OPS / fichier))
    spec = importlib.util.spec_from_loader(nom, loader)
    m = importlib.util.module_from_spec(spec)
    loader.exec_module(m)
    return m


TURN = charger('mondev_turn_sp', 'mondev-turn')
TESTEUR = charger('mondev_testeur_sp', 'mondev-testeur')
GEL = charger('mondev_gel_sp', 'mondev-gel-tests')

TACHES = """# Plan des tâches

**But** : API de tâches

### Tâche 1 : Créer une tâche
**Fichiers** : Créer `serveur/src/taches.js` ; Tester `serveur/tests/taches.test.js`
- [x] Écrire le test qui échoue
- [x] Lancer le test : il échoue
- [x] Écrire le code minimal
- [x] Lancer le test : il passe
- [x] Relire la tâche et faire le commit
**Vérification** : `node --test serveur/tests` → 1 test réussi

### Tâche 2 : Supprimer une tâche
**Fichiers** : Modifier `serveur/src/taches.js`
- [x] Écrire le test qui échoue
- [ ] Lancer le test : il échoue
"""


class Methode(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        saved = (TURN.DRY, TURN.PROJ)
        self.addCleanup(lambda: (setattr(TURN, 'DRY', saved[0]), setattr(TURN, 'PROJ', saved[1])))
        TURN.DRY, TURN.PROJ = True, self.tmp.name

    def plan_cree(self):
        j = {'projets': []}
        TURN.do_plan(j, 'Une API de tâches avec une interface')
        pid = j['projets'][0]['id']
        return (Path(self.tmp.name) / pid / 'PLAN.md').read_bytes()

    def test_nouveau_plan_contient_la_methode(self):
        plan = self.plan_cree().decode('utf-8')
        self.assertIn(TURN.METHODE_TITRE, plan)
        self.assertIn('TACHES.md', plan)
        self.assertIn('Ecrire le test qui echoue', plan)

    def test_methode_hors_contrat(self):
        plan = self.plan_cree()
        self.assertEqual(TESTEUR.demande(plan), 'Une API de tâches avec une interface\n'.encode('utf-8'))
        self.assertEqual(GEL.plan_trace_ids(plan.decode('utf-8'), ()), {})
        gabarit = (OPS / 'lib' / 'testeur-gabarit.txt').read_text(encoding='utf-8')
        self.assertIn('Ignore la section « Methode de construction »', gabarit)

    def test_lecture_des_taches(self):
        liste = TURN.taches(TACHES)
        self.assertEqual([t['titre'] for t in liste], ['Créer une tâche', 'Supprimer une tâche'])
        self.assertEqual((liste[0]['faites'], liste[0]['etapes'], liste[0]['verification']), (5, 5, True))
        self.assertEqual((liste[1]['faites'], liste[1]['etapes'], liste[1]['verification']), (1, 2, False))

    def test_bilan(self):
        d = Path(self.tmp.name)
        self.assertEqual(TURN.taches_bilan(d), ' Plan en taches (TACHES.md) absent.')
        (d / 'TACHES.md').write_text(TACHES, encoding='utf-8')
        self.assertEqual(TURN.taches_bilan(d), ' Plan en taches : 1/2 terminees. 1 sans fichiers ou verification.')
        (d / 'TACHES.md').write_text('# rien\n', encoding='utf-8')
        self.assertEqual(TURN.taches_bilan(d), ' Plan en taches (TACHES.md) sans tache au bon format.')

    def test_bilan_refuse_lien_symbolique(self):
        d = Path(self.tmp.name)
        (d / 'ailleurs.md').write_text(TACHES, encoding='utf-8')
        (d / 'TACHES.md').symlink_to(d / 'ailleurs.md')
        self.assertEqual(TURN.taches_bilan(d), ' Plan en taches (TACHES.md) absent.')


if __name__ == '__main__':
    unittest.main()
