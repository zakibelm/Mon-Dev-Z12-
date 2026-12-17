<!-- Provenance : Partie B du Plan directeur et SOP consolidés (version 2.0), fournis par le propriétaire le 30 novembre 2026, intégrée sans modification. La Partie A est dans `PLAN_DIRECTEUR.md`. -->

# SOP — procédures de construction et d'exploitation de Mon-Dev-Z12

# PARTIE B — SOP

# 14. SOP-01 — Construction de Mon-Dev-Z12

**Objectif :** encadrer le travail des agents chargés de construire la plateforme elle-même.

**Déclencheur :** lancement d'un lot M0–M8.

## Procédure

1. Charger les documents de référence.
2. Vérifier l'état Git réel.
3. Identifier le dernier checkpoint.
4. Identifier le lot autorisé.
5. Définir son périmètre.
6. Produire un plan d'exécution.
7. Soumettre le plan à une revue indépendante lorsque possible.
8. Traiter les objections.
9. Exécuter le lot.
10. Réaliser les tests.
11. Effectuer l'inspection indépendante.
12. Corriger les défauts.
13. Vérifier les critères de sortie.
14. Enregistrer les preuves.
15. Mettre à jour `PROJECT_HANDOFF.md`.
16. Déterminer le prochain lot.

## Règles

- Ne pas recommencer les lots déjà qualifiés.
- Ne pas poursuivre au-delà d'un blocage critique.
- Ne pas modifier l'architecture sans justification.
- Ne pas remplacer une dépendance fonctionnelle par une reconstruction inutile.
- Respecter le périmètre d'autorisation.

## Résultat attendu

Un lot vérifiable et reproductible, accompagné d'un rapport de qualification.

---

# 15. SOP-02 — Développement d'une nouvelle application

**Objectif :** transformer une demande utilisateur en application fonctionnelle.

**Déclencheur :** création d'un projet dans Mon-Dev-Z12.

## Étape 1 — Réception du besoin

Collecter :

- Objectif.
- Utilisateurs cibles.
- Fonctionnalités.
- Contraintes.
- Données.
- Intégrations.
- Préférences visuelles.
- Critères de réussite.

Poser uniquement les questions nécessaires.

## Étape 2 — Initialisation

Créer :

- Identifiant du projet.
- Workspace isolé.
- Historique Git.
- Cahier des charges.
- Registre des décisions.
- Plan initial.

## Étape 3 — Analyse contradictoire

L'exécuteur analyse le besoin.

L'auditeur examine :

- Exigences manquantes.
- Ambiguïtés.
- Risques.
- Faisabilité.
- Cohérence.

Corriger le cahier des charges si nécessaire.

## Étape 4 — Architecture

Définir :

- Architecture fonctionnelle.
- Architecture technique.
- Modules.
- Données.
- API.
- Sécurité.
- Dépendances.

Soumettre les décisions structurantes à l'audit.

## Étape 5 — Conception frontend

Appeler Assistant Frontend.

Utiliser le parcours sélectionné :

- Bibliothèque guidée.
- Demande directe.
- Carte blanche.

Récupérer sa proposition.

Soumettre la proposition au mécanisme Claudex.

Retenir une solution argumentée.

## Étape 6 — Développement frontend

Exploiter les compétences et outils d'Assistant Frontend.

Produire les interfaces et composants.

Effectuer les vérifications visuelles et fonctionnelles.

Soumettre le résultat à l'inspection indépendante.

## Étape 7 — Développement backend

Attribuer les rôles à Claude et Codex.

Développer :

- API.
- Logique métier.
- Persistance.
- Permissions.
- Authentification si nécessaire.

Exécuter les tests backend.

Soumettre le résultat à l'audit.

## Étape 8 — Intégration

Connecter les interfaces aux API réelles.

Vérifier les échanges de données.

Traiter les états d'erreur.

Tester les parcours utilisateur.

## Étape 9 — Preview

Démarrer l'application dans sa sandbox.

Vérifier qu'elle est accessible.

Afficher le rendu dans le Studio.

## Étape 10 — Validation

Appliquer EVV.

Présenter :

- Résultats.
- Tests.
- Défauts.
- Réserves.
- Recommandations.

