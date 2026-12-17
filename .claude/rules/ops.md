---
paths:
  - "ops/**"
  - "apps/server/**"
---

# Serveur et exploitation

- Production NO-GO : aucun déploiement (`ops/deploy.sh`), aucune modification du VPS sans autorisation explicite.
- Fichiers sensibles (secrets et clés, configuration de déploiement : `*.service`, nginx, sudoers, AppArmor, workflows) : signaler chaque changement, l'utilisateur décide (`docs/FICHIERS_SENSIBLES_ET_RELECTURE.md`). Un secret n'est jamais écrit dans un fichier, un journal ni une réponse de l'API.
- Appels au modèle : seulement avec le feu vert explicite (`/etc/mondev/turns-enabled`), retiré après chaque passage. Jamais de clé d'API.
- Privilèges au plus juste : ce qui peut tourner sous `orch-exec` ne tourne pas sous root.
- Tout script `ops/mondev-*` ou `ops/orch/*` doit passer la vérification de syntaxe de la CI ; toute logique a un test dans `ops/tests/` (Python `unittest` ou `node --test`).
