# Fichiers sensibles et relecture du diff

Deux contrôles ajoutés après chaque construction. Aucun des deux ne bloque la livraison.

## Fichiers sensibles : avertissement, l'utilisateur décide

Avant et après chaque tour du constructeur, `mondev-turn` relève les fichiers sensibles du projet (lus par `orch-exec`, jamais par root) :

- **secrets et clés** : `.env`, `.env.*` (sauf `.example`, `.sample`, `.template`, `.dist`), `*.pem`, `*.key`, `*.p12`, `*.pfx`, `id_rsa`, `.npmrc`, `.netrc`, `credentials*`, `secret*`, `service-account*.json`… ;
- **configuration de déploiement** : `Dockerfile*`, `docker-compose*.yml`, `.github/workflows/*`, `vercel.json`, `netlify.toml`, `fly.toml`, `Procfile`, `nginx*.conf`, `*.service`, `deploy*.sh`, `.htaccess`…

Les fichiers ignorés par Git (un `.env` par exemple) sont compris. `node_modules` et `.git` sont sautés.

Si un tour réussi ajoute, modifie ou supprime un de ces fichiers, la construction continue normalement. La carte du projet affiche un avertissement avec la liste et deux boutons :

- **Accepter les fichiers sensibles** : rien ne change, la décision est notée.
- **Refuser et remettre l'état d'avant** : chaque fichier revient à son contenu d'avant le tour (un fichier ajouté est supprimé), puis un commit « Fichiers sensibles : changements refusés par l'utilisateur » est créé. Un fichier modifié depuis l'avertissement, ou plus gros que 256 Ko, n'est pas touché et il est signalé. Les preuves ne sont pas repassées.

Le contenu d'avant est gardé dans `/var/lib/mondev-turns/sensibles/<projet>.json` (dossier 0700, fichier 0600, root seulement). Il n'est jamais écrit dans `turns.json` ni montré par l'API, qui ne voit que les chemins.

Si un nouveau tour arrive avant la décision, l'état de référence reste celui d'avant le premier tour.

Le contrôle `secrets` du banc de preuves existait avant et reste tel quel : il arrête la construction quand une valeur secrète est écrite en clair.

Routes : `POST /api/turns/<projet>/sensibles/accepter` et `POST /api/turns/<projet>/sensibles/refuser` (socket d'écriture seulement).

## Relecture du diff par l'auditeur

Après une construction complète réussie, l'auditeur, c'est-à-dire le fournisseur opposé au constructeur (ChatGPT/Codex quand Claude construit, et l'inverse), relit lui-même le diff. Mon Dev lance le mode `inspect` du runner Claudex Loop avec `--base` sur le commit d'avant le tour : l'auditeur reçoit le plan, le manifeste et le diff complet, et lit les fichiers du dépôt en lecture seule.

Le rapport du constructeur ne lui est jamais transmis. Une consigne de l'hôte le rappelle : juger uniquement d'après le diff et les fichiers.

Le verdict (APPROVED, REVISE ou BLOCKED) et les remarques s'affichent sur la carte. C'est un avis : la solution reste construite. La relecture n'est pas lancée si les appels au modèle sont fermés, si le crédit de l'auditeur est épuisé ou s'il reste moins de deux minutes dans le budget du service. Le bouton **Relancer la relecture du diff** la relance (`POST /api/turns/<projet>/relecture`).

Durée maximale : 15 minutes, prise dans le budget du service `mondev-turn`.
