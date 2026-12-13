"""Full stack vivant : SQLite, preuve « interface », bilan complet, relance en double, suivi des tâches."""
import contextlib
import importlib.machinery
import importlib.util
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

OPS = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(OPS / 'lib'))
FIXTURE = Path(__file__).resolve().parent / 'fixtures' / 'fullstack-vivant'


def charger(nom, fichier):
    loader = importlib.machinery.SourceFileLoader(nom, str(OPS / fichier))
    spec = importlib.util.spec_from_loader(nom, loader)
    m = importlib.util.module_from_spec(spec)
    loader.exec_module(m)
    return m


PROVE = charger('prove_vivant', 'lib/prove.py')
DRIVER = charger('driver_vivant', 'lib/proof_driver.py')
TURN = charger('mondev_turn_vivant', 'mondev-turn')
PID = 'p-20261213-013822-ab12'
NODE = shutil.which('node')


def node_sqlite():
    if not NODE:
        return False
    r = subprocess.run([NODE, '-e', "require('node:sqlite')"], capture_output=True)
    return r.returncode == 0


class Projet:
    """Copie du projet témoin, branchée comme /proof/project du banc."""
    def __init__(self, source=FIXTURE):
        self.dir = Path(tempfile.mkdtemp(prefix='vivant-'))
        shutil.copytree(source, self.dir, dirs_exist_ok=True)
        self.ancien = PROVE.P
        PROVE.P = self.dir

    def fermer(self):
        PROVE.P = self.ancien
        shutil.rmtree(self.dir, ignore_errors=True)
        for base in ('/tmp/smoke-run', '/tmp/ui-run'):
            shutil.rmtree(base, ignore_errors=True)


@contextlib.contextmanager
def chemin_node():
    ancien = os.environ.get('PATH', '')
    os.environ['PATH'] = os.path.dirname(NODE) + os.pathsep + ancien
    try:
        yield
    finally:
        os.environ['PATH'] = ancien


class PreuveInterface(unittest.TestCase):
    def setUp(self):
        self.p = Projet()
        self.addCleanup(self.p.fermer)
        self.navigateur = Path(tempfile.mkdtemp(prefix='navigateur-'))
        self.addCleanup(shutil.rmtree, self.navigateur, True)
        self.ancien = PROVE.BROWSER_DIR
        self.addCleanup(setattr, PROVE, 'BROWSER_DIR', self.ancien)
        PROVE.BROWSER_DIR = self.navigateur

    def mesurer(self):
        sortie = io.StringIO()
        PROVE.FAILURES.clear()
        try:
            with contextlib.redirect_stdout(sortie), chemin_node():
                PROVE.measured('interface', PROVE.interface)
        finally:
            PROVE.FAILURES.clear()
        return json.loads(sortie.getvalue())

    def test_enregistree_partout(self):
        self.assertIn('interface', PROVE.checks)
        self.assertEqual(DRIVER.CHECKS['fullstack'][-1], 'interface')
        self.assertNotIn('interface', DRIVER.CHECKS['front'] + DRIVER.CHECKS['code'])
        self.assertIn('interface', DRIVER.LIMIT)
        self.assertIn('interface', TURN.PROOF_NAMES)
        self.assertIn('interface', TURN.RETRYABLE_BY_MODE['fullstack'])
        self.assertNotIn('interface', TURN.RETRYABLE_BY_MODE['code'])

    def test_navigateur_absent_est_une_erreur_jamais_une_reussite(self):
        r = self.mesurer()
        self.assertEqual(r['status'], 'error')
        self.assertEqual(r['reason'], 'navigateur du banc absent (installer /opt/mondev-browser)')

    @unittest.skipUnless(node_sqlite(), 'node:sqlite absent')
    def test_chaine_complete_jusqu_au_navigateur(self):
        # Faux playwright-core dont le navigateur ne démarre pas : le serveur du projet a bien
        # démarré, servi GET /, puis la preuve rend une erreur de navigateur (pas une réussite).
        module = self.navigateur / 'node_modules' / 'playwright-core'
        module.mkdir(parents=True)
        (module / 'package.json').write_text('{"name":"playwright-core","main":"index.js"}', encoding='utf-8')
        (module / 'index.js').write_text(
            "exports.chromium={launch:async()=>{throw new Error('chromium absent du banc')}};\n", encoding='utf-8')
        r = self.mesurer()
        self.assertEqual(r['status'], 'error', r)
        self.assertIn('chromium absent du banc', r['reason'])
        self.assertFalse((self.p.dir / 'serveur' / 'donnees').exists())

    @unittest.skipUnless(node_sqlite(), 'node:sqlite absent')
    def test_serveur_qui_ne_sert_pas_l_interface_echoue(self):
        (self.p.dir / 'index.html').unlink()
        module = self.navigateur / 'node_modules' / 'playwright-core'
        module.mkdir(parents=True)
        (module / 'package.json').write_text('{}', encoding='utf-8')
        r = self.mesurer()
        self.assertEqual(r['status'], 'fail')
        self.assertIn('GET / HTTP 404', r['reason'])


