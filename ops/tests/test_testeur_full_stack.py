"""Testeur indépendant sur un projet Full stack réel (leçon du salon, 25 déc. 2026).

Trois blocages : node:sqlite refusé au gel, démarrage supposé « src/index.js », projet en lecture seule.
"""
import importlib.machinery
import importlib.util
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


def charger(nom, fichier):
    loader = importlib.machinery.SourceFileLoader(nom, str(OPS / fichier))
    spec = importlib.util.spec_from_loader(nom, loader)
    module = importlib.util.module_from_spec(spec)
    loader.exec_module(module)
    return module


PROVE = charger('prove_testeur_fs', 'lib/prove.py')
GEL = charger('gel_testeur_fs', 'mondev-gel-tests')
NODE = shutil.which('node')
SQLITE = bool(NODE) and subprocess.run([NODE, '-e', "require('node:sqlite')"], capture_output=True).returncode == 0

SERVEUR = """'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const fichier = process.env.DATABASE_PATH || path.join(__dirname, 'donnees', 'app.db');
fs.mkdirSync(path.dirname(fichier), { recursive: true });
const base = new DatabaseSync(fichier);
base.exec('CREATE TABLE IF NOT EXISTS notes (titre TEXT)');
const serveur = http.createServer((req, res) => {
  if (req.method === 'POST') { base.prepare('INSERT INTO notes VALUES (?)').run('Lait'); res.statusCode = 201; }
  res.end('{}');
}).listen(Number(process.env.PORT), '127.0.0.1');
process.on('SIGTERM', () => serveur.close(() => process.exit(0)));
"""

# Le juge n'écrit jamais le nom du fichier de démarrage : il le reçoit du banc.
JUGE = """/* MONDEV_TRACABILITE {"tracabilite":[
{"id":"R-01","type":"exigence","tests":["R-01 : ajout relu dans la base"],"statut":"couverte","raison":""},
{"id":"DEMANDE-01","type":"demande","tests":["R-01 : ajout relu dans la base"],"statut":"couverte","raison":""}]} */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const net = require('node:net');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { DatabaseSync } = require('node:sqlite');
const dossier = path.join(process.env.PROJET, 'serveur');
const portLibre = () => new Promise((r) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
const appel = (port, method) => new Promise((r, j) => { http.request({ host: '127.0.0.1', port, method, path: '/' }, (x) => { x.resume(); r(x.statusCode); }).on('error', j).end(); });
test('R-01 : ajout relu dans la base', async () => {
  const port = await portLibre();
  const env = { ...process.env, PORT: String(port) };
  delete env.DATABASE_PATH;
  const p = spawn(process.execPath, [process.env.SERVEUR_ENTREE || 'src/index.js'], { cwd: dossier, env, stdio: 'ignore' });
  try {
    let code = 0;
    for (let i = 0; i < 40 && !code; i += 1) { code = await appel(port, 'POST').catch(() => 0); if (!code) await new Promise((r) => setTimeout(r, 100)); }
    assert.equal(code, 201);
    const base = new DatabaseSync(path.join(dossier, 'donnees', 'app.db'), { readOnly: true });
    assert.equal(base.prepare('SELECT count(*) AS n FROM notes').get().n, ATTENDU);
    base.close();
  } finally { p.kill('SIGTERM'); }
});
"""


@unittest.skipUnless(SQLITE, 'node:sqlite absent')
class BancDuJuge(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.base = Path(tmp.name)
        self.projet = self.base / 'projet'
        (self.projet / 'serveur').mkdir(parents=True)
        for nom, valeur in {'P': self.projet, 'FROZEN_JUDGE': str(self.base / 'juge.test.js'),
                            'FROZEN_REPORTER': str(OPS / 'lib' / 'frozen-reporter.cjs'),
                            'FROZEN_WORK': self.base / 'copie'}.items():
            self.addCleanup(setattr, PROVE, nom, getattr(PROVE, nom))
            setattr(PROVE, nom, valeur)

    def lancer(self, entree, attendu=1, start=True):
        cible = self.projet / 'serveur' / entree
        cible.parent.mkdir(exist_ok=True)
        # Dans src/, la base reste dans serveur/donnees.
        source = SERVEUR if '/' not in entree else SERVEUR.replace("__dirname, 'donnees'", "__dirname, '..', 'donnees'")
        cible.write_text(source, encoding='utf-8')
        if start:
            (self.projet / 'serveur' / 'package.json').write_text(
                json.dumps({'scripts': {'start': 'node ' + entree}}), encoding='utf-8')
        Path(PROVE.FROZEN_JUDGE).write_text(JUGE.replace('ATTENDU', str(attendu)), encoding='utf-8')
        avant = sorted(str(p) for p in self.projet.rglob('*'))
        # Sous « node --test », la variable NODE_TEST_CONTEXT ferait taire le rapport.
        contexte = os.environ.pop('NODE_TEST_CONTEXT', None)
        try:
            statut, detail = PROVE.frozen_tests()
        finally:
            if contexte is not None:
                os.environ['NODE_TEST_CONTEXT'] = contexte
        self.assertEqual(sorted(str(p) for p in self.projet.rglob('*')), avant, 'le projet ne doit pas changer')
        return statut, json.loads(detail)

    def test_demarrage_lu_dans_package_json(self):
        statut, detail = self.lancer('serveur.js')
        self.assertEqual(statut, 'pass', detail)
        self.assertEqual(detail['compteurs']['pass'], 1)

    def test_demarrage_sous_un_autre_nom(self):
        self.assertEqual(self.lancer('demarrer.js')[0], 'pass')

    def test_src_index_toujours_accepte(self):
        self.assertEqual(self.lancer('src/index.js', start=False)[0], 'pass')

    def test_un_vrai_ecart_echoue_toujours(self):
        statut, detail = self.lancer('serveur.js', attendu=2)
        self.assertEqual(statut, 'fail')
        self.assertEqual(detail['compteurs']['fail'], 1)


class GelEtGabarit(unittest.TestCase):
    def test_sqlite_permis_sans_ouvrir_le_reste(self):
        self.assertIn('node:sqlite', GEL.ALLOWED)
        for interdit in ('node:vm', 'node:worker_threads', 'node:dgram', 'node:tls', 'node:https', 'node:inspector'):
            self.assertNotIn(interdit, GEL.ALLOWED)

    @unittest.skipUnless(os.path.exists('/usr/bin/node') and SQLITE, '/usr/bin/node absent')
    def test_gel_accepte_un_juge_qui_relit_sqlite(self):
        with tempfile.TemporaryDirectory() as tmp:
            juge = Path(tmp) / 'juge.test.js'
            juge.write_text(JUGE.replace('ATTENDU', '1'), encoding='utf-8')
            GEL.validate_source(juge, tmp, {'R-01': 'exigence'})
            juge.write_text(JUGE.replace("require('node:path')", "require('node:vm')"), encoding='utf-8')
            with self.assertRaises(GEL.Refus):
                GEL.validate_source(juge, tmp, {'R-01': 'exigence'})

    def test_gabarit(self):
        texte = (OPS / 'lib' / 'testeur-gabarit.txt').read_text(encoding='utf-8')
        self.assertIn('SERVEUR_ENTREE', texte)
        self.assertNotIn('node src/index.js', texte)
        self.assertIn('retire d\'abord les commentaires', texte)
        self.assertEqual(texte.count('{{PLAN}}'), 1)


if __name__ == '__main__':
    unittest.main()
