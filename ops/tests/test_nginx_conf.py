"""Configurations nginx du dépôt (23 déc. 2026 : `location ~ ^/…{8}…$ {` sans guillemets a fait échouer nginx -t ;
nginx lit les accolades d'une expression non citée comme un bloc)."""
import os
import re
import unittest

ICI = os.path.dirname(os.path.abspath(__file__))
NGINX = os.path.join(ICI, '..', 'nginx')
DEPLOY = os.path.join(ICI, '..', 'deploy.sh')


class ExpressionsNginx(unittest.TestCase):
    def test_expressions_avec_accolades_entre_guillemets(self):
        fautes = []
        for nom in sorted(os.listdir(NGINX)):
            for n, ligne in enumerate(open(os.path.join(NGINX, nom), encoding='utf-8'), 1):
                m = re.match(r'\s*location\s+~\*?\s+(.+?)\s*\{\s*$', ligne)
                if m and '{' in m.group(1) and not re.fullmatch(r'"[^"]*"', m.group(1)):
                    fautes.append('%s:%d %s' % (nom, n, ligne.strip()))
        self.assertEqual(fautes, [], 'expression nginx avec accolades sans guillemets')

    def test_detecte_bien_la_faute_du_23_decembre(self):
        ligne = '  location ~ ^/api/turns/p-[0-9]{8}-[0-9]{6}-[0-9a-f]{4}/piece$ {'
        m = re.match(r'\s*location\s+~\*?\s+(.+?)\s*\{\s*$', ligne)
        self.assertTrue(m and '{' in m.group(1) and not re.fullmatch(r'"[^"]*"', m.group(1)))

    def test_accolades_equilibrees(self):
        for nom in sorted(os.listdir(NGINX)):
            texte = open(os.path.join(NGINX, nom), encoding='utf-8').read()
            sans = re.sub(r'"[^"\n]*"|#[^\n]*', '', texte)
            self.assertEqual(sans.count('{'), sans.count('}'), nom)


class DeploiementNginx(unittest.TestCase):
    def test_remise_en_etat_si_nginx_refuse(self):
        texte = open(DEPLOY, encoding='utf-8').read()
        self.assertIn('if ! nginx -t; then', texte)
        self.assertRegex(texte, r'cp -a "\$ancien" "\$cible"')
        self.assertRegex(texte, r'rm -f "\$cible"')
        avant_recharge = texte.index('systemctl reload nginx')
        self.assertLess(texte.index('if ! nginx -t; then'), avant_recharge, 'test avant tout rechargement')


if __name__ == '__main__':
    unittest.main()