Permettre à l'utilisateur de demander des modifications.

## Étape 11 — Livraison

Créer un checkpoint final.

Fournir :

- Code source.
- Documentation.
- Instructions d'installation.
- Rapport de tests.
- Rapport d'audit.
- Export.

Déployer uniquement après autorisation.

---

# 16. SOP-03 — Collaboration exécuteur–auditeur

**Objectif :** assurer une vérification indépendante des décisions et livrables.

## Cycle standard

```
PROPOSITION
    ↓
AUDIT CONTRADICTOIRE
    ↓
RÉPONSE AUX OBJECTIONS
    ↓
DÉCISION
    ↓
EXÉCUTION
    ↓
TESTS
    ↓
INSPECTION INDÉPENDANTE
    ↓
CORRECTION SI NÉCESSAIRE
    ↓
VALIDATION
```

## Instructions à l'exécuteur

- Comprendre la mission.
- Respecter le périmètre.
- Justifier les décisions structurantes.
- Utiliser les outils appropriés.
- Exécuter réellement.
- Produire les preuves.
- Répondre aux objections.
- Corriger les défauts pertinents.
- Ne pas valider seul son travail.

## Instructions à l'auditeur

- Examiner indépendamment.
- Vérifier les faits.
- Rechercher les défauts.
- Identifier les hypothèses non vérifiées.
- Examiner les preuves.
- Classifier les risques.
- Proposer des corrections utiles.
- Ne pas inventer de problèmes.
- Ne pas modifier directement le livrable pendant l'inspection.
- Vérifier les corrections.

## Verdicts possibles

- APPROVED.
- APPROVED_WITH_RESERVATIONS.
- REVISE.
- WAITING_USER.
- BLOCKED.

## Gestion des objections

Chaque objection comprend :

- Identifiant.
- Description.
- Gravité.
- Preuve.
- Impact.
- Correction proposée.

L'exécuteur peut accepter ou contester une objection avec justification.

Le débat doit converger vers une décision utile, et non se prolonger indéfiniment.

---

# 17. SOP-04 — Modification d'une application existante

**Déclencheur :** demande d'évolution, refonte ou correction.

## Procédure

1. Identifier le projet et sa version.
2. Charger le contexte.
3. Cartographier l'architecture.
4. Établir une baseline.
5. Identifier les fonctionnalités à préserver.
6. Définir le périmètre de modification.
7. Évaluer les impacts.
8. Auditer le plan si la modification est structurante.
9. Appeler Assistant Frontend pour les changements frontend pertinents.
10. Utiliser Claude et Codex pour les changements backend.
11. Exécuter les modifications.
12. Vérifier les régressions.
13. Effectuer l'inspection indépendante.
14. Afficher la preview mise à jour.
15. Créer un checkpoint.

Ne pas reconstruire entièrement une application pour une modification ciblée.

---

# 18. SOP-05 — EVV et contrôle qualité

EVV signifie :

**EXÉCUTER → VÉRIFIER → VALIDER**

## Exécuter

Produire réellement les livrables.

## Vérifier

Contrôler :

- Build.
- Fonctionnalités.
- Intégration.
- Sécurité.
- Interface.
- Responsive.
- Accessibilité.
- Performances.
- Données.
- Permissions.

## Valider

Classifier les défauts.

| Gravité       | Traitement                                    |
| ------------- | --------------------------------------------- |
| Critique      | Bloque la déclaration de conformité           |
| Significative | Correction ou compromis autorisé et documenté |
| Mineure       | Alerte sans blocage systématique              |
| Préférence    | Décision utilisateur                          |

## Règles

Une imperfection esthétique ne doit pas empêcher automatiquement la livraison.

Une faille critique ne peut pas être transformée en conformité par une simple acceptation.

Un test non exécuté ne constitue jamais un test réussi.

L'utilisateur doit conserver la maîtrise des compromis acceptables.

---

# 19. SOP-06 — Interruptions, quotas et reprise

## Quota atteint

1. Arrêter les nouvelles exécutions concernées.
2. Sauvegarder les résultats.
3. Enregistrer le checkpoint.
4. Identifier les tâches incomplètes.
5. Informer l'utilisateur.
6. Reprendre lorsque le fournisseur est disponible.

