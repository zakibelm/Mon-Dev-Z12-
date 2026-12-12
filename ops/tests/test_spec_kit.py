"""Tests du format de spécification Spec Kit et de son branchement (orchestrateur, testeur, gel).

Lancer : python3 -m unittest discover -s ops/tests -v
"""
import importlib.machinery
import importlib.util
import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

OPS = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(OPS / 'lib'))
import spec_kit  # noqa: E402


def charger(nom, fichier):
    loader = importlib.machinery.SourceFileLoader(nom, str(OPS / fichier))
    spec = importlib.util.spec_from_loader(nom, loader)
    module = importlib.util.module_from_spec(spec)
    loader.exec_module(module)
    return module


TURN = charger('mondev_turn', 'mondev-turn')
TESTEUR = charger('mondev_testeur', 'mondev-testeur')
GEL = charger('mondev_gel_tests', 'mondev-gel-tests')

SPEC = """# Spécification : Liste de tâches

**Statut** : Brouillon | **Créée le** : 2026-12-12
**Demande d'origine** : « Une liste de tâches avec une API »

## Scénarios utilisateur et tests *(obligatoire)*

### Récit 1 - Ajouter une tâche (Priorité : P1)

L'utilisateur saisit un titre et voit la tâche dans la liste.

**Pourquoi cette priorité** : sans ajout, rien d'autre n'a de sens.
**Test indépendant** : un POST puis un GET montrent la tâche.
**Scénarios d'acceptation** :
1. **Étant donné** une liste vide, **Quand** j'ajoute « Lait », **Alors** la liste contient « Lait »

### Récit 2 - Supprimer une tâche (Priorité : P2)

**Scénarios d'acceptation** :
1. **Étant donné** une tâche « Lait », **Quand** je la supprime, **Alors** la liste est vide

### Cas limites

- Que se passe-t-il quand le titre est vide ?

## Exigences *(obligatoire)*

### Exigences fonctionnelles

- **FR-001** : Le système DOIT refuser un titre vide avec un code 422.
- **FR-002** : Les utilisateurs DOIVENT pouvoir supprimer une tâche [À CLARIFIER : suppression douce ?]

## Critères de réussite *(obligatoire)*

### Résultats mesurables

- **SC-001** : Une tâche ajoutée apparaît dans la liste en moins d'une seconde.

## Hypothèses

- Un seul utilisateur.
"""

PLAN = "# Plan\n\n## Demande\n\nUne liste de tâches avec une API\n\n## Exigences\n\n- **R-01** : API REST.\n"
PID = 'p-20261212-120000-abcd'


