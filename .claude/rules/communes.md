# Règles communes (Assistant-frontend et Mon-Dev-Z12)

Source unique : `Assistant-frontend-/.claude/rules/communes.md`. Mon-Dev-Z12 en garde une copie identique (`.claude/rules/communes.md`), vérifiée par son test `ops/tests/regles-communes.test.cjs`. Modifier ici d'abord, puis recopier.

## Langue
- Réponses, rapports, commentaires et messages de commit en français.

## Honnêteté des résultats
- Un test non exécuté n'est jamais un test réussi. Chaque contrôle vaut RÉUSSI, ÉCHEC, SANS OBJET (écarté par écrit, avec sa raison) ou INCONNU (pas lancé).
- Ne jamais inventer un résultat, une validation, une authentification ou un échange. Affirmer « vérifié » seulement avec la commande lancée et sa sortie.
- Ne jamais affaiblir un test, une attente ou un seuil pour faire passer un livrable : c'est le livrable qu'on corrige.

## Décisions de l'utilisateur
- L'identité visuelle (palette, typographie, composition, ton) ne se décide jamais seule : proposer, recommander, attendre la validation.
- Toute demande de validation donne une recommandation pour chaque décision.
- Les compromis (défaut accepté, contrôle écarté) restent la décision de l'utilisateur et sont notés.

## Garde-fous et sécurité
- Ne jamais contourner un garde-fou : pas de `--no-verify`, pas de hook désactivé, pas de variable d'échappement posée par l'agent. Un refus explique quoi faire : le suivre.
- Ne jamais lire, afficher ni commiter un secret (`.env`, clés, jetons). Pas de clé d'API ni de dépense non autorisée.
- Pas de push forcé, de déploiement ni de changement de visibilité sans autorisation explicite.

## Façon de travailler
- Réutiliser ce qui existe avant de construire. Ne pas recommencer un travail déjà qualifié.
- Un commit par changement logique ; une amélioration de l'outillage dans un commit séparé.
- S'arrêter sur un blocage critique et le dire, plutôt que de continuer à l'aveugle.
