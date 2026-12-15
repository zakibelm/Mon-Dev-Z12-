"""Banc de preuves Full stack générique : contrat, fumée, ressources externes et testeur indépendant."""
import importlib.machinery
import importlib.util
import json
import os
import shutil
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


PROVE = charger('prove_banc', 'lib/prove.py')
TURN = charger('mondev_turn_banc', 'mondev-turn')

CONTRAT_SALLES = """# Contrat

## Endpoints

### 1. `GET /sante`
Sans authentification.

### 2. `POST /api/v1/reservations`
Corps JSON.

### 3. `GET /api/v1/reservations?salle={A|B|C}`
Liste filtree.

### 4. `DELETE /api/v1/reservations/:id`
Suppression.

### Routes non prévues
404.

## Modeles de donnees
"""

APP_SALLES = """'use strict';
const http = require('node:http');
function creer() {
  return http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'GET' && url.pathname === '/sante') { res.end('{}'); return; }
    if (url.pathname === '/api/v1/reservations' && req.method === 'POST') { res.end(); return; }
    if (url.pathname === '/api/v1/reservations' && req.method === 'GET') { res.end(); return; }
    const m = /^\\/api\\/v1\\/reservations\\/([^/]+)$/.exec(url.pathname);
    if (m && req.method === 'DELETE') { res.end(); return; }
    res.statusCode = 404; res.end();
  });
}
module.exports = { creer };
"""

INDEX_SALLES = """'use strict';
const { creer } = require('./app');
const serveur = creer().listen(Number(process.env.PORT) || 3000, '127.0.0.1');
process.on('SIGTERM', () => serveur.close(() => process.exit(0)));
"""

CONTRAT_RECEPTION = """## Endpoints

#### `GET /api/v1/moi`
Profil.

#### `POST /api/v1/auth/connexion`
Connexion.

## Modeles
"""

APP_RECEPTION = """const PREFIXE = '/api/v1';
route('GET', '/moi', moi);
route('POST', '/auth/connexion', connexion);
"""


class Projet:
    def __init__(self):
        self.dir = Path(tempfile.mkdtemp(prefix='banc-'))
        self.ancien = PROVE.P
        PROVE.P = self.dir

    def ecrire(self, chemin, texte):
        path = self.dir / chemin
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(texte, encoding='utf-8')

    def fermer(self):
        PROVE.P = self.ancien
        shutil.rmtree(self.dir, ignore_errors=True)


class ContratGenerique(unittest.TestCase):
    def setUp(self):
        self.p = Projet()
        self.addCleanup(self.p.fermer)

    def test_projet_salles_titres_numerotes_et_parametres(self):
        self.p.ecrire('CONTRAT.md', CONTRAT_SALLES)
        self.p.ecrire('serveur/app.js', APP_SALLES)
        self.p.ecrire('serveur/index.js', INDEX_SALLES)
        self.assertEqual(PROVE.declared_endpoints(), {
            ('GET', '/sante'), ('POST', '/api/v1/reservations'),
            ('GET', '/api/v1/reservations'), ('DELETE', '/api/v1/reservations/:id')})
        self.assertIn('declarees=4', PROVE.contract_routes())

    def test_gabarit_reception_toujours_accepte(self):
        self.p.ecrire('CONTRAT.md', CONTRAT_RECEPTION)
        self.p.ecrire('serveur/src/app.js', APP_RECEPTION)
        self.assertIn('declarees=2', PROVE.contract_routes())

    def test_route_absente_est_un_echec_explique(self):
        self.p.ecrire('CONTRAT.md', CONTRAT_SALLES)
        self.p.ecrire('serveur/app.js', APP_SALLES.replace("req.method === 'DELETE'", 'false'))
        with self.assertRaises(PROVE.ProofError) as ctx:
            PROVE.contract_routes()
        self.assertIn('DELETE /api/v1/reservations/:id', str(ctx.exception))

    def test_les_tests_ne_comptent_pas_comme_implementation(self):
        self.p.ecrire('CONTRAT.md', CONTRAT_SALLES)
        self.p.ecrire('serveur/app.js', "module.exports = {};\n")
        self.p.ecrire('serveur/test/http.test.js', APP_SALLES)
        self.p.ecrire('serveur/node_modules/x/index.js', APP_SALLES)
        with self.assertRaises(PROVE.ProofError):
            PROVE.contract_routes()

    def test_fichiers_absents_donnent_un_echec_et_pas_une_erreur(self):
        with self.assertRaises(PROVE.ProofError):
            PROVE.contract_routes()
        self.p.ecrire('CONTRAT.md', '# Contrat sans section\n')
        with self.assertRaises(PROVE.ProofError):
            PROVE.contract_routes()
        self.p.ecrire('CONTRAT.md', CONTRAT_SALLES)
        with self.assertRaises(PROVE.ProofError) as ctx:
            PROVE.contract_routes()
        self.assertIn('serveur', str(ctx.exception))

    def test_measured_classe_un_echec_en_fail(self):
        import contextlib
        import io
        sortie = io.StringIO()
        PROVE.FAILURES.clear()
        try:
            with contextlib.redirect_stdout(sortie):
                PROVE.measured('contract', PROVE.contract_routes)
        finally:
            PROVE.FAILURES.clear()
        self.assertEqual(json.loads(sortie.getvalue())['status'], 'fail')


