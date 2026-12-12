"""Claude Code UI : boucle locale seulement, compte dédié, rien d'ouvert, identifiants jamais affichés."""
import json
import re
import unittest
from pathlib import Path

OPS = Path(__file__).resolve().parents[1]
UNITE = (OPS / 'systemd' / 'mondev-cloudcli.service').read_text(encoding='utf-8')
ENV = (OPS / 'cloudcli' / 'cloudcli.env').read_text(encoding='utf-8')
SETUP = (OPS / 'mondev-cloudcli-setup').read_text(encoding='utf-8')
DEPLOY = (OPS / 'deploy.sh').read_text(encoding='utf-8')
NGINX = (OPS / 'nginx' / 'mondev.z12.agency').read_text(encoding='utf-8')


def variables(texte):
    return dict(l.split('=', 1) for l in texte.splitlines() if l and not l.startswith('#'))


class ClaudeCodeUI(unittest.TestCase):
    def test_boucle_locale_seulement(self):
        v = variables(ENV)
        self.assertEqual(v['HOST'], '127.0.0.1')
        self.assertEqual(v['SERVER_PORT'], '3011')
        self.assertNotIn('0.0.0.0', ENV + UNITE + SETUP)
        self.assertNotIn('VITE_IS_PLATFORM', ENV)

    def test_compte_dedie_sans_privilege(self):
        self.assertIn('User=ccui', UNITE)
        self.assertIn('NoNewPrivileges=yes', UNITE)
        self.assertIn('EnvironmentFile=/etc/mondev/cloudcli.env', UNITE)
        self.assertNotRegex(UNITE, r'User=(root|cl-exec|cx-exec|orch-exec)')

    def test_rien_d_ouvert_dans_nginx_ni_le_pare_feu(self):
        self.assertNotIn('3011', NGINX)
        for interdit in ('ufw', 'iptables', 'nft ', 'firewall'):
            self.assertNotIn(interdit, SETUP)

    def test_deploiement_installe_sans_demarrer(self):
        self.assertIn('/etc/systemd/system/mondev-cloudcli.service', DEPLOY)
        self.assertNotRegex(DEPLOY, r'systemctl (enable|start|restart)[^\n]*cloudcli')

    def test_service_arrete_sans_tailscale(self):
        self.assertIn('tailscale status', SETUP)
        self.assertRegex(SETUP, r'else\n\s+systemctl stop mondev-cloudcli')
        self.assertIn('tailscale serve --bg --https="$TS_PORT" "http://127.0.0.1:$PORT"', SETUP)

    def test_port_deja_pris_rien_ne_demarre(self):
        avant, apres = SETUP.split('systemctl start mondev-cloudcli', 1)
        self.assertIn('deja pris par un autre service', avant)
        self.assertIn('TS_PORT=8444', SETUP)

    def test_ecoute_verifiee_sinon_arret(self):
        self.assertIn('ss -ltnH', SETUP)
        self.assertRegex(SETUP, r'ECHEC : ecoute inattendue')

    def test_identifiants_jamais_affiches(self):
        self.assertIn('ID=/etc/mondev/cloudcli-identifiants', SETUP)
        self.assertIn('umask 077', SETUP)
        self.assertNotRegex(SETUP, r'(echo|cat)[^\n]*(password|"\$ID"|\$ID\s*$)')
        # Le seul passage des identifiants va directement dans curl, jamais à l'écran.
        lignes = [l for l in SETUP.splitlines() if '"$ID"' in l and 'open(sys.argv[1])' in l]
        self.assertEqual(len(lignes), 1)
        suite = SETUP.split(lignes[0], 1)[1].lstrip('\n').lstrip()
        self.assertTrue(suite.startswith('| curl -s -o /dev/null'), suite[:60])
        self.assertIn("open(path, 'x'", SETUP)

    def test_scripts_tiers_sous_compte_non_privilegie(self):
        self.assertIn('runuser -u "$U" -- sh -c "cd \'$APP\' && npm ci', SETUP)
        self.assertNotRegex(SETUP, r'^\s*npm ', )

    def test_version_figee(self):
        paquet = json.loads((OPS / 'cloudcli' / 'package.json').read_text())
        verrou = json.loads((OPS / 'cloudcli' / 'package-lock.json').read_text())
        self.assertEqual(paquet['dependencies'], {'@cloudcli-ai/cloudcli': '1.37.13'})
        self.assertEqual(verrou['packages']['node_modules/@cloudcli-ai/cloudcli']['version'], '1.37.13')
        cli = verrou['packages']['node_modules/@cloudcli-ai/cloudcli']['bin']['cloudcli']
        self.assertIn(cli, UNITE)


if __name__ == '__main__':
    unittest.main()
