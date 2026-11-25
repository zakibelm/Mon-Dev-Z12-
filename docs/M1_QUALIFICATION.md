# M1_QUALIFICATION — procédure de qualification réelle des deux CLI

**Statut : préparation seulement. Aucun test n'a été exécuté.** L'exécution exige l'autorisation du propriétaire et la satisfaction des critères M0 (voir `PROJECT_HANDOFF.md`). Un test n'est déclaré réussi qu'après exécution réelle, preuve à l'appui. Les tests simulés ne comptent pas.

## Pré-requis

- Autorisation écrite du propriétaire pour lancer M1.
- `COMPLIANCE.md` relu et revérifié le jour de l'exécution.
- VPS prêt, utilisateur système dédié aux CLI (env. 2), aucune clé API dans l'environnement (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `CODEX_API_KEY` absentes).
- Dépôt de test **privé et jetable**, sans donnée sensible.
- Relevé préalable de l'usage et de la facturation des deux comptes (pour le test 8).

## Les 10 tests

| # | Test | Procédure | Critère de réussite | Preuve à conserver | Statut |
|---|---|---|---|---|---|
| 1 | Authentification Claude Code | `claude --version`, connexion par le propriétaire (flux officiel), `claude auth status` | Connecté avec l'abonnement, pas une clé API | Sortie expurgée | NON EXÉCUTÉ |
| 2 | Authentification Codex CLI | `codex --version`, `codex login --device-auth`, `codex login status` | Connecté avec le plan ChatGPT, pas une clé API | Sortie expurgée | NON EXÉCUTÉ |
| 3 | Exécution réelle Claude | Tâche triviale en lecture seule, en mode non interactif | Réponse obtenue ; usage visible dans l'abonnement | Journal, relevé d'usage | NON EXÉCUTÉ |
| 4 | Exécution réelle Codex | Même tâche avec `codex exec` | Réponse obtenue ; limites ChatGPT, aucun coût API | Journal, relevé d'usage | NON EXÉCUTÉ |
| 5 | Claude exécuteur, Codex auditeur | Boucle Claudex Loop (`builder=claude`) sur un petit brief | `PLAN.md`, revue du plan par Codex, inspection finale par Codex, `PLAN-REVIEW-LOG.md` avec modèles demandés et observés | Journal complet | NON EXÉCUTÉ |
| 6 | Codex exécuteur, Claude auditeur | Même boucle avec `builder=codex` | Mêmes critères, rôles inversés ; révision Claude en lecture seule | Journal complet | NON EXÉCUTÉ |
| 7 | Audit contradictoire hors code | Soumettre une décision de structure ou de nommage à l'autre fournisseur | Objection documentée ; issue retenir / améliorer / remplacer / rejeter, justifiée | Échange et décision | NON EXÉCUTÉ |
| 8 | Aucune facturation API non autorisée | Comparer facturation et usage avant/après les tests 3 à 7 ; vérifier l'absence de clés | Zéro frais ; aucun appel sur voie API | Relevés avant/après | NON EXÉCUTÉ |
| 9 | Interruptions | Interrompre un CLI en cours de tâche, puis relancer | Reprise au dernier état valide, aucune action externe incertaine rejouée | Journal, état avant/après | NON EXÉCUTÉ |
| 10 | Quotas | Observer ce que chaque CLI expose ; ne **pas** épuiser volontairement l'abonnement | Données de quota exposées, ou noté « inconnu » (cahier §4.8) ; comportement de suspension défini | Relevé de ce qui est exposé | NON EXÉCUTÉ |

## Workflows complémentaires (après les tests 1 à 10)

| # | Test | Procédure | Critère de réussite | Statut |
|---|---|---|---|---|
| 11 | Workflow frontend avec Assistant Frontend | Petit brief d'interface : Claude exécute avec Assistant Frontend dans son environnement natif, Codex audite les propositions avant, puis le livrable après | Audit décisionnel et audit d'exécution documentés ; contrôles d'Assistant Frontend réussis ; objections traitées | NON EXÉCUTÉ |
| 12 | Workflow backend | Petit brief (API + base de données) : Codex exécute, Claude audite, puis rôles inversés sur une seconde phase | Code qui s'exécute, tests réussis, défauts classés (critique, significatif, mineur), preuves conservées | NON EXÉCUTÉ |

Ordre : 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 (en continu) → 9 → 10 → 11 → 12. Pas de construction du Studio avant que ces preuves démontrent la viabilité du moteur.

## Arrêts immédiats

- Tout signe de facturation API ou de dépassement payant : arrêt, rien n'est relancé.
- Message d'usage non autorisé d'un fournisseur : arrêt, statut `BLOCKED_SUBSCRIPTION_COMPLIANCE`, sans contournement.
- Authentification expirée : demander la reconnexion au propriétaire.

## Après les 10 tests

Mettre à jour `COMPLIANCE.md` (statut par critère), `PLAN-REVIEW-LOG.md` (revue indépendante des livrables M0 par Codex, objections, corrections, décisions) et `DECISIONS.md` (D6 : stack, tranchée par les résultats).
