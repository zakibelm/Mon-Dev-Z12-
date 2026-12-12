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
| `ops/lib/` (dont `spec_kit.py`, `testeur-gabarit.txt`) | `/usr/local/lib/mondev/` |
| `ops/systemd/mondev-conso.service`, `.timer` | `/etc/systemd/system/` (minuterie activée par le script) |
| `ops/conso/package.json`, `package-lock.json` | `/opt/mondev-conso/` (ccusage installé par `npm ci`) |
| `ops/systemd/mondev-cloudcli.service`, `ops/cloudcli/cloudcli.env` | `/etc/systemd/system/`, `/etc/mondev/` (non démarré ; voir `docs/CLAUDE_CODE_UI.md`) |

## Hors de Git

- Base Postgres : sauvegardee par `mondev-pg-backup`.
- Copies `*.avant-*` et dossier `apercus/` : ignores (voir `.gitignore`).
- Secrets (`.env`, cles) : jamais dans le depot, qui est public.

## Procedure

1. Modifier dans Git, pousser sur `main`.
2. Sur le VPS (root) : `cd /srv/mondev-work/deploy && git pull --ff-only && sh ops/deploy.sh .`
3. Le script verifie lui-meme : `nginx -t`, service actif, et `GET /api/settings/roles` = 200 via `/run/mondev-api/api.sock` (`/healthz` public repond 401 : le site est sous auth_basic).

`ops/deploy.sh` (copie vers les emplacements ci-dessus, sauvegarde avant remplacement dans `/srv/mondev-work/backups/`, garde proprietaire et droits, suit le lien nginx) . Options : `--check` (liste les ecarts sans ecrire), `DESTDIR=/tmp/x` (installation a blanc). Teste le 2026-12-12 : 0 ecart, 23 fichiers en installation a blanc, deploiement reel OK.

## Clones sur le VPS

- `/srv/mondev-work/deploy` (root, branche `main`) : sert uniquement au deploiement. Aucune modification locale.
- `/srv/mondev-work/mon-dev-z12` (orch-exec) : copie de travail des agents, utilisee par `mondev-turn`. Ne pas deployer depuis celle-ci.

## Regle

Plus aucune modification a la main sur le VPS. En cas d'urgence, reporter la correction dans Git le jour meme.
