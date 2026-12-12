#!/bin/sh
# ops/deploy.sh - copie un checkout Git vers les emplacements du VPS (voir docs/DEPLOIEMENT.md)
# usage : deploy.sh <checkout>            deploie, recharge nginx, redemarre mondev-api
#         deploy.sh <checkout> --check    liste les ecarts, n'ecrit rien
#         DESTDIR=/tmp/x deploy.sh <checkout>  installe sous /tmp/x, ne touche pas aux services
set -eu
S=${1:?usage: deploy.sh <checkout> [--check]}
MODE=${2:-}
D=${DESTDIR:-}
if [ ! -d "$S/apps/server" ] || [ ! -d "$S/ops" ]; then echo "checkout invalide : $S" >&2; exit 1; fi
BK=/srv/mondev-work/backups/deploy-$(date +%Y%m%d-%H%M%S)
N=0

put() { # put <source> <cible> [droits si nouveau fichier]
  t=$(readlink -f "$D$2" 2>/dev/null || echo "$D$2")
  if [ -e "$t" ] && cmp -s "$1" "$t"; then return 0; fi
  N=$((N+1))
  if [ "$MODE" = --check ]; then echo "ecart : $t"; return 0; fi
  if [ -e "$t" ]; then
    mkdir -p "$BK"; cp -a "$t" "$BK/$(echo "$t" | tr / _)"
    u=$(stat -c %u "$t"); g=$(stat -c %g "$t"); m=$(stat -c %a "$t")
  else u=0; g=0; m=${3:-644}; fi
  install -D -o "$u" -g "$g" -m "$m" "$1" "$t"
  echo "maj   : $t"
}

for f in server.cjs roles.js roles-cli.cjs; do put "$S/apps/server/$f" "/opt/mondev-api/$f"; done
put "$S/apps/server/mondev-api.service" /etc/systemd/system/mondev-api.service
for f in "$S"/apps/web/*; do
  if [ -f "$f" ]; then put "$f" "/var/www/mondev-site/$(basename "$f")"; fi
done
put "$S/ops/nginx/mondev.z12.agency" /etc/nginx/sites-enabled/mondev.z12.agency
for f in "$S"/ops/mondev-*; do
  n=$(basename "$f")
  if [ "$n" = mondev-credit-gate ]; then d=/usr/local/bin; else d=/usr/local/sbin; fi
  put "$f" "$d/$n" 755
done
put "$S/ops/orch/claude-wrapper" /home/orch-exec/claude-wrapper 755
put "$S/ops/orch/codex-wrapper"  /home/orch-exec/codex-wrapper 755
put "$S/ops/orch/claudex-run"    /home/orch-exec/bin/claudex-run 755
for f in $(cd "$S/ops/lib" && find . -type f ! -path "*/__pycache__/*" ! -name "*.pyc" | sort); do
  f=${f#./}
  put "$S/ops/lib/$f" "/usr/local/lib/mondev/$f"
done

put "$S/ops/systemd/mondev-conso.service" /etc/systemd/system/mondev-conso.service
put "$S/ops/systemd/mondev-conso.timer" /etc/systemd/system/mondev-conso.timer
for f in package.json package-lock.json; do put "$S/ops/conso/$f" "/opt/mondev-conso/$f"; done

put "$S/ops/systemd/mondev-cloudcli.service" /etc/systemd/system/mondev-cloudcli.service
put "$S/ops/cloudcli/cloudcli.env" /etc/mondev/cloudcli.env

if [ "$MODE" = --check ]; then echo "$N ecart(s)"; exit 0; fi
if [ -n "$D" ]; then echo "$N fichier(s) installes sous $D (services non touches)"; exit 0; fi
nginx -t
systemctl reload nginx
systemctl daemon-reload
systemctl restart mondev-api
v=$(/opt/mondev-conso/node_modules/.bin/ccusage --version 2>/dev/null || true)
if [ "$v" != "ccusage $(sed -n 's/.*"ccusage": "\(.*\)".*/\1/p' "$S/ops/conso/package.json")" ]; then
  (cd /opt/mondev-conso && npm ci --ignore-scripts --no-audit --no-fund --omit=dev >/dev/null) || echo "ATTENTION : installation de ccusage impossible" >&2
fi
systemctl enable --now mondev-conso.timer >/dev/null 2>&1 || echo "ATTENTION : minuterie mondev-conso non activee" >&2
sleep 2
systemctl is-active mondev-api
c=$(curl -s -o /dev/null -w "%{http_code}" --unix-socket /run/mondev-api/api.sock http://localhost/api/settings/roles)
if [ "$c" != 200 ]; then echo "ECHEC : API repond $c (sauvegarde : $BK)" >&2; exit 1; fi
echo "API OK (200)"
echo "Deploye : $N fichier(s) mis a jour"
if [ "$N" -gt 0 ]; then echo "Sauvegarde : $BK"; fi
