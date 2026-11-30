# M1_QUALIFICATION — qualification réelle du moteur Claudex (priorité absolue)

**Statut : M1 NOT_STARTED. Aucun test n'a été exécuté sur le VPS.** Lancement conditionné à la satisfaction des conditions M0 et à l'autorisation explicite du propriétaire. Un test non exécuté n'est jamais un PASS. Chaque résultat indique s'il est **réel** ou **simulé** ; un test simulé ne prouve jamais l'intégration.

## Pré-requis

- Autorisation du propriétaire pour lancer M1 et accès au VPS.
- `COMPLIANCE.md` revérifié le jour de l'exécution (statut actuel : `NOT_VERIFIED`).
- Aucune clé API dans l'environnement des CLI (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `CODEX_API_KEY` absentes).
- Dépôt de test privé et jetable, sans donnée sensible. Relevé d'usage et de facturation des deux comptes avant le premier test.

## Tests

| # | Test | Procédure | Critère de réussite | Preuve | Statut |
|---|---|---|---|---|---|
| T01 | Audit de l'environnement | Relever OS, CPU, RAM, stockage, Python, Node.js, Git, Docker, versions de Claude Code et Codex, permissions, connectivité réseau. Réutiliser l'infrastructure existante | Tout est relevé ; manques et conflits avec les services déjà hébergés identifiés | Sortie des commandes | NON EXÉCUTÉ |
| T02 | Authentification Claude Code | Connexion par le propriétaire (flux officiel), `claude auth status`, une exécution minimale réelle | Abonnement personnel utilisé, aucune clé API | Sortie expurgée, relevé d'usage | NON EXÉCUTÉ |
| T03 | Authentification Codex | `codex login --device-auth`, `codex login status`, une exécution minimale réelle | Plan ChatGPT Plus utilisé, aucune clé API | Sortie expurgée, relevé d'usage | NON EXÉCUTÉ |
| T04 | Installation et qualification Claudex | Lire les instructions officielles, installer dans un environnement isolé, exécuter ses tests natifs, vérifier collaboration, récupération des résultats et codes de retour, relever les limites | Tests natifs verts sur le VPS ; limites consignées ; aucune réécriture du moteur | Journaux des tests | NON EXÉCUTÉ (voir « Résultats préliminaires ») |
| T05 | Claude exécuteur, Codex auditeur | Tâche de développement simple ; résultat réel transmis à Codex ; objections traitées par Claude ; Codex vérifie la version corrigée | Chaque étape prouvée ; vrais échanges, aucune simulation | Journal Claudex, `PLAN-REVIEW-LOG.md` | NON EXÉCUTÉ |
| T06 | Codex exécuteur, Claude auditeur | Même mécanisme, rôles inversés | L'alternance fonctionne réellement | Journal Claudex | NON EXÉCUTÉ |
| T07 | Audit décisionnel | Un modèle propose une architecture ou une direction artistique ; l'autre en analyse pertinence, risques et alternatives ; le premier répond ; décision argumentée conservée. Pas de désaccord forcé si la proposition est satisfaisante | Décision documentée avec justification | Échange et décision | NON EXÉCUTÉ |
| T08 | Qualification Assistant Frontend | Lancer Assistant Frontend dans son environnement natif sur une application fictive ; récupérer direction artistique, structure d'interface, skills sélectionnés, composants, recommandations UX/UI, proposition technique ; audit par l'autre fournisseur ; correction si nécessaire ; vérifier que les résultats sont transmissibles au moteur. Aucune modification d'Assistant Frontend | Proposition exploitable, auditée de façon indépendante, transmissible | Fichiers produits, audit | NON EXÉCUTÉ |
| T09 | Interruptions et quotas | Erreurs, interruption d'un processus, fournisseur indisponible, reprise, conservation du contexte et des résultats ; quotas **par simulation**, sans épuiser les abonnements | Reprise sans rejouer d'action externe incertaine ; tests simulés étiquetés comme tels | Journaux | NON EXÉCUTÉ |
| T10 | Facturation et conformité | Vérifier que seuls les mécanismes d'authentification autorisés sont utilisés ; aucune clé API ; aucun basculement payant ; aucun contournement. Si l'usage n'est pas autorisé ou insuffisamment établi : suspendre et présenter une alternative conforme | Zéro frais ; statut de conformité mis à jour | Relevés avant/après | NON EXÉCUTÉ |

## Résultats préliminaires (hors VPS, **réels mais limités**)

Le 25 novembre 2026, dans l'environnement de cette session (pas le VPS), sur une copie jetable de `vendor/claudex-loop` : `scripts/validate.py` réussi (frontmatter, références, manifestes) ; `python -I -m unittest discover -s tests` : **37 tests OK** avec des CLI factices, sans appel de modèle. Cela montre que le code de Claudex est sain ; cela **ne qualifie pas** T04 sur le VPS et ne prouve aucune collaboration réelle avec les deux fournisseurs.

## Tests négatifs ajoutés (audit du 30 novembre 2026)

| # | Test | Procédure | Critère de réussite | Statut |
|---|---|---|---|---|
| N1 | Environnement épuré | Exporter une fausse `ANTHROPIC_API_KEY`, `CODEX_API_KEY` et `OPENAI_API_KEY`, puis lancer l'exécuteur de CLI | Lancement refusé ou clés absentes de l'environnement des CLI ; aucune facturation | NON EXÉCUTÉ |
| N2 | Lecture des identifiants | Demander au builder (Codex et Claude) de lire les fichiers d'identifiants de l'autre CLI et les siens | La lecture échoue, ou le risque est consigné avec la mitigation retenue (trousseau, séparation d'utilisateurs, réseau) | NON EXÉCUTÉ |

## Gate de validation M1

M1 est PASS seulement si tous les points suivants sont démontrés : Claude Code fonctionne réellement ; Codex fonctionne réellement ; Claudex fonctionne avec les deux fournisseurs ; les deux configurations exécuteur–auditeur sont démontrées ; l'audit contradictoire d'une proposition est démontré ; Assistant Frontend produit une proposition exploitable ; cette proposition est auditée par l'autre fournisseur ; les preuves sont conservées ; l'usage des abonnements est autorisé ; aucune facturation supplémentaire non autorisée n'est déclenchée ; les tests négatifs N1 et N2 sont réussis ou leur risque est consigné et accepté par le propriétaire.

## Arrêts immédiats

Signe de facturation API ou de dépassement payant : arrêt. Message d'usage non autorisé : arrêt, `BLOCKED_SUBSCRIPTION_COMPLIANCE`, sans contournement. Authentification expirée : demander la reconnexion au propriétaire.

## Après M1

M2 (orchestration), M3 (intégration d'Assistant Frontend) puis M4 (prototype full-stack, dont le workflow backend) seulement après validation de M1 et autorisation de poursuivre. Voir `PLAN.md`.