@unittest.skipUnless(node_sqlite(), 'node:sqlite absent')
class FumeeSqlite(unittest.TestCase):
    def setUp(self):
        self.p = Projet()
        self.addCleanup(self.p.fermer)

    def test_base_creee_dans_la_copie_jamais_dans_le_projet(self):
        with chemin_node():
            resultat = PROVE.smoke_generic()
        self.assertIn('entree=src/index.js', resultat)
        self.assertIn('port libere', resultat)
        self.assertFalse((self.p.dir / 'serveur' / 'donnees').exists())
        self.assertTrue((Path('/tmp/smoke-run') / 'donnees-banc' / 'app.db').is_file())

    def test_environnement_du_projet(self):
        work = Path(tempfile.mkdtemp(prefix='env-'))
        self.addCleanup(shutil.rmtree, work, True)
        env = PROVE.app_env(work, 8092)
        self.assertEqual(env['PORT'], '8092')
        self.assertEqual(env['HOST'], '127.0.0.1')
        self.assertEqual(env['DATABASE_PATH'], str(work / 'donnees-banc' / 'app.db'))
        self.assertTrue((work / 'donnees-banc').is_dir())


class ConsignesFullStack(unittest.TestCase):
    def test_contrat_impose_sqlite_serveur_et_interface_vivante(self):
        for attendu in ("node:sqlite", 'DatabaseSync', 'process.env.DATABASE_PATH', 'serveur/donnees/app.db',
                        'CREATE TABLE IF NOT EXISTS', 'seulement si elles sont vides', 'process.env.PORT',
                        'process.env.HOST', '`GET /` renvoie `index.html`', 'sans stockage dans des fichiers JSON',
                        'apres rechargement de la page'):
            self.assertIn(attendu, TURN.CONTRAT)
        self.assertIn(TURN.FULLSTACK_REGLES, TURN.CONTRAT)

    def test_valeurs_standard_full_stack_sans_formulaire_de_demonstration(self):
        with tempfile.TemporaryDirectory() as tmp:
            saved = (TURN.DRY, TURN.PROJ)
            try:
                TURN.DRY, TURN.PROJ = True, tmp
                j = {'projets': []}
                TURN.do_plan(j, 'Interface de réservation de salles avec API et base de données', 'fullstack')
                p = j['projets'][0]
                TURN.add_standard(p)
                TURN.add_fullstack(p)
                TURN.add_fullstack(p)
                plan = (Path(tmp) / p['id'] / 'PLAN.md').read_text(encoding='utf-8')
            finally:
                TURN.DRY, TURN.PROJ = saved
        self.assertNotIn('aucune requete reseau', plan)
        self.assertNotIn('sans dependance externe ni appel reseau', plan)
        self.assertIn('base SQLite', plan)
        self.assertIn('POST, PUT ou PATCH relatif api/', plan)
        self.assertEqual(plan.count('Regles de construction full stack'), 1)

    def test_regles_non_ajoutees_hors_full_stack(self):
        with tempfile.TemporaryDirectory() as tmp:
            saved = (TURN.DRY, TURN.PROJ)
            try:
                TURN.DRY, TURN.PROJ = True, tmp
                j = {'projets': []}
                TURN.do_plan(j, 'Page vitrine du café', 'front')
                p = j['projets'][0]
                TURN.add_fullstack(p)
                plan = (Path(tmp) / p['id'] / 'PLAN.md').read_text(encoding='utf-8')
            finally:
                TURN.DRY, TURN.PROJ = saved
        self.assertNotIn('Regles de construction full stack', plan)


