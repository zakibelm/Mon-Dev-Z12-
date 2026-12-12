"""Le workflow de relecture Claude utilise l'abonnement, saute sans secret et reste en lecture seule sur le code."""
import re
import unittest
from pathlib import Path

RACINE = Path(__file__).resolve().parents[2]
WORKFLOW = (RACINE / '.github' / 'workflows' / 'claude-review.yml').read_text(encoding='utf-8')


class RelectureClaude(unittest.TestCase):
    def test_yaml_valide(self):
        try:
            import yaml
        except ImportError:
            self.skipTest('PyYAML absent')
        for f in (RACINE / '.github' / 'workflows').glob('*.yml'):
            with self.subTest(f.name):
                self.assertIsInstance(yaml.safe_load(f.read_text(encoding='utf-8')), dict)

    def test_action_officielle_v1(self):
        self.assertIn('uses: anthropics/claude-code-action@v1', WORKFLOW)

    def test_abonnement_sans_cle_api(self):
        self.assertIn('claude_code_oauth_token: ${{ secrets.CLAUDE_CODE_OAUTH_TOKEN }}', WORKFLOW)
        self.assertNotIn('anthropic_api_key', WORKFLOW)

    def test_sautee_sans_secret(self):
        self.assertIn("JETON_PRESENT: ${{ secrets.CLAUDE_CODE_OAUTH_TOKEN != '' }}", WORKFLOW)
        etapes = WORKFLOW.split('- uses: ')[1:]
        self.assertEqual(len(etapes), 2)
        for etape in etapes:
            self.assertIn("if: env.JETON_PRESENT == 'true'", etape)

    def test_pas_de_fork_ni_de_brouillon(self):
        self.assertIn('github.event.pull_request.head.repo.full_name == github.repository', WORKFLOW)
        self.assertIn('github.event.pull_request.draft == false', WORKFLOW)

    def test_droits_minimaux(self):
        bloc = re.search(r'permissions:\n((?:\s{6}\S.*\n)+)', WORKFLOW)[1]
        droits = dict(l.strip().split(': ') for l in bloc.splitlines())
        self.assertEqual(droits, {'contents': 'read', 'pull-requests': 'write', 'id-token': 'write'})

    def test_outils_limites_a_la_lecture_et_aux_commentaires(self):
        outils = re.search(r'--allowedTools "([^"]+)"', WORKFLOW)[1].split(',')
        self.assertEqual(set(outils), {
            'mcp__github_inline_comment__create_inline_comment', 'Bash(gh pr comment:*)',
            'Bash(gh pr diff:*)', 'Bash(gh pr view:*)'})


if __name__ == '__main__':
    unittest.main()
