"""La copie front-end ne porte pas dans un projet construit les hooks ni les règles de l'atelier.

Lancer : python3 -m unittest discover -s ops/tests -v
"""
import importlib.machinery
import importlib.util
import sys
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


TURN = charger('mondev_turn_copie', 'mondev-turn')


class CopieFront(unittest.TestCase):
    def test_reglages_hooks_et_regles_exclus(self):
        for rel in ('settings.json', 'settings.local.json', 'hooks', 'hooks/demarrage.sh', 'rules', 'rules/outils.md'):
            self.assertTrue(TURN.front_exclu('.claude', Path(rel)), rel)

    def test_agents_et_skills_copies(self):
        for rel in ('agents/expert-frontend.md', 'skills/motion-site/SKILL.md', 'skills/impeccable/scripts/impeccable'):
            self.assertFalse(TURN.front_exclu('.claude', Path(rel)), rel)

    def test_outils_front_intacts(self):
        self.assertFalse(TURN.front_exclu('outils-front', Path('settings.json')))
        self.assertFalse(TURN.front_exclu('outils-front', Path('captures.cjs')))

    def test_pas_de_faux_positif_sur_prefixe(self):
        self.assertFalse(TURN.front_exclu('.claude', Path('rules-extra/x.md')))
        self.assertFalse(TURN.front_exclu('.claude', Path('settings.json.bak')))


if __name__ == '__main__':
    unittest.main()