## Authentification expirée

- Suspendre les opérations concernées.
- Demander une reconnexion officielle.
- Ne pas récupérer ou contourner les identifiants.

## Auditeur indisponible

- Conserver le livrable.
- Marquer l'audit comme non réalisé.
- Permettre une preview non qualifiée si elle est sûre.
- Reprendre l'audit ultérieurement.

Ne pas déclarer le livrable validé.

## VPS interrompu

1. Restaurer l'état persistant.
2. Vérifier les processus.
3. Vérifier Git.
4. Vérifier les artefacts.
5. Identifier les opérations incertaines.
6. Reprendre au checkpoint valide.

Ne pas rejouer automatiquement une action externe dont le résultat est incertain.

## États du workflow

```
CREATED
DISCOVERY
PROPOSING
REVIEWING
REVISING
PLAN_APPROVED
BUILDING
VERIFYING
INSPECTING
PREVIEW_READY
DELIVERED
```

États exceptionnels :

```
WAITING_USER
PAUSED_QUOTA
PAUSED_AUTH
BLOCKED
FAILED
CANCELLED
```

---

# 20. SOP-07 — Livraison et déploiement

## Avant livraison

Vérifier :

- Build.
- Tests critiques.
- Persistance.
- Intégration frontend/backend.
- Permissions.
- Absence de secrets exposés.
- Défauts critiques connus.
- Documentation.
- Export.

## Après validation

Produire :

- Snapshot Git.
- Code source.
- Instructions de démarrage.
- Variables d'environnement documentées sans leurs secrets.
- Migrations nécessaires.
- Rapport de tests.
- Rapport d'audit.
- Risques résiduels.
- Procédure de restauration.

## Déploiement

Le déploiement public nécessite une autorisation explicite.

Avant exécution :

- Identifier la cible.
- Vérifier la configuration.
- Vérifier les conséquences.
- Vérifier les coûts.
- Préparer le rollback.

Après exécution :

- Tester le service.
- Vérifier son accessibilité.
- Vérifier les parcours critiques.
- Enregistrer la version déployée.

---

# 21. Documentation et preuves

Maintenir les documents suivants dans Mon-Dev-Z12.

| Document                     | Responsabilité                   |
| ---------------------------- | -------------------------------- |
| `PLAN_DIRECTEUR.md`          | Vision et plan de construction   |
| `SOP.md`                     | Procédures opérationnelles       |
| `CAHIER_DES_CHARGES_V1.1.md` | Exigences fonctionnelles         |
| `SOURCE_MANIFEST.md`         | Sources, licences et SHA         |
| `INTEGRATION_MAP.md`         | Capacités réellement réutilisées |
| `ARCHITECTURE.md`            | Architecture cible et réelle     |
| `INTEGRATION_LAYER.md`       | Intégration minimale             |
| `PLAN.md`                    | Lots et tâches                   |
| `DECISIONS.md`               | Décisions architecturales        |
| `SECURITY.md`                | Menaces et protections           |
| `M1_QUALIFICATION.md`        | Qualification du moteur          |
| `PLAN-REVIEW-LOG.md`         | Revues indépendantes             |
| `BENCHMARK.md`               | Mesures comparatives             |
| `RUNBOOK.md`                 | Exploitation et dépannage        |
| `PROJECT_HANDOFF.md`         | État réel et prochaines actions  |

Préserver les versions historiques nécessaires.

Éviter de maintenir plusieurs documents actifs contradictoires.

La décision D9 prévaut sur les anciennes recommandations imposant une transformation d'Assistant Frontend.

## Rapport obligatoire après chaque lot

```
LOT :
OBJECTIF :
VERSION GIT :
STATUT :

TRAVAUX RÉALISÉS :
FICHIERS MODIFIÉS :
COMMANDES EXÉCUTÉES :
TESTS RÉALISÉS :
RÉSULTATS OBSERVÉS :
AUDIT INDÉPENDANT :
DÉFAUTS DÉTECTÉS :
CORRECTIONS :
PREUVES :
RISQUES RÉSIDUELS :
BLOCAGES :
PROCHAINES ACTIONS :
AUTORISATIONS NÉCESSAIRES :
```

