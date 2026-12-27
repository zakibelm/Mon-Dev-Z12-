"""Conseils de l'auditeur sur le plan : remplacés à chaque revue (constat du 22 déc. 2026 : dès la 2e correction,
les nouveaux conseils n'arrivaient plus au constructeur, la section existant déjà)."""
import importlib.machinery
import importlib.util
import os
import sys
import tempfile
import json
import unittest
from pathlib import Path

OPS = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(OPS / 'lib'))
loader = importlib.machinery.SourceFileLoader('mondev_turn_ca', str(OPS / 'mondev-turn'))
TURN = importlib.util.module_from_spec(importlib.util.spec_from_loader('mondev_turn_ca', loader))
loader.exec_module(TURN)
PID = 'p-20261222-014438-50bd'


class ConseilsAuditeur(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp()
        os.makedirs(os.path.join(self.d, PID))
        self.plan = Path(self.d, PID, 'PLAN.md')
        self.plan.write_text('# Plan\n\n## Taches\n- T1\n\n## Tests\n- T1 teste\n', encoding='utf-8')
        saved = TURN.PROJ
        self.addCleanup(setattr, TURN, 'PROJ', saved)
        TURN.PROJ = self.d
        self.advisory = TURN.advisory
        self.addCleanup(setattr, TURN, 'advisory', self.advisory)
        TURN.advisory = lambda p: True
        # chown vers orch-exec : sans objet hors du VPS.
        run = TURN.subprocess.run
        self.addCleanup(setattr, TURN.subprocess, 'run', run)
        TURN.subprocess.run = lambda cmd, *a, **k: None if cmd[0] == 'chown' else run(cmd, *a, **k)

    def test_nouvelle_revue_remplace_les_anciens_conseils(self):
        TURN.add_advice({'id': PID, 'remarques': [{'id': 'R1', 'correctif': 'ancien conseil'}]})
        TURN.add_advice({'id': PID, 'remarques': [{'id': 'R2', 'correctif': 'envoyer la saisie d origine au serveur'}]})
        texte = self.plan.read_text(encoding='utf-8')
        self.assertIn('[R2] envoyer la saisie d origine au serveur', texte)
        self.assertNotIn('ancien conseil', texte)
        self.assertEqual(texte.count('## Recommandations du relecteur'), 1)
        self.assertIn('## Tests\n- T1 teste', texte, 'les autres sections restent')

    def test_section_suivante_gardee(self):
        TURN.add_advice({'id': PID, 'remarques': [{'id': 'R1', 'correctif': 'a'}]})
        with open(self.plan, 'a', encoding='utf-8') as f:
            f.write('\n## Regles full stack (completees automatiquement)\nregle\n')
        TURN.add_advice({'id': PID, 'remarques': [{'id': 'R2', 'correctif': 'b'}]})
        texte = self.plan.read_text(encoding='utf-8')
        self.assertIn('## Regles full stack (completees automatiquement)\nregle', texte)
        self.assertIn('[R2] b', texte)
        self.assertNotIn('[R1] a', texte)


if __name__ == '__main__':
    unittest.main()


class BanniereUnique(unittest.TestCase):
    def test_pas_de_second_bandeau_demo_dans_l_application(self):
        # Constat du 22 déc. 2026 : bannière DÉMO de Mon Dev + bandeau de l'application, l'un sous l'autre.
        self.assertIn('Pas de bandeau de demonstration general', TURN.FULLSTACK_REGLES)
        self.assertIn('seulement sur l\'ecran de connexion', TURN.FULLSTACK_REGLES)
        self.assertNotIn('une seule ligne courte, en gras et centree', TURN.FULLSTACK_REGLES)


class NomsDesEchecs(unittest.TestCase):
    """22 déc. 2026 : 1 échec sur 135, sans nom, trois tours sans changement. Titre de plus de 120 caractères,
    puis titre masqué au constructeur faute d'identifiant du plan."""

    def setUp(self):
        sys.path.insert(0, str(OPS / 'lib'))
        import prove
        self.prove = prove

    def test_titre_long_garde_et_borne(self):
        long = 'FR-031 : ' + 'le planning par défaut répartit les coiffeuses de façon équilibrée sur les jours ' * 3
        noms = self.prove.echecs_tap('not ok 7 - ' + long + '\n')
        self.assertEqual(len(noms), 1)
        self.assertTrue(noms[0].startswith('FR-031 : le planning'))
        self.assertLessEqual(len(noms[0]), 200)

    def test_constructeur_recoit_le_titre_sans_identifiant(self):
        saved = (TURN.read_proof_checks, TURN.contract_ids_for)
        self.addCleanup(lambda: (setattr(TURN, 'read_proof_checks', saved[0]), setattr(TURN, 'contract_ids_for', saved[1])))
        echecs = ['SC-002 : vingt paires simultanées', 'fichier planning.test.cjs : erreur hors des tests (chargement ou erreur asynchrone)',
                  'agenda\x07 du   jour affiche qui travaille']
        TURN.read_proof_checks = lambda pid, report: [{'name': 'tests', 'status': 'fail',
            'reason': "code=1; compteurs={'tests': 135, 'pass': 132, 'fail': 3}; echecs=" + json.dumps(echecs, ensure_ascii=False)}]
        TURN.contract_ids_for = lambda pid: {'SC-002'}
        payload = json.loads(TURN.feedback_text(PID, '/x/report.json', ['tests']))
        titres = [r['titre'] for r in payload['resultats'][0]['tests_en_echec']]
        self.assertEqual(titres, ['SC-002', 'fichier planning.test.cjs : erreur hors des tests (chargement ou erreur asynchrone)',
                                  'agenda du jour affiche qui travaille'])

    def test_constructeur_recoit_le_message_exact(self):
        saved = (TURN.read_proof_checks, TURN.contract_ids_for)
        self.addCleanup(lambda: (setattr(TURN, 'read_proof_checks', saved[0]), setattr(TURN, 'contract_ids_for', saved[1])))
        msg = [{'titre': 'chaque section tient en entier', 'message': 'Paramètres > Coiffeurs : 96 px pour une ligne de 132 px (tablette)'}]
        TURN.read_proof_checks = lambda pid, report: [{'name': 'tests', 'status': 'fail',
            'reason': "code=1; compteurs={'tests': 157, 'pass': 156, 'fail': 1}; echecs=[\"chaque section tient en entier\"]; messages="
                      + json.dumps(msg, ensure_ascii=False)}]
        TURN.contract_ids_for = lambda pid: set()
        row = json.loads(TURN.feedback_text(PID, '/x/report.json', ['tests']))['resultats'][0]['tests_en_echec'][0]
        self.assertEqual(row['titre'], 'chaque section tient en entier')
        self.assertIn('96 px pour une ligne de 132 px', row['message'])


class ImagesJointes(unittest.TestCase):
    """Bouton « + » de l'Atelier (23 déc. 2026) : l'image déposée par l'API est copiée dans assets/remarques/
    du projet et citée dans la remarque du plan ; un fichier non image ou un nom forgé est ignoré."""

    def setUp(self):
        self.d = tempfile.mkdtemp()
        self.pieces = tempfile.mkdtemp()
        os.makedirs(os.path.join(self.d, PID))
        Path(self.d, PID, 'PLAN.md').write_text('# Plan\n', encoding='utf-8')
        for nom in ('PROJ', 'PIECES', 'DRY'):
            self.addCleanup(setattr, TURN, nom, getattr(TURN, nom))
        TURN.PROJ, TURN.PIECES, TURN.DRY = self.d, self.pieces, True
        os.makedirs(os.path.join(self.pieces, PID))
        self.png = b'\x89PNG\r\n\x1a\n' + b'\x01' * 40
        Path(self.pieces, PID, 'aaaaaaaaaaaaaaaa.png').write_bytes(self.png)
        Path(self.pieces, PID, 'bbbbbbbbbbbbbbbb.png').write_bytes(b'<svg><script>alert(1)</script></svg>' + b' ' * 20)

    def test_image_copiee_et_citee(self):
        j = {'projets': [{'id': PID, 'etat': 'construit', 'phase': 'complet'}]}
        TURN.do_note(j, PID, 'Utilise ce logo dans l en-tete', ['aaaaaaaaaaaaaaaa.png', 'bbbbbbbbbbbbbbbb.png', '../x.png'])
        self.assertEqual(Path(self.d, PID, 'assets', 'remarques', 'aaaaaaaaaaaaaaaa.png').read_bytes(), self.png)
        self.assertFalse(Path(self.d, PID, 'assets', 'remarques', 'bbbbbbbbbbbbbbbb.png').exists(), 'faux PNG ignoré')
        plan = Path(self.d, PID, 'PLAN.md').read_text(encoding='utf-8')
        self.assertIn('Utilise ce logo dans l en-tete', plan)
        self.assertIn('`assets/remarques/aaaaaaaaaaaaaaaa.png`', plan)
        self.assertNotIn('bbbbbbbbbbbbbbbb', plan)

    def test_sans_image_inchange(self):
        j = {'projets': [{'id': PID, 'etat': 'construit', 'phase': 'complet'}]}
        TURN.do_note(j, PID, 'Remarque simple')
        plan = Path(self.d, PID, 'PLAN.md').read_text(encoding='utf-8')
        self.assertIn('## Remarque de Zaki\n\nRemarque simple\n', plan)
        self.assertFalse(Path(self.d, PID, 'assets').exists())


class FeuVertAuClic(unittest.TestCase):
    """Feu vert au clic (23 déc. 2026) : posé pour le seul passage demandé par un clic, retiré à la fin, même en cas
    d'erreur ; jamais posé si l'interrupteur d'urgence est présent ; un feu vert déjà ouvert n'est pas retiré."""

    def setUp(self):
        self.d = tempfile.mkdtemp()
        self.flag, self.bloque = os.path.join(self.d, 'turns-enabled'), os.path.join(self.d, 'turns-blocked')
        self.req = os.path.join(self.d, 'turn-request.json')
        for nom in ('FLAG', 'BLOQUE', 'REQ', 'load', 'save', 'do_review', 'recover_frozen_renewals',
                    'clear_abandoned_activities', 'record_blocked_renewals', 'recover_resolutions', 'mission_active'):
            self.addCleanup(setattr, TURN, nom, getattr(TURN, nom))
        TURN.FLAG, TURN.BLOQUE, TURN.REQ = self.flag, self.bloque, self.req
        TURN.load = lambda: {'projets': [{'id': PID, 'etat': 'plan_pret'}]}
        TURN.save = lambda j, **k: None
        TURN.recover_frozen_renewals = lambda j: set()
        TURN.clear_abandoned_activities = lambda j: False
        TURN.record_blocked_renewals = lambda j, b: False
        TURN.recover_resolutions = lambda j: False
        TURN.mission_active = lambda j: None
        self.vu = []

    def lancer(self, action='review'):
        Path(self.req).write_text(json.dumps({'action': action, 'id': PID}), encoding='utf-8')
        TURN.main()

    def test_pose_pendant_le_passage_puis_retire(self):
        TURN.do_review = lambda j, pid: self.vu.append(os.path.exists(self.flag))
        self.lancer()
        self.assertEqual(self.vu, [True], 'feu vert présent pendant le passage')
        self.assertFalse(os.path.exists(self.flag), 'retiré à la fin')

    def test_retire_meme_si_le_passage_echoue(self):
        def boum(j, pid):
            raise RuntimeError('panne')
        TURN.do_review = boum
        with self.assertRaises(RuntimeError):
            self.lancer()
        self.assertFalse(os.path.exists(self.flag))

    def test_interrupteur_d_urgence(self):
        Path(self.bloque).write_text('', encoding='utf-8')
        TURN.do_review = lambda j, pid: self.vu.append(os.path.exists(self.flag))
        self.lancer()
        self.assertEqual(self.vu, [False])

    def test_feu_deja_ouvert_garde(self):
        Path(self.flag).write_text('pose a la main\n', encoding='utf-8')
        TURN.do_review = lambda j, pid: None
        self.lancer()
        self.assertTrue(os.path.exists(self.flag))

    def test_remarque_sans_feu(self):
        Path(self.req).write_text(json.dumps({'action': 'note', 'id': PID, 'text': 'x'}), encoding='utf-8')
        TURN.main()
        self.assertFalse(os.path.exists(self.flag))


class SuiteRemarques(unittest.TestCase):
    """« Appliquer mes remarques » (23 déc. 2026) : revue, corrections du plan si besoin, puis construction,
    enchaînées sans nouveau clic ; arrêt sur BLOCKED, corrections épuisées, échec ou fin de construction."""

    def setUp(self):
        self.d = tempfile.mkdtemp()
        self.req = os.path.join(self.d, 'turn-request.json')
        self.addCleanup(setattr, TURN, 'REQ', TURN.REQ)
        TURN.REQ = self.req

    def suite(self, **p):
        base = {'id': PID, 'variante': 'A', 'suite_remarques': {'etapes': 0}, 'tours_correction': 0}
        base.update(p)
        return {'projets': [base]}

    def demande(self):
        if not os.path.exists(self.req):
            return None
        d = json.loads(Path(self.req).read_text(encoding='utf-8'))
        os.unlink(self.req)
        return d['action']

    def test_revue_approuvee_puis_construction(self):
        j = self.suite(etat='revue_terminee', verdict='APPROVE')
        TURN.enchainer(j)
        self.assertEqual(self.demande(), 'build')
        j['projets'][0].update(etat='construit', verdict='APPROVE')
        TURN.enchainer(j)
        self.assertIsNone(self.demande())
        self.assertNotIn('suite_remarques', j['projets'][0], 'suite terminée après la construction')

    def test_revise_corrige_puis_revoit_puis_construit(self):
        j = self.suite(etat='revue_terminee', verdict='REVISE', remarques=[{'id': 'R1', 'gravite': 'medium'}])
        TURN.enchainer(j); self.assertEqual(self.demande(), 'resolve')
        j['projets'][0].update(etat='plan_pret', verdict=None, remarques=[], tours_correction=1)
        TURN.enchainer(j); self.assertEqual(self.demande(), 'review')
        j['projets'][0].update(etat='revue_terminee', verdict='APPROVE')
        TURN.enchainer(j); self.assertEqual(self.demande(), 'build')

    def test_arrets(self):
        for p, motif in ((dict(etat='revue_terminee', verdict='BLOCKED'), 'BLOCKED'),
                         (dict(etat='revue_terminee', verdict='REVISE', remarques=[{'id': 'R1', 'gravite': 'high'}], tours_correction=4), 'remarque grave'),
                         (dict(etat='construction_echec'), '')):
            j = self.suite(**p)
            TURN.enchainer(j)
            self.assertIsNone(self.demande(), motif)
            self.assertNotIn('suite_remarques', j['projets'][0])
            self.assertIn(motif, j['projets'][0].get('message', ''))

    def test_remarque_grave_a_droit_a_quatre_corrections(self):
        for n in (2, 3):
            j = self.suite(etat='revue_terminee', verdict='REVISE', remarques=[{'id': 'R1', 'gravite': 'high'}], tours_correction=n)
            TURN.enchainer(j)
            self.assertEqual(self.demande(), 'resolve')

    def test_apres_deux_corrections_reserves_moyennes_construites(self):
        j = self.suite(etat='revue_terminee', verdict='REVISE', tours_correction=2,
                       remarques=[{'id': 'R1', 'gravite': 'medium'}, {'id': 'R2', 'gravite': 'low'}])
        TURN.enchainer(j)
        self.assertEqual(self.demande(), 'accept_build', 'règle des 95 % : réserves moyennes acceptées')

    def test_attend_pendant_un_passage_et_sans_suite_ne_fait_rien(self):
        j = self.suite(etat='revue_en_cours')
        TURN.enchainer(j)
        self.assertIsNone(self.demande()); self.assertIn('suite_remarques', j['projets'][0])
        j = {'projets': [{'id': PID, 'etat': 'revue_terminee', 'verdict': 'APPROVE', 'variante': 'A'}]}
        TURN.enchainer(j)
        self.assertIsNone(self.demande(), 'sans « Appliquer mes remarques », rien ne s’enchaîne')

    def test_testeur_en_echec_une_reprise_puis_arret(self):
        j = self.suite(etat='revue_terminee', verdict='APPROVED', approval='x')
        TURN.enchainer(j); self.assertEqual(self.demande(), 'build')
        j['projets'][0].update(tentatives_testeur=1, message='Réponse du testeur indépendant inutilisable.')
        TURN.enchainer(j); self.assertEqual(self.demande(), 'build', 'une reprise automatique')
        j['projets'][0].update(tentatives_testeur=2)
        TURN.enchainer(j); self.assertEqual(self.demande(), 'build')
        j['projets'][0].update(message='Testeur indépendant en échec répété : décision requise.')
        TURN.enchainer(j); self.assertIsNone(self.demande(), 'puis arrêt')
        self.assertIn('échec répété', j['projets'][0]['message'])

    def test_pas_de_boucle(self):
        j = self.suite(etat='plan_pret')
        TURN.enchainer(j); self.assertEqual(self.demande(), 'review')
        TURN.enchainer(j)
        self.assertIsNone(self.demande(), 'même étape sans changement : arrêt')
        j = self.suite(etat='plan_pret', suite_remarques={'etapes': 1, 'derniere': ['review', 'plan_pret', None, 0, None]}, message='Gel des tests refusé : exemple.')
        TURN.enchainer(j)
        self.assertIn('Gel des tests refusé : exemple.', j['projets'][0]['message'], 'la raison de l’étape reste affichée')
        self.assertNotIn('suite_remarques', j['projets'][0])


class ErgonomieConstructeur(unittest.TestCase):
    """Métier d'ergonomie (skill ergonomie-interface, 23 déc. 2026) : toujours dans le niveau front-end attendu."""

    def test_regles_presentes(self):
        n = TURN.NIVEAU_FRONT
        for mot in ('chaque section de la page tient entiere', 'aucun texte coupe', 'menu lateral (sidebar) en verre depoli',
                    'amene en douceur a la section choisie', 'indique la section courante', 'tiroir sur telephone',
                    'couleur primaire', 'au moins 4,5:1', 'GSAP', 'Glassmorphisme'):
            self.assertIn(mot, n)
        self.assertTrue((OPS.parent / '.claude' / 'skills' / 'ergonomie-interface' / 'SKILL.md').is_file())


class RefConstructionReussie(unittest.TestCase):
    """Le prototype ne sert que la dernière construction réussie (23 déc. 2026 : point de reprise en échec servi)."""

    def test_migration_prend_le_dernier_commit_de_construction(self):
        import subprocess as sp
        d = tempfile.mkdtemp(); pid = PID
        rep = os.path.join(d, pid); os.makedirs(rep)
        g = lambda *a: sp.run(['git', '-C', rep, *a], capture_output=True, text=True, check=True).stdout.strip()
        g('init', '-q'); g('config', 'user.email', 't@t'); g('config', 'user.name', 't')
        for sujet in ('Plan', 'Construction par Claude', 'Point de reprise : construction en echec', 'Remarque de Zaki'):
            Path(rep, 'f.txt').write_text(sujet); g('add', '-A'); g('commit', '-q', '-m', sujet)
        attendu = g('log', '--format=%H', '--grep=^Construction par', '-n', '1')
        saved = (TURN.PROJ, TURN.DRY)
        self.addCleanup(lambda: (setattr(TURN, 'PROJ', saved[0]), setattr(TURN, 'DRY', saved[1])))
        TURN.PROJ, TURN.DRY = d, True
        TURN.assurer_ref_construction(pid)
        self.assertEqual(g('rev-parse', TURN.REF_CONSTRUITE), attendu)
        Path(rep, 'f.txt').write_text('v2'); g('add', '-A'); g('commit', '-q', '-m', 'Construction par Codex')
        TURN.marquer_construction(rep)
        self.assertEqual(g('rev-parse', TURN.REF_CONSTRUITE), g('rev-parse', 'HEAD'))