@unittest.skipUnless(shutil.which('node'), 'node absent')
class FumeeGenerique(unittest.TestCase):
    def setUp(self):
        self.p = Projet()
        self.addCleanup(self.p.fermer)
        self.p.ecrire('CONTRAT.md', CONTRAT_SALLES)
        self.p.ecrire('serveur/app.js', APP_SALLES)
        self.p.ecrire('serveur/index.js', INDEX_SALLES)
        self.p.ecrire('serveur/package.json', json.dumps({'scripts': {'start': 'node index.js'}}))

    def test_aiguillage_vers_la_fumee_generique(self):
        self.assertFalse(PROVE.reception_layout())
        self.assertEqual(PROVE.server_entry(), 'index.js')
        self.assertEqual(PROVE.health_path(), ('/sante', True))

    def test_demarre_repond_et_s_arrete(self):
        ancien = os.environ.get('PATH')
        os.environ['PATH'] = os.path.dirname(shutil.which('node')) + os.pathsep + (ancien or '')
        try:
            resultat = PROVE.smoke_generic()
        finally:
            os.environ['PATH'] = ancien or ''
        self.assertIn('/sante HTTP 200', resultat)
        self.assertIn('port libere', resultat)

    def test_serveur_qui_ecrit_ses_donnees_dans_un_projet_en_lecture_seule(self):
        self.p.ecrire('serveur/index.js', """'use strict';
const fs = require('node:fs');
const path = require('node:path');
fs.mkdirSync(path.join(__dirname, 'donnees'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'donnees', 'livres.json'), '[]');
""" + INDEX_SALLES.split("'use strict';", 1)[1])
        os.chmod(self.p.dir / 'serveur', 0o555)
        self.addCleanup(os.chmod, self.p.dir / 'serveur', 0o755)
        ancien = os.environ.get('PATH')
        os.environ['PATH'] = os.path.dirname(shutil.which('node')) + os.pathsep + (ancien or '')
        try:
            resultat = PROVE.smoke_generic()
        finally:
            os.environ['PATH'] = ancien or ''
            shutil.rmtree('/tmp/smoke-run', ignore_errors=True)
        self.assertIn('/sante HTTP 200', resultat)
        self.assertFalse((self.p.dir / 'serveur' / 'donnees').exists())

    def test_point_d_entree_introuvable(self):
        (self.p.dir / 'serveur/index.js').unlink()
        (self.p.dir / 'serveur/app.js').unlink()
        (self.p.dir / 'serveur/package.json').unlink()
        with self.assertRaises(PROVE.ProofError):
            PROVE.server_entry()


class ConsignesEtTesteur(unittest.TestCase):
    def test_contrat_donne_le_format_des_titres(self):
        self.assertIn('### `METHODE /chemin`', TURN.CONTRAT)

    def test_variantes_hors_ligne(self):
        self.assertIn('REGLE IMPERATIVE HORS LIGNE', TURN.FRONT2)
        self.assertIn('Google Fonts', TURN.FRONT2)

    def test_avertissement_ressources_externes(self):
        d = tempfile.mkdtemp(prefix='variantes-')
        self.addCleanup(shutil.rmtree, d, True)
        Path(d, 'variante-a.html').write_text(
            '<link href="https://fonts.googleapis.com/css2?family=X">'
            '<script src="https://cdn.jsdelivr.net/npm/lenis"></script>', encoding='utf-8')
        Path(d, 'variante-b.html').write_text('<a href="#x">ok</a><a href="tel:+15145550123">t</a>',
                                              encoding='utf-8')
        self.assertEqual(TURN.external_refs(d), {'variante-a.html': 2})
        self.assertIn('variante-a.html (2)', TURN.external_refs_notice(d))
        Path(d, 'variante-a.html').write_text('<p>rien</p>', encoding='utf-8')
        self.assertEqual(TURN.external_refs_notice(d), '')

    def test_revue_terminee_apres_les_etapes_front(self):
        self.assertIn('construit', TURN.REVIEW_DONE_STATES)

    def test_testeur_saute_est_signale(self):
        p = {'id': 'p-20261212-000000-abcd', 'etat': 'construit', 'verdict': 'REVISE',
             'remarques': [{'id': 'PLAN-01'}]}
        anciens = (TURN.TESTEUR_FLAG, TURN.frozen_for)
        drapeau = tempfile.NamedTemporaryFile(delete=False)
        drapeau.close()
        self.addCleanup(os.unlink, drapeau.name)
        try:
            TURN.TESTEUR_FLAG = drapeau.name
            TURN.frozen_for = lambda pid: None
            self.assertIsNone(TURN.ensure_frozen(p, p['id'], 'fullstack'))
        finally:
            TURN.TESTEUR_FLAG, TURN.frozen_for = anciens
        self.assertEqual(p.get('notice_testeur'), TURN.TESTEUR_SKIPPED)

    def test_hors_mode_testeur_pas_de_signalement(self):
        p = {'id': 'p-20261212-000000-abcd', 'etat': 'construit', 'notice_testeur': 'vieux'}
        self.assertIsNone(TURN.ensure_frozen(p, p['id'], 'front'))
        self.assertNotIn('notice_testeur', p)


