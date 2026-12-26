# Le constructeur lance les tests du projet (26 décembre 2026)

Décision D21, avec l'accord de Zaki.

- `ops/mondev-essais` : nouvelle commande, sans option, qui réutilise le bac du banc (`proof_driver.run_check`).
- `ops/orch/claude-wrapper` : droit exact ajouté en construction seulement.
- `ops/mondev-turn` : la consigne est transmise à chaque construction et à chaque correction, sans toucher au plan approuvé.

**Contrôles** : essais automatiques RÉUSSIS (refus hors projet, refus de toute option, droit absent hors construction). Le bac réel n'existe pas dans l'espace de développement : essai sur le serveur INCONNU au moment d'écrire ce rapport.