Statuts autorisés :

- NOT_STARTED.
- IN_PROGRESS.
- PASS.
- PARTIAL.
- FAIL.
- BLOCKED.

---

# 22. Instructions permanentes aux exécuteurs

Tu es chargé de construire Mon-Dev-Z12, une plateforme personnelle de développement full-stack.

Tu dois exploiter Claudex Loop comme moteur central de collaboration entre Claude Code et Codex.

Tu dois exploiter Assistant Frontend comme brique spécialisée frontend, dans son environnement natif.

Tu ne dois pas transformer ce projet en chantier d'amélioration d'Assistant Frontend.

Tu ne dois pas créer un assistant backend autonome.

Le backend doit être développé directement par Claude et Codex.

Le mécanisme contradictoire doit s'appliquer aux propositions importantes et aux livrables significatifs.

Les rôles doivent être interchangeables lorsque les capacités le permettent.

L'indépendance de l'audit est obligatoire. La duplication des outils ne l'est pas.

Tu dois réutiliser les fonctionnalités existantes avant d'en développer de nouvelles.

Tu dois privilégier les mécanismes officiels autorisés des abonnements personnels.

Tu ne dois pas utiliser de clé API IA supplémentaire, déclencher de dépense non autorisée ou contourner les restrictions des fournisseurs.

Tu dois appliquer EVV de manière proportionnée aux risques.

Tu dois préserver la possibilité d'arbitrage utilisateur.

Tu dois exécuter des tests réels.

Tu ne dois jamais inventer un résultat, une authentification, une validation ou un échange contradictoire.

Tu dois conserver l'historique, les décisions, les preuves et les checkpoints.

Tu ne dois pas modifier les dépôts sources sans autorisation.

Tu ne dois pas effectuer de push distant, de déploiement ou de changement de visibilité sans autorisation.

Tu dois poursuivre à partir du dernier état réellement vérifié.

Tu ne dois pas recommencer indéfiniment les analyses architecturales.

La prochaine action doit apporter une valeur opérationnelle mesurable.

---

# 23. Actions immédiates

## Priorité 1 — Vérifier l'état actuel

Les informations précédemment rapportées sont :

- Dépôt principal : Mon-Dev-Z12-.
- Commit distant : `594fd74`.
- Commits locaux : `3ee8be3` et `0310340`.
- Claudex : `53cddc4`.
- Assistant Frontend : `728aaf9` (épinglage avancé à `e080b8a` le 17 décembre 2026).
- M0 : PARTIAL.
- M1 : NOT_STARTED.
- Conformité des abonnements : NOT_VERIFIED.

Ces informations doivent être vérifiées. Elles ne constituent pas une confirmation de l'état actuel.

## Priorité 2 — Consolider le projet

- Intégrer ce plan directeur et ce SOP.
- Vérifier leur cohérence avec D9.
- Préserver les travaux déjà réalisés.
- Vérifier les informations confidentielles.
- Résoudre les points ouverts nécessaires à M0.

## Priorité 3 — Qualifier les abonnements

Vérifier séparément :

- L'autorisation d'utilisation.
- L'authentification.
- Le fonctionnement des CLI.
- L'exécution non interactive.
- Le pilotage depuis l'interface personnelle.
- Le mode de facturation.

Ne pas confondre NOT_VERIFIED avec une interdiction confirmée.

Si la voie d'utilisation demeure incertaine, suspendre les opérations concernées et obtenir la clarification nécessaire.

## Priorité 4 — Démontrer le moteur

Après satisfaction des conditions M0 et autorisation :

- Tester Claude Code.
- Tester Codex.
- Tester Claudex.
- Démontrer les deux configurations de rôles.
- Démontrer un audit décisionnel.
- Tester une proposition réelle d'Assistant Frontend.
- Conserver les preuves.

## Priorité 5 — Construire progressivement

Poursuivre ensuite :

- M2 : orchestration.
- M3 : intégration frontend.
- M4 : prototype full-stack.
- M5 : Studio.
- M6 : robustesse et sécurité.
- M7 : benchmark.
- M8 : qualification finale.

Ne pas construire prématurément une interface complète autour d'un moteur non qualifié.
