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
# Fichiers nginx remplaces ou crees par ce deploiement : remis en etat si nginx -t refuse (jamais de
# configuration cassee laissee sur le disque, 23 dec. 2026).
NGX=$(mktemp)

put() { # put <source> <cible> [droits si nouveau fichier]
  t=$(readlink -f "$D$2" 2>/dev/null || echo "$D$2")
  if [ -e "$t" ] && cmp -s "$1" "$t"; then return 0; fi
  N=$((N+1))
  if [ "$MODE" = --check ]; then echo "ecart : $t"; return 0; fi
  if [ -e "$t" ]; then
    mkdir -p "$BK"; cp -a "$t" "$BK/$(echo "$t" | tr / _)"
    u=$(stat -c %u "$t"); g=$(stat -c %g "$t"); m=$(stat -c %a "$t")
  else u=0; g=0; m=${3:-644}; fi
  case "$t" in "$D"/etc/nginx/*)
    if [ -e "$BK/$(echo "$t" | tr / _)" ]; then echo "$t|$BK/$(echo "$t" | tr / _)" >> "$NGX"; else echo "$t|-" >> "$NGX"; fi ;;
  esac
  install -D -o "$u" -g "$g" -m "$m" "$1" "$t"
  echo "maj   : $t"
}

for f in server.cjs roles.js roles-cli.cjs publication.cjs n8n.cjs prototypes.cjs historique.cjs; do put "$S/apps/server/$f" "/opt/mondev-api/$f"; done
put "$S/apps/server/mondev-api.service" /etc/systemd/system/mondev-api.service
# Version des scripts = commit déployé : le navigateur recharge les scripts après chaque déploiement.
REV=$(git -C "$S" rev-parse --short HEAD 2>/dev/null || date +%s)
WEBTMP=$(mktemp -d); trap 'rm -rf "$WEBTMP"' EXIT
for f in "$S"/apps/web/*; do
  [ -f "$f" ] || continue
  b=$(basename "$f")
  if [ "$b" = index.html ]; then sed -E "s/\.(js|css)\?v=[0-9A-Za-z]+/.\1?v=$REV/g" "$f" > "$WEBTMP/index.html"; put "$WEBTMP/index.html" "/var/www/mondev-site/index.html"
  else put "$f" "/var/www/mondev-site/$b"; fi
done
# Interface C : bibliotheques de mouvement (GSAP) et polices locales (IBM Plex).
for sd in vendor polices; do
  for f in "$S"/apps/web/$sd/*; do
    if [ -f "$f" ]; then put "$f" "/var/www/mondev-site/$sd/$(basename "$f")"; fi
  done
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

# Mises a jour automatiques du systeme : ne pas couper une construction en cours.
put "$S/ops/needrestart/mondev.conf" /etc/needrestart/conf.d/mondev.conf

put "$S/ops/systemd/mondev-cloudcli.service" /etc/systemd/system/mondev-cloudcli.service
put "$S/ops/cloudcli/cloudcli.env" /etc/mondev/cloudcli.env

# Prototype vivant (prototype.z12labs.cloud) et navigateur du banc (preuve interface)
put "$S/apps/prototype/server.cjs" /opt/mondev-prototype/server.cjs
put "$S/apps/prototype/relais.cjs" /opt/mondev-prototype/relais.cjs
put "$S/apps/prototype/suivi.cjs" /opt/mondev-prototype/suivi.cjs
put "$S/apps/prototype/cartes.cjs" /opt/mondev-prototype/cartes.cjs
put "$S/ops/systemd/mondev-prototype.service" /etc/systemd/system/mondev-prototype.service
put "$S/ops/systemd/mondev-api.service.d/prototype.conf" /etc/systemd/system/mondev-api.service.d/prototype.conf
put "$S/ops/systemd/mondev-api.service.d/publication.conf" /etc/systemd/system/mondev-api.service.d/publication.conf
# Back-ends de production (api.z12labs.cloud) : meme programme que le prototype, mode production.
put "$S/ops/systemd/mondev-production.service" /etc/systemd/system/mondev-production.service
# Domaines des clients (production sur le domaine du client) : réconciliateur root déclenché par mondev-api.
put "$S/ops/systemd/mondev-domaines.service" /etc/systemd/system/mondev-domaines.service
put "$S/ops/systemd/mondev-domaines.path" /etc/systemd/system/mondev-domaines.path
BR=${MONDEV_BROWSER_DIR:-/opt/mondev-browser}
for f in package.json package-lock.json; do put "$S/ops/browser/$f" "$BR/$f"; done
if [ -f /etc/letsencrypt/live/prototype.z12labs.cloud/fullchain.pem ]; then
  put "$S/ops/nginx/prototype.z12labs.cloud" /etc/nginx/sites-enabled/prototype.z12labs.cloud
else
  echo "ATTENTION : certificat prototype absent, site non installe" >&2
fi

if [ -f /etc/letsencrypt/live/api.z12labs.cloud/fullchain.pem ]; then
  put "$S/ops/nginx/api.z12labs.cloud" /etc/nginx/sites-enabled/api.z12labs.cloud
else
  echo "ATTENTION : certificat api.z12labs.cloud absent, site de production non installe (DNS puis certbot)" >&2
fi

if [ "$MODE" = --check ]; then echo "$N ecart(s)"; exit 0; fi
if [ -n "$D" ]; then echo "$N fichier(s) installes sous $D (services non touches)"; exit 0; fi
# Compte systeme du prototype et cle des liens secrets (jamais affichee).
getent group mondev-proto >/dev/null || groupadd --system mondev-proto
id -u mondev-proto >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin -g mondev-proto mondev-proto
if [ ! -s /etc/mondev/prototype.key ]; then
  install -d -m 755 /etc/mondev
  (umask 077; head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n' > /etc/mondev/prototype.key.tmp)
  chown root:mondev-proto /etc/mondev/prototype.key.tmp
  chmod 0640 /etc/mondev/prototype.key.tmp
  mv /etc/mondev/prototype.key.tmp /etc/mondev/prototype.key
  echo "Cle des prototypes creee : /etc/mondev/prototype.key"
fi
# Etat de publication partage : l'API ecrit, le service de production lit production.json.
install -d -o mondev-api -g mondev-proto -m 2750 /var/lib/mondev-publication
if ! nginx -t; then
  # Remise en etat : anciens fichiers nginx restaures, fichiers nouveaux retires, puis nouveau test.
  while IFS='|' read -r cible ancien; do
    if [ "$ancien" = - ]; then rm -f "$cible"; else cp -a "$ancien" "$cible"; fi
    echo "remis : $cible"
  done < "$NGX"
  if nginx -t; then echo "ECHEC : nginx refuse la nouvelle configuration ; ancienne configuration remise, nginx non recharge, services non redemarres." >&2
  else echo "ECHEC GRAVE : nginx refuse aussi la configuration remise ; ne pas redemarrer nginx, voir $BK" >&2; fi
  rm -f "$NGX"; exit 1
fi
rm -f "$NGX"
systemctl reload nginx
systemctl daemon-reload
systemctl restart mondev-api
systemctl enable --now mondev-domaines.path >/dev/null 2>&1 || echo "ATTENTION : mondev-domaines.path non active" >&2
/usr/local/sbin/mondev-domaines --ip || echo "ATTENTION : adresse du VPS non ecrite" >&2
v=$(/opt/mondev-conso/node_modules/.bin/ccusage --version 2>/dev/null || true)
if [ "$v" != "ccusage $(sed -n 's/.*"ccusage": "\(.*\)".*/\1/p' "$S/ops/conso/package.json")" ]; then
  (cd /opt/mondev-conso && npm ci --ignore-scripts --no-audit --no-fund --omit=dev >/dev/null) || echo "ATTENTION : installation de ccusage impossible" >&2
fi
systemctl enable --now mondev-conso.timer >/dev/null 2>&1 || echo "ATTENTION : minuterie mondev-conso non activee" >&2
# Navigateur du banc : playwright-core a la version figee + chromium-headless-shell.
pw=$(sed -n 's/.*"playwright-core": "\(.*\)".*/\1/p' "$S/ops/browser/package.json")
pv=$(sed -n 's/^  "version": "\(.*\)".*/\1/p' "$BR/node_modules/playwright-core/package.json" 2>/dev/null || true)
if [ "$pv" != "$pw" ] || [ ! -d "$BR/browsers" ]; then
  if (cd "$BR" && npm ci --ignore-scripts --no-audit --no-fund >/dev/null) &&
     PLAYWRIGHT_BROWSERS_PATH="$BR/browsers" "$BR/node_modules/.bin/playwright-core" install --with-deps chromium-headless-shell >/dev/null; then
    chmod -R a+rX "$BR"
    echo "Navigateur du banc installe (playwright-core $pw)"
  else
    echo "ATTENTION : navigateur du banc non installe : la preuve interface restera en erreur" >&2
  fi
fi
systemctl enable mondev-prototype >/dev/null 2>&1 && systemctl restart mondev-prototype || echo "ATTENTION : service mondev-prototype non demarre" >&2
systemctl enable mondev-production >/dev/null 2>&1 && systemctl restart mondev-production || echo "ATTENTION : service mondev-production non demarre" >&2
sleep 2
systemctl is-active mondev-api
c=$(curl -s -o /dev/null -w "%{http_code}" --unix-socket /run/mondev-api/api.sock http://localhost/api/settings/roles)
if [ "$c" != 200 ]; then echo "ECHEC : API repond $c (sauvegarde : $BK)" >&2; exit 1; fi
echo "API OK (200)"
echo "Deploye : $N fichier(s) mis a jour"
if [ "$N" -gt 0 ]; then echo "Sauvegarde : $BK"; fi
