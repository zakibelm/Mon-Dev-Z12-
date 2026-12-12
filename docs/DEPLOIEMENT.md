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

## Hors de Git

- Base Postgres : sauvegardee par `mondev-pg-backup`.
- Copies `*.avant-*` et dossier `apercus/` : ignores (voir `.gitignore`).
- Secrets (`.env`, cles) : jamais dans le depot, qui est public.

## Procedure

1. Modifier dans Git, pousser sur `main`.
2. Sur le VPS : `git pull`, puis `sh ops/deploy.sh <checkout>`.
3. Verifier : `systemctl is-active mondev-api` et https://mondev.z12.agency/healthz

`ops/deploy.sh` (copie vers les emplacements ci-dessus, sauvegarde avant remplacement dans `/srv/mondev-work/backups/`, garde proprietaire et droits, suit le lien nginx) : **pas encore ajoute ni teste**.

## Regle

Plus aucune modification a la main sur le VPS. En cas d'urgence, reporter la correction dans Git le jour meme.