if __name__ == '__main__':
    unittest.main()


class MarqueDansLesVariantes(unittest.TestCase):
    def variantes(self, a, b='<h1>Catalogue</h1>'):
        d = tempfile.mkdtemp(prefix='marque-')
        self.addCleanup(shutil.rmtree, d, True)
        Path(d, 'variante-a.html').write_text(a, encoding='utf-8')
        Path(d, 'variante-b.html').write_text(b, encoding='utf-8')
        return d

    def test_sujet_de_la_demande_sans_avertissement(self):
        d = self.variantes('<h1>Bibliothèque de quartier</h1>')
        self.assertEqual(TURN.brand_notice(d, {'titre': 'Bibliothèque de quartier'}), '')

    def test_marque_de_l_atelier_signalee(self):
        d = self.variantes('<header>Mon-Dev-Z12</header><h1>Paramètres</h1>')
        avis = TURN.brand_notice(d, {'titre': 'Bibliothèque de quartier'})
        self.assertIn('variante-a.html', avis)
        self.assertIn('Refais les 2 variantes', avis)

    def test_demande_qui_parle_de_mon_dev_acceptee(self):
        d = self.variantes('<h1>Mon Dev Z12</h1>')
        self.assertEqual(TURN.brand_notice(d, {'titre': 'Page de présentation de Mon Dev Z12'}), '')


class RelanceFullStack(unittest.TestCase):
    def test_full_stack_corrige_les_echecs_du_banc(self):
        retry = TURN.RETRYABLE_BY_MODE['fullstack']
        for nom in ('refs', 'api', 'contract', 'smoke', 'tests', 'frozen'):
            self.assertIn(nom, retry)
        self.assertNotIn('secrets', retry)
        self.assertEqual(TURN.RETRYABLE_BY_MODE['code'], {'tests', 'frozen'})
        self.assertNotIn('front', TURN.RETRYABLE_BY_MODE)

    def test_relance_sans_changement_repasse_le_banc(self):
        construit = {'tours_construction': 1}
        self.assertTrue(TURN.relaunch_without_changes(construit, None, None, 0, False))
        self.assertFalse(TURN.relaunch_without_changes(construit, None, None, 0, True))
        self.assertFalse(TURN.relaunch_without_changes(construit, None, None, 1, False))
        self.assertFalse(TURN.relaunch_without_changes(construit, 2, None, 0, False))
        self.assertFalse(TURN.relaunch_without_changes(construit, None, '/tmp/retour.json', 0, False))
        self.assertFalse(TURN.relaunch_without_changes({}, None, None, 0, False))

    def test_message_de_relance_honnete(self):
        texte = (OPS / 'mondev-turn').read_text(encoding='utf-8')
        self.assertIn('Relance sans changement de fichier : preuves repassees.', texte)


@unittest.skipUnless(shutil.which('node'), 'node absent')
class TestsDuProjet(unittest.TestCase):
    """Contrôle « tests » : serveur/ en Full stack, racine du dépôt en mode Code."""
    TEST = "const test = require('node:test');\ntest('ok', () => {});\n"

    def setUp(self):
        self.projet = Projet()
        self.addCleanup(self.projet.fermer)

    def test_mode_code_sans_dossier_serveur(self):
        self.projet.ecrire('test/sante.test.js', self.TEST)
        self.assertIn("'pass': 1", PROVE.node_tests())

    def test_full_stack_dans_serveur(self):
        self.projet.ecrire('serveur/test/api.test.js', self.TEST)
        self.projet.ecrire('serveur/test/deux.test.js', self.TEST)
        self.assertIn("'pass': 2", PROVE.node_tests())

    def test_echec_reste_un_echec(self):
        self.projet.ecrire('test/ko.test.js', "const test = require('node:test');\ntest('ko', () => { throw new Error('x'); });\n")
        with self.assertRaises(PROVE.ProofError):
            PROVE.node_tests()
