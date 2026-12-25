# Deploiement - mondev.z12.agency

Ce depot est la source de verite de ce qui tourne sur le VPS Hostinger.
Etat verifie le 2026-12-12 : chaque fichier ci-dessous etait identique entre le VPS et la branche `vps-snapshot-2026-12-12`, devenue `main`.

## Correspondance depot -> VPS

| Dans le depot | Sur le VPS |
|---|---|
| `apps/server/server.cjs`, `roles.js`, `roles-cli.cjs` | `/opt/mondev-api/` |
| `apps/server/mondev-api.service` | `/etc/systemd/system/mondev-api.service` |
| `apps/web/` (`index.html`, `atelier.js`, `roles.js`, `healthz`) | `/var/www/mondev-site/` |
| `ops/nginx/mondev.z12.agency` | `/etc/nginx/sites-available/mondev.z12.agency` (lien depuis `sites-enabled/`) |
| `ops/mondev-*` | `/usr/local/sbin/` (sauf `mondev-credit-gate` : `/usr/local/bin/`) |
| `ops/orch/claude-wrapper`, `codex-wrapper` | `/home/orch-exec/` |
| `ops/orch/claudex-run` | `/home/orch-exec/bin/claudex-run` |
| `ops/lib/` (dont `spec_kit.py`, `regles_juge.py`, `testeur-gabarit.txt`) | `/usr/local/lib/mondev/` |
| `ops/systemd/mondev-conso.service`, `.timer` | `/etc/systemd/system/` (minuterie activée par le script) |
| `ops/conso/package.json`, `package-lock.json` | `/opt/mondev-conso/` (ccusage installé par `npm ci`) |
| `ops/systemd/mondev-cloudcli.service`, `ops/cloudcli/cloudcli.env` | `/etc/systemd/system/`, `/etc/mondev/` (non démarré ; voir `docs/CLAUDE_CODE_UI.md`) |
| `apps/prototype/server.cjs`, `apps/prototype/relais.cjs` | `/opt/mondev-prototype/` (service `mondev-prototype`, prototypes vivants) |
| `ops/systemd/mondev-prototype.service`, `ops/systemd/mondev-api.service.d/prototype.conf` | `/etc/systemd/system/` (activé et redémarré par le script) |
| `ops/nginx/prototype.z12labs.cloud` | `/etc/nginx/sites-enabled/` (seulement si le certificat existe) |
| `ops/browser/package.json`, `package-lock.json` | `/opt/mondev-browser/` (playwright-core + chromium-headless-shell, navigateur du banc) |

## Hors de Git

- Base Postgres : sauvegardee par `mondev-pg-backup`.
- Copies `*.avant-*` et dossier `apercus/` : ignores (voir `.gitignore`).
- Secrets (`.env`, cles) : jamais dans le depot, qui est public.

## Procedure

1. Modifier dans Git, pousser sur `main`.
2. Sur le VPS (root) : `cd /srv/mondev-work/deploy && git pull --ff-only && sh ops/deploy.sh .`
3. Le script verifie lui-meme : `nginx -t`, service actif, et `GET /api/settings/roles` = 200 via `/run/mondev-api/api.sock` (`/healthz` public repond 401 : le site est sous auth_basic).

`ops/deploy.sh` (copie vers les emplacements ci-dessus, sauvegarde avant remplacement dans `/srv/mondev-work/backups/`, garde proprietaire et droits, suit le lien nginx) . Options : `--check` (liste les ecarts sans ecrire), `DESTDIR=/tmp/x` (installation a blanc). Teste le 2026-12-12 : 0 ecart, 23 fichiers en installation a blanc, deploiement reel OK.

## Prototypes vivants (prototype.z12labs.cloud)

Un projet Full stack est servi en vrai (interface + back-end + base SQLite) sous `https://prototype.z12labs.cloud/p/<projet>/<jeton>/`.
Le back-end du projet tourne dans bwrap sans aucun réseau (ni Internet, ni services locaux du VPS) : `relais.cjs`, lancé dans le bac à sable, expose son port sur un socket Unix que seul le service prototype joint.
Le jeton (HMAC de `/etc/mondev/prototype.key`, créée par le script, jamais affichée) rend le lien secret : il se partage avec un client, sans mot de passe.
Chaque back-end tourne dans bwrap (seuls `/usr`, le relais, la copie du projet, son dossier `data` et le dossier du socket sont visibles) ; au plus 3 à la fois, arrêtés après 15 min d'inactivité.

Première installation : obtenir le certificat (`certbot certonly --nginx -d prototype.z12labs.cloud`), puis relancer `sh ops/deploy.sh .` qui installe alors le site nginx.
Le navigateur du banc (preuve « interface » du Full stack) est installé par le script dans `/opt/mondev-browser` ; tant qu'il manque, cette preuve est en erreur, jamais réussie.

## Clones sur le VPS

- `/srv/mondev-work/deploy` (root, branche `main`) : sert uniquement au deploiement. Aucune modification locale.
- `/srv/mondev-work/mon-dev-z12` (orch-exec) : copie de travail des agents, utilisee par `mondev-turn`. Ne pas deployer depuis celle-ci.

## Regle

Plus aucune modification a la main sur le VPS. En cas d'urgence, reporter la correction dans Git le jour meme.
