# COMPLIANCE — conformité des abonnements (cahier A1)

Relevé : 25 novembre 2026, d'après la documentation officielle. Ces politiques changent (exemple : un crédit séparé pour `claude -p` a été annoncé pour le 15 juin 2026, puis suspendu). **À revérifier juste avant M1 et à chaque mise à jour des CLI.**

## Statut global : `NOT_VERIFIED`

Ce n'est **pas** `BLOCKED_SUBSCRIPTION_COMPLIANCE` : aucune interdiction avérée de ton usage personnel n'a été trouvée. Mais aucune page officielle ne couvre explicitement « mon propre outil web qui pilote mes deux CLI sur mon VPS » : la conformité n'est donc pas établie.

## Constats par critère

| Critère | Claude Code (Pro/Max) | Codex CLI (ChatGPT Plus) | Statut |
|---|---|---|---|
| Usage avec abonnement personnel | Autorisé : l'utilisateur peut se connecter au binaire **non modifié** avec son propre abonnement, y compris sur une plateforme qui l'héberge | Autorisé : « Sign in with ChatGPT » est la voie par défaut du CLI | COMPLIANT |
| Exécution sur VPS | Couvert par le point précédent (binaire non modifié, abonnement de l'utilisateur) | Voie documentée pour « runners de confiance » ; à n'utiliser que sur des dépôts privés | COMPLIANT sous conditions |
| Exécution non interactive | `claude -p` existe. Un crédit séparé annoncé pour le 15 juin 2026 a été **suspendu** : l'usage compte toujours dans les limites de l'abonnement. Politique déjà modifiée une fois | `codex exec` réutilise la connexion enregistrée ; la connexion par plan ChatGPT est décrite comme voie « avancée » (l'API est recommandée pour l'automatisation) | NOT_VERIFIED (volume, évolution des règles) |
| Pilotage depuis l'interface Web personnelle | Non couvert pour un usage personnel mono-utilisateur. Interdit aux tiers : offrir une connexion Claude.ai ou router des requêtes via les identifiants d'un abonnement au nom de leurs utilisateurs ; collecter ou stocker des identifiants Claude.ai | Non traité par la documentation | NOT_VERIFIED |
| Gestion des authentifications | Connexion à compléter par le flux officiel d'Anthropic ; le Studio ne doit jamais voir ni stocker de jeton | Connexion par appareil (`codex login --device-auth`, bêta) pour les machines sans navigateur ; `~/.codex/auth.json` se traite comme un mot de passe | À éprouver en M1 |
| Quotas | Limites d'abonnement partagées avec l'usage interactif ; exposition par le CLI inconnue | Limites de débit du plan ChatGPT ; exposition par le CLI inconnue | NOT_VERIFIED |
| Absence de facturation API | Aucun frais de dépassement décrit pour `claude -p` avec connexion par plan ; une clé API dans l'environnement ouvre une autre voie de facturation | Une clé API (`CODEX_API_KEY`) bascule sur la tarification API | À tester en M1 (test 8) |
| Restrictions pour intégrations tierces | Voir « Pilotage » : la règle vise les développeurs qui offrent un produit à d'autres utilisateurs | Non traité | NOT_VERIFIED |

## Voie conforme proposée (contraintes de conception)

| Problème | Action | Bénéfice |
|---|---|---|
| Le Studio pourrait collecter ou relayer des identifiants | Le Studio ne touche jamais aux connexions : Zaki se connecte lui-même dans les CLI de l'env. 2 ; l'API n'expose aucun jeton | Respect de la règle sur la collecte d'identifiants |
| Binaire modifié ou contourné | Utiliser Claude Code et Codex tels que publiés, sans patch ni wrapper d'authentification | Reste dans le cadre « binaire non modifié » |
| Usage partagé | Un seul propriétaire, aucun autre utilisateur, aucun partage de session | Reste un usage personnel et individuel |
| Facturation involontaire | Aucune clé API dans l'environnement des CLI ; vérifier que l'usage payant supplémentaire du compte est désactivé ; contrôle avant/après chaque test | Zéro facturation non autorisée |
| Exposition de Codex | Connexion ChatGPT seulement sur dépôts privés, jamais sur un dépôt public | Respect de l'avertissement officiel |
| Zone grise sur le pilotage par interface web | Demander une confirmation écrite à Anthropic (la documentation renvoie au contact commercial) et vérifier les conditions d'OpenAI avant M1 | Décision documentée au lieu d'une hypothèse |
| Si Anthropic refuse | Alternative à qualifier : piloter ta propre session Claude Code via la fonction officielle de contrôle à distance (utilisable depuis une tablette), et garder Codex en exécution non interactive | Conserve les abonnements sans contournement |

## Sources officielles

- Claude Code, conformité et usage : https://code.claude.com/docs/en/legal-and-compliance
- Claude, Agent SDK et `claude -p` avec un plan : https://support.claude.com/articles/15036540
- Codex, authentification : https://learn.chatgpt.com/docs/auth (ex-developers.openai.com/codex/auth)
- Codex, mode non interactif : https://learn.chatgpt.com/docs/non-interactive-mode.md
- Dépôts : https://github.com/openai/codex , https://github.com/anthropics/claude-code