RAPPORT = [
    {'name': 'nonempty', 'status': 'pass', 'reason': '812 octets'},
    {'name': 'html', 'status': 'pass', 'reason': 'ok'},
    {'name': 'refs', 'status': 'fail', 'reason': 'references locales manquantes=2\nligne deux\x07'},
    {'name': 'filler', 'status': 'pass', 'reason': 'ok'},
    {'name': 'secrets', 'status': 'pass', 'reason': '12 fichiers texte; zero alerte'},
    {'name': 'tests', 'status': 'pass', 'reason': "{'tests': 4, 'pass': 4, 'fail': 0}"},
    {'name': 'contract', 'status': 'pass', 'reason': 'declarees=3; presentes=3'},
    {'name': 'api', 'status': 'pass', 'reason': 'fetch identifies=2'},
    {'name': 'smoke', 'status': 'pass', 'reason': 'entree=src/index.js'},
    {'name': 'interface', 'status': 'fail', 'reason': 'les donnees de l API ne sont pas affichees ' + 'x' * 300},
]


class BilanComplet(unittest.TestCase):
    def setUp(self):
        saved = (TURN.read_proof_checks, TURN.contract_ids_for)
        self.addCleanup(lambda: (setattr(TURN, 'read_proof_checks', saved[0]),
                                 setattr(TURN, 'contract_ids_for', saved[1])))
        TURN.read_proof_checks = lambda pid, report: RAPPORT
        TURN.contract_ids_for = lambda pid: set()

    def test_full_stack_montre_tous_les_controles(self):
        bilan = TURN.proof_summary(PID, '/x/report.json', 'fullstack')
        noms = [b['controle'] for b in bilan]
        self.assertEqual(noms, ['nonempty', 'html', 'refs', 'filler', 'secrets', 'tests', 'contract', 'api',
                                'smoke', 'interface'])
        refs = next(b for b in bilan if b['controle'] == 'refs')
        self.assertEqual(refs['motif'], 'references locales manquantes=2 ligne deux')
        interface = next(b for b in bilan if b['controle'] == 'interface')
        self.assertLessEqual(len(interface['motif']), 160)
        self.assertTrue(interface['motif'].endswith('…'))
        self.assertNotIn('motif', next(b for b in bilan if b['controle'] == 'html'))
        self.assertEqual(next(b for b in bilan if b['controle'] == 'tests')['compteurs']['pass'], 4)

    def test_mode_code_inchange(self):
        bilan = TURN.proof_summary(PID, '/x/report.json', 'code')
        self.assertEqual([b['controle'] for b in bilan], ['secrets', 'tests'])
        self.assertEqual(TURN.proof_summary(PID, '/x/report.json'), bilan)

    def test_retour_au_constructeur_avec_motif_et_suivi(self):
        texte = TURN.feedback_text(PID, '/x/report.json', ['refs', 'interface'])
        retour = json.loads(texte)
        self.assertEqual(retour['controles_en_echec'], ['interface', 'refs'])
        motifs = {r['controle']: r['motif'] for r in retour['resultats']}
        self.assertIn('ne sont pas affichees', motifs['interface'])
        self.assertIn('references locales manquantes=2', motifs['refs'])
        self.assertIn('TACHES.md', retour['suivi_des_taches'])
        self.assertIn('PROGRESSION.md', retour['suivi_des_taches'])
        self.assertLessEqual(len(texte.encode('utf-8')), TURN.FEEDBACK_LIMIT)

    def test_motif_nettoye(self):
        self.assertEqual(TURN.proof_motif('a\n\tb\x00c   d'), 'a b c d')
        self.assertEqual(TURN.proof_motif(None), '')
        self.assertEqual(len(TURN.proof_motif('é' * 500)), 160)