class FormatSpec(unittest.TestCase):
    def test_spec_conforme(self):
        self.assertEqual(spec_kit.verifier(SPEC), [])

    def test_identifiants_dans_l_ordre(self):
        self.assertEqual(list(spec_kit.identifiants(SPEC).items()),
                         [('FR-001', 'exigence'), ('FR-002', 'exigence'), ('SC-001', 'exigence')])

    def test_section_obligatoire_absente(self):
        texte = SPEC.replace('## Critères de réussite', '## Autre chose')
        erreurs = spec_kit.verifier(texte)
        self.assertTrue(any('Criteres de reussite' in e for e in erreurs), erreurs)
        self.assertTrue(any('SC-001' in e for e in erreurs), erreurs)

    def test_scenario_etant_donne_quand_alors_exige(self):
        texte = SPEC.replace('**Alors**', 'puis')
        self.assertTrue(any('Étant donné' in e for e in spec_kit.verifier(texte)))

    def test_priorite_exigee(self):
        texte = SPEC.replace('(Priorité : P1)', '').replace('(Priorité : P2)', '')
        self.assertTrue(any('priorité' in e for e in spec_kit.verifier(texte)))

    def test_identifiant_en_double(self):
        texte = SPEC.replace('**FR-002**', '**FR-001**')
        self.assertTrue(any('double' in e for e in spec_kit.verifier(texte)))

    def test_identifiant_hors_section(self):
        texte = SPEC.replace('- Un seul utilisateur.', '- **FR-009** : hors section.')
        self.assertTrue(any('hors de leur section' in e for e in spec_kit.verifier(texte)))

    def test_trop_de_points_a_clarifier(self):
        texte = SPEC + '\n'.join('- [À CLARIFIER : q%d]' % i for i in range(3)) + '\n'
        self.assertTrue(any('CLARIFIER' in e for e in spec_kit.verifier(texte)))

    def test_bloc_de_code_ignore(self):
        texte = SPEC.replace('## Hypothèses', '```\n- **FR-099** : exemple\n```\n\n## Hypothèses')
        self.assertNotIn('FR-099', spec_kit.identifiants(texte))
        self.assertEqual(spec_kit.verifier(texte), [])

    def test_gabarit_recopie_sans_le_remplir_refuse(self):
        erreurs = spec_kit.verifier(spec_kit.GABARIT)
        self.assertEqual(len(erreurs), 1, erreurs)
        self.assertTrue(erreurs[0].startswith('Gabarit non rempli'), erreurs)

    def test_lire_refuse_lien_symbolique(self):
        with tempfile.TemporaryDirectory() as d:
            cible = Path(d) / 'vraie.md'
            cible.write_text(SPEC, encoding='utf-8')
            os.symlink(cible, Path(d) / 'SPEC.md')
            with self.assertRaises(OSError):
                spec_kit.lire(d)

    def test_lire_absent(self):
        with tempfile.TemporaryDirectory() as d:
            self.assertIsNone(spec_kit.lire(d))

    def test_ligne_de_commande(self):
        with tempfile.TemporaryDirectory() as d:
            bon = Path(d) / 'SPEC.md'
            bon.write_text(SPEC, encoding='utf-8')
            mauvais = Path(d) / 'MAUVAIS.md'
            mauvais.write_text('# rien\n', encoding='utf-8')
            cli = [sys.executable, str(OPS / 'lib' / 'spec_kit.py'), 'check']
            self.assertEqual(subprocess.run(cli + [str(bon)], capture_output=True).returncode, 0)
            self.assertEqual(subprocess.run(cli + [str(mauvais)], capture_output=True).returncode, 1)


