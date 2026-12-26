import shutil
import subprocess
import unittest
from pathlib import Path

OPS = Path(__file__).resolve().parents[1]


class Needrestart(unittest.TestCase):
    """Une mise à jour automatique ne relance pas mondev-turn (construction coupée le 26 déc. 2026)."""

    def test_deploye_dans_conf_d(self):
        self.assertIn('put "$S/ops/needrestart/mondev.conf" /etc/needrestart/conf.d/mondev.conf',
                      (OPS / 'deploy.sh').read_text(encoding='utf-8'))

    @unittest.skipUnless(shutil.which('perl'), 'perl absent')
    def test_seul_mondev_turn_est_exclu(self):
        code = ('our %nrconf = (override_rc => {}); eval do { local (@ARGV, $/) = ($ARGV[0]); <> }; die $@ if $@;'
                'for my $s (qw(mondev-turn.service mondev-api.service mondev-turn2.service nginx.service)) {'
                ' my @r = grep { $s =~ /$_/ } keys %{$nrconf{override_rc}};'
                ' print "$s=", (@r ? $nrconf{override_rc}{$r[0]} : "relance"), "\\n"; }')
        out = subprocess.run(['perl', '-e', code, str(OPS / 'needrestart' / 'mondev.conf')],
                             capture_output=True, text=True, check=True).stdout.split()
        self.assertEqual(out, ['mondev-turn.service=0', 'mondev-api.service=relance',
                               'mondev-turn2.service=relance', 'nginx.service=relance'])


if __name__ == '__main__':
    unittest.main()
