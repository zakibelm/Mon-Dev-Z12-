import json
import subprocess
import sys
import unittest
from pathlib import Path

HOOK = Path(__file__).resolve().parents[2] / ".claude" / "hooks" / "garde-destructif.py"


def lancer(commande):
    entree = json.dumps({"tool_name": "Bash", "tool_input": {"command": commande}})
    return subprocess.run([sys.executable, str(HOOK)], input=entree, capture_output=True, text=True)


class TestGardeDestructif(unittest.TestCase):
    def test_bloque(self):
        for commande in [
            "sqlite3 app.db 'DROP TABLE users'",
            "sqlite3 app.db 'TRUNCATE logs'",
            "sqlite3 app.db 'DELETE FROM users;'",
            "rm -rf /var/www",
            "rm -rf ~/projets",
            "rm -fr ../autre",
            "git push --force origin main",
            "git push -f",
            "git reset --hard origin/main",
            "chmod -R 777 .",
            "./ops/deploy.sh",
            "bash ops/deploy.sh prod",
            "npx vercel deploy --prod",
        ]:
            with self.subTest(commande=commande):
                resultat = lancer(commande)
                self.assertEqual(resultat.returncode, 2)
                self.assertIn("garde-destructif", resultat.stderr)

    def test_laisse_passer(self):
        for commande in [
            "node --test apps/web/tests/*.test.cjs",
            "rm -rf node_modules",
            "rm -rf ./build",
            "git push -u origin feat/x",
            "sqlite3 app.db 'DELETE FROM sessions WHERE expire < 1'",
            "npx vercel deploy",
            "git status",
        ]:
            with self.subTest(commande=commande):
                self.assertEqual(lancer(commande).returncode, 0)

    def test_entree_invalide(self):
        resultat = subprocess.run([sys.executable, str(HOOK)], input="pas du json", capture_output=True, text=True)
        self.assertEqual(resultat.returncode, 0)


if __name__ == "__main__":
    unittest.main()