class Orchestrateur(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.saved = {k: getattr(TURN, k) for k in ('PROJ', 'frozen_file_for', 'frozen_manifest')}
        self.addCleanup(lambda: [setattr(TURN, k, v) for k, v in self.saved.items()])
        TURN.PROJ = self.tmp.name
        self.projet = Path(self.tmp.name) / PID
        self.projet.mkdir()
        TURN.frozen_file_for = lambda pid, folder=None: None

    def test_etape_contrat_demande_la_spec(self):
        self.assertIn('SPEC.md', TURN.CONTRAT)
        self.assertIn('Etant donne / Quand / Alors', TURN.CONTRAT)
        self.assertTrue(TURN.PROOF0.startswith('python3 /usr/local/lib/mondev/spec_kit.py check SPEC.md && '))
        self.assertIn('SPEC.md', TURN.FRONT1)
        self.assertIn('SPEC.md', TURN.FRONT2)

    def test_gabarit_du_contrat_sans_effet_sur_le_plan(self):
        # Le contrat est ajouté à PLAN.md : ses identifiants d'exemple ne doivent pas
        # devenir des exigences à tracer, ni casser le remplacement de la section.
        plan = PLAN + '\n' + TURN.CONTRAT
        self.assertEqual(GEL.plan_trace_ids(plan, ()), {'R-01': 'exigence'})
        self.assertNotIn('\n## Exigences *(obligatoire)*', TURN.CONTRAT)

    def test_porte_full_stack_sans_spec(self):
        p = {'mode_eff': 'fullstack'}
        self.assertEqual(TURN.spec_gate(p, PID), TURN.SPEC_MISSING_MESSAGE)

    def test_porte_full_stack_spec_non_conforme(self):
        (self.projet / 'SPEC.md').write_text('# vide\n', encoding='utf-8')
        message = TURN.spec_gate({'mode_eff': 'fullstack'}, PID)
        self.assertTrue(message.startswith('Full stack : SPEC.md non conforme'), message)

    def test_porte_full_stack_spec_conforme(self):
        (self.projet / 'SPEC.md').write_text(SPEC, encoding='utf-8')
        self.assertIsNone(TURN.spec_gate({'mode_eff': 'fullstack'}, PID))

    def test_porte_ignoree_hors_full_stack(self):
        for mode in ('code', 'front'):
            self.assertIsNone(TURN.spec_gate({'mode_eff': mode}, PID))

    def test_porte_ignoree_si_tests_deja_figes(self):
        TURN.frozen_file_for = lambda pid, folder=None: '/juge'
        self.assertIsNone(TURN.spec_gate({'mode_eff': 'fullstack'}, PID))

    def test_spec_modifiee_apres_le_gel(self):
        (self.projet / 'SPEC.md').write_text(SPEC, encoding='utf-8')
        gele = spec_kit.empreinte(SPEC.encode('utf-8'))
        TURN.frozen_file_for = lambda pid, folder=None: '/juge'
        TURN.frozen_manifest = lambda pid, folder=None: {'pid': pid, 'sha256_spec': gele}
        self.assertFalse(TURN.stale_frozen_spec(PID))
        (self.projet / 'SPEC.md').write_text(SPEC.replace('422', '400'), encoding='utf-8')
        self.assertTrue(TURN.stale_frozen_spec(PID))
        (self.projet / 'SPEC.md').unlink()
        self.assertTrue(TURN.stale_frozen_spec(PID))

    def test_gel_ancien_sans_spec(self):
        TURN.frozen_file_for = lambda pid, folder=None: '/juge'
        TURN.frozen_manifest = lambda pid, folder=None: {'pid': pid, 'sha256_plan': '0' * 64}
        self.assertFalse(TURN.stale_frozen_spec(PID))


class Projets:
    """État, projets et réglages factices pour le testeur et le gel."""

    def __init__(self, mode, spec=SPEC):
        self.tmp = tempfile.TemporaryDirectory()
        base = Path(self.tmp.name)
        self.projets = base / 'projets'
        (self.projets / PID).mkdir(parents=True)
        (self.projets / PID / 'PLAN.md').write_text(PLAN, encoding='utf-8')
        if spec is not None:
            (self.projets / PID / 'SPEC.md').write_text(spec, encoding='utf-8')
        self.etat = base / 'turns.json'
        self.etat.write_text(json.dumps({'projets': [{
            'id': PID, 'mode_eff': mode, 'verdict': 'APPROVED', 'approval': '/x/result.json',
            'etat': 'revue_terminee'}]}), encoding='utf-8')
        self.reglages = base / 'settings.json'
        self.reglages.write_text(json.dumps({'testeur': 'claude'}), encoding='utf-8')
        self.gel = base / 'gel'
        self.gel.mkdir()

    def surcharges(self):
        return {'MONDEV_SETTINGS': str(self.reglages), 'MONDEV_TURNS': str(self.etat),
                'MONDEV_PROJECTS': str(self.projets)}

    def fermer(self):
        self.tmp.cleanup()


class Testeur(unittest.TestCase):
    def setUp(self):
        self.addCleanup(setattr, TESTEUR, 'TEMPLATE', TESTEUR.TEMPLATE)
        TESTEUR.TEMPLATE = OPS / 'lib' / 'testeur-gabarit.txt'

    def projet(self, mode, spec=SPEC):
        p = Projets(mode, spec)
        self.addCleanup(p.fermer)
        return p

    def test_full_stack_recoit_plan_puis_spec(self):
        p = self.projet('fullstack')
        prompt = TESTEUR.prompt_for(PID, p.gel, p.surcharges()).decode('utf-8')
        self.assertIn('--- CONTRAT (PLAN.md) ---\n' + PLAN, prompt)
        self.assertTrue(prompt.endswith(TESTEUR.SPEC_SEPARATEUR.decode('utf-8') + SPEC))
        self.assertIn('FR-xxx', prompt)

    def test_full_stack_sans_spec_refuse(self):
        p = self.projet('fullstack', spec=None)
        with self.assertRaises(TESTEUR.Refus):
            TESTEUR.prompt_for(PID, p.gel, p.surcharges())

    def test_full_stack_spec_non_conforme_refuse(self):
        p = self.projet('fullstack', spec='# rien\n')
        with self.assertRaises(TESTEUR.Refus):
            TESTEUR.prompt_for(PID, p.gel, p.surcharges())

    def test_mode_code_ignore_la_spec(self):
        p = self.projet('code')
        prompt = TESTEUR.prompt_for(PID, p.gel, p.surcharges()).decode('utf-8')
        self.assertNotIn('--- SPÉCIFICATION', prompt)
        self.assertNotIn('Récit 1', prompt)


class Gel(unittest.TestCase):
    def projet(self, mode, spec=SPEC):
        p = Projets(mode, spec)
        self.addCleanup(p.fermer)
        return p

    def test_full_stack_trace_les_identifiants_de_la_spec(self):
        p = self.projet('fullstack')
        _plan, _etat, _verdict, attendus, spec = GEL.plan_hash(PID, False, p.etat, p.projets)
        self.assertEqual(attendus, {'R-01': 'exigence', 'FR-001': 'exigence',
                                    'FR-002': 'exigence', 'SC-001': 'exigence'})
        self.assertEqual(spec, spec_kit.empreinte(SPEC.encode('utf-8')))

    def test_tracabilite_sans_exigence_de_la_spec_refusee(self):
        p = self.projet('fullstack')
        attendus = GEL.plan_hash(PID, False, p.etat, p.projets)[3]
        lignes = [{'id': i, 'type': 'exigence', 'tests': ['t ' + i], 'statut': 'couverte', 'raison': ''}
                  for i in ('R-01', 'FR-001', 'FR-002')]
        lignes.append({'id': 'DEMANDE-01', 'type': 'demande', 'tests': ['t R-01'],
                       'statut': 'couverte', 'raison': ''})
        titres = ['t ' + i for i in ('R-01', 'FR-001', 'FR-002')]
        with self.assertRaises(GEL.Refus):
            GEL.validate_trace([json.dumps({'tracabilite': lignes})], titres, attendus)
        lignes.append({'id': 'SC-001', 'type': 'exigence', 'tests': [], 'statut': 'non_couverte',
                       'raison': 'Durée non mesurable par le juge.'})
        GEL.validate_trace([json.dumps({'tracabilite': lignes})], titres, attendus)

    def test_full_stack_sans_spec_refuse(self):
        p = self.projet('fullstack', spec=None)
        with self.assertRaises(GEL.Refus):
            GEL.plan_hash(PID, False, p.etat, p.projets)

    def test_mode_code_sans_empreinte_de_spec(self):
        p = self.projet('code')
        _plan, _etat, _verdict, attendus, spec = GEL.plan_hash(PID, False, p.etat, p.projets)
        self.assertEqual(attendus, {'R-01': 'exigence'})
        self.assertIsNone(spec)


class Deploiement(unittest.TestCase):
    def test_deploy_installe_les_fichiers_de_ops_lib(self):
        r = subprocess.run(['sh', str(OPS / 'deploy.sh'), str(OPS.parent), '--check'],
                           capture_output=True, text=True, env={**os.environ, 'DESTDIR': tempfile.mkdtemp()})
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn('/usr/local/lib/mondev/spec_kit.py', r.stdout)
        self.assertNotIn('__pycache__', r.stdout)


if __name__ == '__main__':
    unittest.main()
