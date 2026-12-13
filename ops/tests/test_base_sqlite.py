"""Preuve interface : base SQLite presente, created_at automatique, donnees de demo, ligne ajoutee datee."""
import importlib.util
import sqlite3
import tempfile
import unittest
from pathlib import Path

SPEC = importlib.util.spec_from_file_location('prove', Path(__file__).resolve().parents[1] / 'lib' / 'prove.py')
prove = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(prove)


def base(sql):
    d = Path(tempfile.mkdtemp())
    db = d / 'app.db'
    con = sqlite3.connect(db)
    con.executescript(sql)
    con.commit()
    con.close()
    return db


BONNE = """CREATE TABLE livres (id INTEGER PRIMARY KEY, titre TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
INSERT INTO livres (titre) VALUES ('Kamouraska'), ('Bonheur d occasion');"""


class BaseSqlite(unittest.TestCase):
    def test_base_conforme(self):
        self.assertEqual(prove.sqlite_tables(base(BONNE)), {'livres': 2})

    def test_base_absente(self):
        with self.assertRaisesRegex(prove.ProofError, 'base SQLite absente'):
            prove.sqlite_tables(Path(tempfile.mkdtemp()) / 'app.db')

    def test_fichier_qui_n_est_pas_sqlite(self):
        f = Path(tempfile.mkdtemp()) / 'app.db'
        f.write_text('[{"titre": "json"}]')
        with self.assertRaisesRegex(prove.ProofError, 'pas une base SQLite'):
            prove.sqlite_tables(f)

    def test_sans_created_at(self):
        db = base("CREATE TABLE livres (id INTEGER PRIMARY KEY, titre TEXT); INSERT INTO livres (titre) VALUES ('x');")
        with self.assertRaisesRegex(prove.ProofError, 'created_at'):
            prove.sqlite_tables(db)

    def test_created_at_sans_valeur_par_defaut(self):
        db = base("CREATE TABLE livres (id INTEGER PRIMARY KEY, titre TEXT, created_at TEXT); INSERT INTO livres (titre) VALUES ('x');")
        with self.assertRaisesRegex(prove.ProofError, 'created_at'):
            prove.sqlite_tables(db)

    def test_sans_donnees_de_demo(self):
        db = base("CREATE TABLE livres (id INTEGER PRIMARY KEY, titre TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);")
        with self.assertRaisesRegex(prove.ProofError, 'aucune donnee de demonstration'):
            prove.sqlite_tables(db)

    def test_ligne_ajoutee_datee(self):
        db = base(BONNE + " INSERT INTO livres (titre) VALUES ('Essai-banc-a1b2c3');")
        self.assertEqual(prove.sqlite_row_dated(db, 'Essai-banc-a1b2c3'), 'livres')

    def test_ligne_ajoutee_absente_de_la_base(self):
        with self.assertRaisesRegex(prove.ProofError, 'pas dans la base SQLite'):
            prove.sqlite_row_dated(base(BONNE), 'Essai-banc-ffffff')

    def test_ligne_ajoutee_sans_date(self):
        db = base(BONNE + " INSERT INTO livres (titre, created_at) VALUES ('Essai-banc-d4e5f6', '');")
        with self.assertRaisesRegex(prove.ProofError, 'sans date'):
            prove.sqlite_row_dated(db, 'Essai-banc-d4e5f6')


if __name__ == '__main__':
    unittest.main()
