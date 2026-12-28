"""File d'attente des lots (D23, 26 déc. 2026) : le suivant part seul après une réussite, jamais après un blocage."""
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
loader = importlib.machinery.SourceFileLoader('mondev_turn_file', str(OPS / 'mondev-turn'))
TURN = importlib.util.module_from_spec(importlib.util.spec_from_loader('mondev_turn_file', loader))
loader.exec_module(TURN)
PID = 'p-20261226-120000-ab12'


class FileAttente(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.d, True)
        for nom, v in (('REQ', 'req.json'), ('PROJ', 'projets'), ('FILE', 'file'), ('BLOQUE', 'bloque'), ('STATE', 'turns.json'),
                       ('STOP_MISSION', 'stop')):
            self.addCleanup(setattr, TURN, nom, getattr(TURN, nom))
            setattr(TURN, nom, os.path.join(self.d, v))
        self.addCleanup(setattr, TURN, 'DRY', TURN.DRY)
        TURN.DRY = True
        os.makedirs(os.path.join(TURN.PROJ, PID))
        self.plan = Path(TURN.PROJ, PID, 'PLAN.md')
        self.plan.write_text('# Plan\n', encoding='utf-8')
        self.lots = Path(TURN.FILE, PID)
        self.lots.mkdir(parents=True)
        self.lot(1, 'Lot un')
        self.lot(2, 'Lot deux')

    def lot(self, n, texte):
        (self.lots / ('170000000000%d-0000000%d.json' % (n, n))).write_text(json.dumps({'text': texte, 'pieces': []}), encoding='utf-8')

    def projet(self, **p):
        base = {'id': PID, 'etat': 'construit', 'phase': 'complet',
                'relecture': {'statut': 'terminee', 'verdict': 'REVISE', 'remarques': [{'id': 'R1', 'gravite': 'medium'}]}}
        base.update(p)
        return {'projets': [base]}

    def demande(self):
        if not os.path.exists(TURN.REQ):
            return None
        d = json.loads(Path(TURN.REQ).read_text(encoding='utf-8'))
        os.unlink(TURN.REQ)
        return d

    def test_reussite_lance_le_plus_ancien_un_seul(self):
        j = self.projet()
        TURN.enchainer_file(j)
        self.assertEqual(self.demande(), {'action': 'review', 'id': PID})
        texte = self.plan.read_text(encoding='utf-8')
        self.assertIn('Lot un', texte)
        self.assertNotIn('Lot deux', texte)
        self.assertEqual(len(list(self.lots.iterdir())), 1)
        self.assertEqual(j['projets'][0]['remarques_a_appliquer'], 1)
        self.assertNotIn('file_motif', j['projets'][0])

    def test_relecture_illisible_refaite_une_seule_fois(self):
        j = self.projet(relecture={'statut': 'echec', 'motif': 'Unterminated string', 'base': 'a' * 40})
        TURN.enchainer_file(j)
        self.assertEqual(self.demande(), {'action': 'relecture', 'id': PID})
        self.assertEqual(len(list(self.lots.iterdir())), 2, 'aucun lot ne part sans relecture')
        TURN.enchainer_file(j)
        self.assertIsNone(self.demande())
        self.assertIn('relecture', j['projets'][0]['file_motif'])
        j['projets'][0]['relecture'] = {'statut': 'echec', 'base': 'b' * 40}
        TURN.enchainer_file(j)
        self.assertEqual(self.demande(), {'action': 'relecture', 'id': PID}, 'nouvelle construction : nouvel essai')

    def test_relecture_inachevee_refaite_une_fois_puis_bloque(self):
        rel = {'statut': 'terminee', 'verdict': 'BLOCKED', 'remarques': [], 'base': 'a' * 40}
        j = self.projet(relecture=rel)
        TURN.enchainer_file(j)
        self.assertEqual(self.demande(), {'action': 'relecture', 'id': PID})
        TURN.enchainer_file(j)
        self.assertIsNone(self.demande())
        self.assertIn('inachevée', j['projets'][0]['file_motif'])
        self.assertEqual(len(list(self.lots.iterdir())), 2, 'jamais compté comme une approbation')

    def test_blocages_gardent_la_file_et_disent_pourquoi(self):
        rel = {'statut': 'terminee', 'verdict': 'REVISE'}
        cas = ((dict(etat='construction_echec'), 'échoué'),
               (dict(etat='pause'), 'crédit'),
               (dict(etat='revue_terminee'), 'pas construit'),
               (dict(phase='front2'), 'pas construit'),
               (dict(remarques_a_appliquer=1), 'Appliquer mes remarques'),
               (dict(sensibles={'fichiers': [{}], 'decision': None}), 'sensibles'),
               (dict(relecture=None), 'relecture'),
               (dict(relecture={'statut': 'echec'}), 'relecture'),
               (dict(relecture={'statut': 'terminee', 'verdict': 'BLOCKED', 'remarques': []}), 'grave'),
               (dict(correction_auto=3, relecture=dict(rel, remarques=[{'id': 'R', 'gravite': 'high'}])), 'reste après 3 corrections'),
               (dict(correction_auto=3, relecture=dict(rel, remarques=[{'id': 'R'}])), 'reste après 3 corrections'))
        for p, motif in cas:
            with self.subTest(motif=motif, p=p):
                j = self.projet(**p)
                TURN.enchainer_file(j)
                self.assertIsNone(self.demande())
                self.assertIn(motif, j['projets'][0].get('file_motif', ''))
                self.assertEqual(len(list(self.lots.iterdir())), 2)
        self.assertEqual(self.plan.read_text(encoding='utf-8'), '# Plan\n')

    def test_probleme_grave_corrige_seul_trois_fois_puis_suite_ou_arret(self):
        graves = {'statut': 'terminee', 'verdict': 'REVISE', 'remarques': [
            {'id': 'R%d' % i, 'gravite': 'high' if i < 6 else 'medium', 'fichier': 'a.js', 'constat': 'c' * 390 + '\n## Titre', 'correctif': 'f' * 390} for i in range(10)]}
        j = self.projet(relecture=graves)
        p = j['projets'][0]
        TURN.enchainer_file(j)
        self.assertEqual(self.demande(), {'action': 'review', 'id': PID})
        texte = self.plan.read_text(encoding='utf-8')
        self.assertIn('## Corrections de la relecture (automatique)', texte)
        self.assertIn('[R9] (medium)', texte, 'toutes les remarques, même longues')
        self.assertNotIn('\n## Titre', texte, 'un constat ne peut pas ouvrir une section du plan')
        self.assertNotIn('Lot un', texte)
        self.assertEqual(len(list(self.lots.iterdir())), 2)
        # Reste grave : deux autres corrections, puis arrêt.
        for n in (2, 3):
            p.update(remarques_a_appliquer=0)
            TURN.enchainer_file(j)
            self.assertEqual(self.demande(), {'action': 'review', 'id': PID})
            self.assertEqual(p['correction_auto'], n)
        p.update(remarques_a_appliquer=0)
        TURN.enchainer_file(j)
        self.assertIsNone(self.demande())
        self.assertIn('reste après 3 corrections', p['file_motif'])
        # Corrigé : le lot suivant part, avec un nouveau droit à une correction.
        p['relecture'] = {'statut': 'terminee', 'verdict': 'APPROVED', 'remarques': []}
        TURN.enchainer_file(j)
        self.assertEqual(self.demande(), {'action': 'review', 'id': PID})
        self.assertIn('Lot un', self.plan.read_text(encoding='utf-8'))
        self.assertEqual(p['correction_auto'], 0)

    def test_interrupteur_d_urgence(self):
        Path(TURN.BLOQUE).write_text('', encoding='utf-8')
        j = self.projet()
        TURN.enchainer_file(j)
        self.assertIsNone(self.demande())
        self.assertIn('urgence', j['projets'][0]['file_motif'])

    def test_attend_sans_motif_pendant_une_etape_une_mission_ou_une_demande(self):
        for p in (dict(etat='construction_en_cours'), dict(activite={'etape': 'relecture'}), dict(suite_remarques={'etapes': 1}),
                  dict(mission={'statut': 'en_cours'})):
            j = self.projet(file_motif='ancien', **p)
            TURN.enchainer_file(j)
            self.assertIsNone(self.demande())
            self.assertNotIn('file_motif', j['projets'][0])
        Path(TURN.REQ).write_text('{"action":"note"}', encoding='utf-8')
        TURN.enchainer_file(self.projet())
        self.assertEqual(self.demande(), {'action': 'note'}, 'demande existante jamais écrasée')
        self.assertEqual(len(list(self.lots.iterdir())), 2)

    def test_lot_illisible_et_lien_symbolique(self):
        premier = sorted(self.lots.iterdir())[0]
        premier.write_text('{', encoding='utf-8')
        j = self.projet()
        TURN.enchainer_file(j)
        self.assertIsNone(self.demande())
        self.assertIn('illisible', j['projets'][0]['file_motif'])
        shutil.move(str(self.lots), os.path.join(self.d, 'ailleurs'))
        os.symlink(os.path.join(self.d, 'ailleurs'), str(self.lots))
        self.assertEqual(TURN.lots_en_attente(PID), [], 'dossier remplacé par un lien : ignoré')

    def test_reveil_par_le_passage_complet(self):
        Path(TURN.STATE).write_text(json.dumps(self.projet()), encoding='utf-8')
        Path(TURN.REQ).write_text(json.dumps({'action': 'file', 'id': PID}), encoding='utf-8')
        TURN.main()
        self.assertEqual(self.demande(), {'action': 'review', 'id': PID})
        p = json.loads(Path(TURN.STATE).read_text(encoding='utf-8'))['projets'][0]
        self.assertIn('reste : 1', p['message'])


if __name__ == '__main__':
    unittest.main()
