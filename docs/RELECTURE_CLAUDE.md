# Relecture des pull requests par Claude

Le workflow `.github/workflows/claude-review.yml` lance [claude-code-action](https://github.com/anthropics/claude-code-action) (`@v1`) sur chaque pull request ouverte ou mise à jour. Claude laisse des commentaires en ligne et un commentaire de synthèse, en français, au format Problème, Action, Bénéfice.

Il utilise l'abonnement Claude (Max) de Zaki, sans clé d'API. Tant que le secret n'existe pas, l'étape est sautée et la CI reste verte.

## Mise en place (à faire par Zaki, une fois)

1. Installer l'application GitHub Claude sur le dépôt `zakibelm/Mon-Dev-Z12-` : https://github.com/apps/claude
2. Sur son ordinateur, avec Claude Code connecté au compte Max : `claude setup-token`. La commande affiche un jeton.
3. Dans le dépôt : Settings > Secrets and variables > Actions > New repository secret. Nom : `CLAUDE_CODE_OAUTH_TOKEN`, valeur : le jeton.

Le jeton n'est jamais écrit dans le dépôt ni dans un rapport.

## Limites

- Les pull requests venant d'un fork ne sont pas relues (pas de secret pour elles).
- Chaque relecture consomme l'abonnement, comme un tour Claude Code.
- Comparaison avec CodeRabbit : une fois CodeRabbit installé par Zaki, ouvrir une même pull request et comparer les deux relectures.