class RelanceEnDouble(unittest.TestCase):
    def setUp(self):
        saved = TURN.run_build_rounds
        self.addCleanup(setattr, TURN, 'run_build_rounds', saved)
        self.appels = []
        TURN.run_build_rounds = lambda j, pid, stage=None: self.appels.append((pid, stage))

    def test_solution_deja_construite_ignoree_sans_appel_modele(self):
        p = {'id': PID, 'etat': 'construit', 'phase': 'complet', 'statut': 'completed',
             'message': 'Construction terminee (12 fichier(s)).', 'variante': 'A'}
        j = {'projets': [p]}
        TURN.do_build(j, PID)
        self.assertEqual(self.appels, [])
        self.assertEqual(p['message'], 'Construction terminee (12 fichier(s)).')
        self.assertEqual(p['etat'], 'construit')
        self.assertIn('déjà construite', p['dernier_refus']['motif'])

    def test_relance_apres_echec_toujours_permise(self):
        j = {'projets': [{'id': PID, 'etat': 'construction_echec', 'phase': 'complet', 'variante': 'A'}]}
        TURN.do_build(j, PID)
        self.assertEqual(self.appels, [(PID, None)])

    def test_etapes_front_non_concernees(self):
        j = {'projets': [{'id': PID, 'etat': 'construit', 'phase': 'complet'}]}
        TURN.do_build(j, PID, 2)
        self.assertEqual(self.appels, [(PID, 2)])


class SuiviDesTaches(unittest.TestCase):
    TACHES = ('### Tache 1 : Base\n**Fichiers** : a\n- [x] a\n- [%s] b\n**Verification** : node --test\n'
              '### Tache 2 : API\n**Fichiers** : b\n- [x] a\n- [x] b\n**Verification** : node --test\n')

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.d = Path(self.tmp.name)

    def ecrire(self, nom, texte):
        (self.d / nom).write_text(texte, encoding='utf-8')

    def test_rien_ecrit(self):
        self.assertEqual(TURN.suivi_taches(self.d),
                         ' Suivi des taches non tenu par le constructeur (TACHES.md absent ou sans tache, '
                         'PROGRESSION.md absent) : la reussite repose sur les preuves ci-dessus.')

    def test_cases_non_cochees_et_progression_en_retard(self):
        self.ecrire('TACHES.md', self.TACHES % ' ')
        self.ecrire('PROGRESSION.md', 'Progression : 0/2 taches\n')
        self.assertEqual(TURN.suivi_taches(self.d),
                         ' Suivi des taches non tenu par le constructeur (TACHES.md 1/2, PROGRESSION.md 0/2) : '
                         'la reussite repose sur les preuves ci-dessus.')

    def test_suivi_tenu_rien_a_signaler(self):
        self.ecrire('TACHES.md', self.TACHES % 'x')
        self.ecrire('PROGRESSION.md', 'Progression : 2/2 taches\n')
        self.assertEqual(TURN.suivi_taches(self.d), '')

    def test_progression_absente_seule(self):
        self.ecrire('TACHES.md', self.TACHES % 'x')
        self.assertIn('(TACHES.md 2/2, PROGRESSION.md absent)', TURN.suivi_taches(self.d))

    def test_message_de_reussite_et_consignes(self):
        texte = (OPS / 'mondev-turn').read_text(encoding='utf-8')
        self.assertIn("p['message'] += suivi_taches(d)", texte)
        self.assertIn('Avant de terminer le tour : coche dans TACHES.md', TURN.METHODE)


if __name__ == '__main__':
    unittest.main()
