"""ops/mondev-domaines : production sur le domaine du client (vhost, certificat, vérification), sans réseau ni root."""
import importlib.machinery
import importlib.util
import json
import os
import tempfile
import types
import unittest

ICI = os.path.dirname(os.path.abspath(__file__))
PID = 'p-20261222-014438-50bd'
IP = '203.0.113.10'


def charger():
    l = importlib.machinery.SourceFileLoader('mondev_domaines', os.path.join(ICI, '..', 'mondev-domaines'))
    m = importlib.util.module_from_spec(importlib.util.spec_from_loader(l.name, l))
    l.exec_module(m)
    return m


class Banc(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp()
        self.m = charger()
        for n in ('PUB', 'SITES', 'LE', 'WEBROOT'):
            os.makedirs(os.path.join(self.d, n.lower()), exist_ok=True)
        self.m.PUB = os.path.join(self.d, 'pub'); self.m.SITES = os.path.join(self.d, 'sites'); self.m.LE = os.path.join(self.d, 'le')
        self.m.DEMANDE = os.path.join(self.m.PUB, 'domaines.json'); self.m.ETAT = os.path.join(self.m.PUB, 'domaines-etat.json')
        self.dns = {}
        self.cmds = []
        self.nginx_ok = True
        self.certbot_ok = True
        self.code = 200
        self.m.ip_vps = lambda: IP
        self.m.adresses = lambda n: self.dns.get(n, [])
        self.m.repond = lambda d: self.code

        def lancer(cmd, timeout=180):
            self.cmds.append(cmd)
            ok = True
            if cmd[:2] == ['nginx', '-t']:
                ok = self.nginx_ok
            if cmd[0] == 'certbot':
                ok = self.certbot_ok
                if ok:
                    live = os.path.join(self.m.LE, 'live', cmd[cmd.index('--cert-name') + 1])
                    os.makedirs(live, exist_ok=True)
                    open(os.path.join(live, 'fullchain.pem'), 'w').close()
            return types.SimpleNamespace(returncode=0 if ok else 1, stdout='', stderr='' if ok else 'Challenge failed')
        self.m.lancer = lancer

    def demander(self, domaines):
        with open(self.m.DEMANDE, 'w') as f:
            json.dump({'domaines': domaines}, f)
        self.m.main([])
        with open(self.m.ETAT) as f:
            return json.load(f)

    def vhost(self, d):
        p = os.path.join(self.m.SITES, 'mondev-client-' + d)
        return open(p).read() if os.path.exists(p) else None


class Domaines(Banc):
    def test_dns_pas_encore_regle(self):
        e = self.demander({'salon-test.ca': PID})
        self.assertEqual(e['ip'], IP)
        self.assertEqual(e['domaines']['salon-test.ca']['etat'], 'dns_attente')
        self.assertIsNone(self.vhost('salon-test.ca'))
        self.assertFalse(any(c[0] == 'certbot' for c in self.cmds))

    def test_en_ligne_avec_www(self):
        self.dns = {'salon-test.ca': [IP], 'www.salon-test.ca': [IP]}
        e = self.demander({'salon-test.ca': PID})['domaines']['salon-test.ca']
        self.assertEqual(e['etat'], 'en_ligne', e)
        self.assertEqual(e['noms'], ['salon-test.ca', 'www.salon-test.ca'])
        v = self.vhost('salon-test.ca')
        self.assertIn('proxy_pass http://unix:/run/mondev-production/prod.sock:/a/%s/;' % PID, v)
        self.assertIn('proxy_set_header X-Mondev-Domaine 1;', v)
        self.assertIn('proxy_cookie_path /a/%s/ /;' % PID, v)
        self.assertIn('server_name salon-test.ca www.salon-test.ca;', v)
        cert = [c for c in self.cmds if c[0] == 'certbot'][0]
        self.assertIn('--webroot', cert)
        self.assertEqual([cert[i + 1] for i, x in enumerate(cert) if x == '-d'], ['salon-test.ca', 'www.salon-test.ca'])

    def test_www_ailleurs_ignore(self):
        self.dns = {'salon-test.ca': [IP], 'www.salon-test.ca': ['198.51.100.7']}
        e = self.demander({'salon-test.ca': PID})['domaines']['salon-test.ca']
        self.assertEqual(e['noms'], ['salon-test.ca'])

    def test_noms_invalides_ou_reserves_refuses_sans_commande(self):
        # Site du VPS (mondev.z12.agency) : protégé parce qu'un autre vhost le sert ; racine z12.agency : réservée.
        with open(os.path.join(self.m.SITES, 'mondev.z12.agency'), 'w') as f:
            f.write('server { server_name mondev.z12.agency; }')
        for d in ('salon test.ca', 'x.ca;rm', 'api.z12labs.cloud', 'neuf.z12labs.cloud', 'mondev.z12.agency', 'z12labs.cloud', 'z12.agency'):
            self.cmds.clear()
            self.dns = {d: [IP]}
            e = self.demander({d: PID})['domaines'][d]
            self.assertEqual(e['etat'], 'erreur', d)
            self.assertEqual(self.cmds, [], d)
        e = self.demander({'salon-test.ca': 'p-../../etc'})['domaines']['salon-test.ca']
        self.assertEqual(e['etat'], 'erreur')

    def test_sous_domaine_libre_du_proprietaire_permis(self):
        self.dns = {'test.z12.agency': [IP]}
        e = self.demander({'test.z12.agency': PID})['domaines']['test.z12.agency']
        self.assertEqual(e['etat'], 'en_ligne', e)

    def test_nom_d_un_autre_site_du_serveur_refuse(self):
        with open(os.path.join(self.m.SITES, 'boussole'), 'w') as f:
            f.write('server { server_name pm.client.ca boussole.client.ca; }')
        self.dns = {'pm.client.ca': [IP]}
        e = self.demander({'pm.client.ca': PID})['domaines']['pm.client.ca']
        self.assertEqual(e['etat'], 'erreur')
        self.assertIn('déjà utilisé', e['message'])

    def test_certificat_refuse(self):
        self.dns = {'salon-test.ca': [IP]}
        self.certbot_ok = False
        e = self.demander({'salon-test.ca': PID})['domaines']['salon-test.ca']
        self.assertEqual(e['etat'], 'certificat_echec')
        self.assertIn('Challenge failed', e['message'])
        self.assertNotIn('listen 443', self.vhost('salon-test.ca') or '')

    def test_nginx_refuse_la_configuration_rien_ne_reste(self):
        self.dns = {'salon-test.ca': [IP]}
        self.nginx_ok = False
        e = self.demander({'salon-test.ca': PID})['domaines']['salon-test.ca']
        self.assertEqual(e['etat'], 'erreur')
        self.assertIsNone(self.vhost('salon-test.ca'))
        self.assertFalse(any(c[:2] == ['systemctl', 'reload'] for c in self.cmds))

    def test_site_qui_ne_repond_pas(self):
        self.dns = {'salon-test.ca': [IP]}
        self.code = None
        e = self.demander({'salon-test.ca': PID})['domaines']['salon-test.ca']
        self.assertEqual(e['etat'], 'erreur')
        self.assertIn('ne répond pas', e['message'])

    def test_domaine_retire_perd_son_vhost(self):
        self.dns = {'salon-test.ca': [IP]}
        self.demander({'salon-test.ca': PID})
        self.assertIsNotNone(self.vhost('salon-test.ca'))
        e = self.demander({})
        self.assertEqual(e['domaines'], {})
        self.assertIsNone(self.vhost('salon-test.ca'))

    def test_ip_seule(self):
        self.m.main(['--ip'])
        with open(self.m.ETAT) as f:
            self.assertEqual(json.load(f)['ip'], IP)
        self.assertEqual(self.cmds, [])


if __name__ == '__main__':
    unittest.main()
