"""Le site de l'Atelier est toujours revalide par le navigateur (pas d'ancienne page en cache)."""
import re
import unittest
from pathlib import Path

NGINX = (Path(__file__).resolve().parents[1] / 'nginx' / 'mondev.z12.agency').read_text(encoding='utf-8')


def bloc(nom):
    debut = NGINX.index('location %s {' % nom)
    return NGINX[debut:NGINX.index('\n  }', debut)]


class CacheAtelier(unittest.TestCase):
    def test_pages_revalidees(self):
        self.assertRegex(bloc('/'), r'add_header Cache-Control "no-cache" always;')

    def test_x_robots_tag_garde_dans_le_bloc(self):
        # add_header dans location remplace ceux du bloc server.
        self.assertIn('add_header X-Robots-Tag "noindex, nofollow" always;', bloc('/'))

    def test_authentification_conservee(self):
        self.assertIn('auth_basic "Mon-Dev-Z12";', bloc('/'))
        self.assertIn('auth_basic "Mon-Dev-Z12";', bloc('/api/'))


if __name__ == '__main__':
    unittest.main()
