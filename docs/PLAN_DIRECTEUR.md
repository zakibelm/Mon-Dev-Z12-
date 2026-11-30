<!-- Provenance : texte fourni par le propriétaire le 30 novembre 2026 (Plan directeur et SOP consolidés, version 2.0). Intégré sans modification, hors : (1) retrait des phrases d'introduction et de conclusion de la conversation d'origine ; (2) séparation de la Partie B en `SOP.md`. Les exigences issues de l'audit du 30 novembre sont dans `EXIGENCES_TRANSVERSES.md`. La Partie B (sections 14 à 23) est dans `SOP.md`. -->

# MON-DEV-Z12

# Plan directeur et SOP de construction et d'exploitation

**Version :** 2.0\
**Date :** 30 novembre 2026\
**Type :** Plateforme personnelle de développement Full-Stack assisté par IA\
**Référence produit :** Lovable\
**Statut initial rapporté :** M0 PARTIAL — M1 NOT_STARTED — Production NO-GO\
**Décision architecturale de référence :** D9

---

# SOMMAIRE

## PARTIE A — PLAN DIRECTEUR

1. Vision et objectifs
2. Sources GitHub
3. Principes non négociables
4. Architecture générale
5. Responsabilités des composants
6. Collaboration Claude–Codex
7. Intégration d'Assistant Frontend
8. Développement backend
9. Studio de développement
10. Abonnements et infrastructure
11. Sécurité et gouvernance
12. Plan opérationnel M0–M8
13. Benchmark et critères d'acceptation

## PARTIE B — SOP

14. SOP de construction de Mon-Dev-Z12
15. SOP de développement d'une application
16. SOP de collaboration et d'audit
17. SOP de modification d'une application existante
18. SOP de vérification et validation EVV
19. SOP de gestion des interruptions
20. SOP de livraison et déploiement
21. Documentation et preuves
22. Instructions permanentes aux exécuteurs
23. Actions immédiates

---

# PARTIE A — PLAN DIRECTEUR

# 1. Vision et objectifs

## 1.1 Vision

Construire une plateforme personnelle de développement full-stack permettant de transformer une idée, un besoin métier ou un cahier des charges en une application complète et fonctionnelle.

Mon-Dev-Z12 doit constituer notre alternative personnelle à Lovable, en exploitant deux solutions existantes et deux moteurs IA complémentaires.

L'utilisateur ne doit plus avoir besoin de transférer manuellement les propositions, instructions, corrections et résultats entre Claude et ChatGPT.

La plateforme doit automatiser ces échanges.

## 1.2 Objectifs fonctionnels

Mon-Dev-Z12 doit permettre de :

- Créer des applications à partir d'une description en langage naturel.
- Développer des applications frontend et backend.
- Créer des sites Web et landing pages.
- Développer des applications SaaS.
- Développer des applications métier.
- Créer des tableaux de bord.
- Développer des API.
- Concevoir des bases de données.
- Intégrer des services externes.
- Importer des projets GitHub existants.
- Modifier et améliorer des applications existantes.
- Auditer des architectures et du code.
- Exécuter des tests.
- Prévisualiser les applications en direct.
- Exporter le code source.
- Préparer et réaliser des déploiements autorisés.

## 1.3 Proposition de valeur

La valeur ajoutée repose sur la combinaison de cinq éléments :

1. La collaboration contradictoire entre Claude et Codex.
2. L'alternance entre exécuteur et auditeur.
3. L'expertise spécialisée d'Assistant Frontend.
4. La vérification réelle des résultats.
5. L'exploitation des abonnements personnels existants, lorsque l'usage est autorisé.

---

# 2. Sources GitHub obligatoires

## 2.1 Mon-Dev-Z12 — Plateforme principale

**Dépôt :**

[https://github.com/zakibelm/Mon-Dev-Z12-](https://github.com/zakibelm/Mon-Dev-Z12-)

Responsabilités :

- Interface utilisateur.
- Gestion des projets.
- Orchestration globale.
- Intégration des composants.
- Gestion des sessions.
- Persistance.
- Prévisualisation.
- Gouvernance.
- Sécurité.
- Livraison.

Ce dépôt constitue la destination principale des développements.

## 2.2 Claudex Loop — Moteur central

**Dépôt :**

[https://github.com/chaseai-yt/claudex-loop](https://github.com/chaseai-yt/claudex-loop)

Responsabilités :

- Collaboration Claude–Codex.
- Revue contradictoire des propositions.
- Alternance des rôles.
- Exécution.
- Audit.
- Inspection indépendante.
- Correction.
- Traçabilité des décisions.

Réutiliser prioritairement les mécanismes réellement disponibles dans le dépôt.

Ne pas reconstruire inutilement Claudex Loop.

Version précédemment rapportée : `53cddc4`.

Vérifier le SHA complet dans `SOURCE_MANIFEST.md`.

## 2.3 Assistant Frontend — Expertise spécialisée

**Dépôt privé :**

[https://github.com/zakibelm/Assistant-frontend-](https://github.com/zakibelm/Assistant-frontend-)

Responsabilités :

- Conception frontend.
- Expertise UI/UX.
- Directions artistiques.
- Skills frontend.
- Outils de développement.
- Templates.
- Composants.
- Animations.
- Design systems.
- Méthodes de refonte.
- Orchestration frontend.

Version précédemment rapportée : `728aaf9`.

Conserver le dépôt comme sous-module Git privé, sauf décision contraire justifiée.

Assistant Frontend doit être utilisé dans son environnement natif.

Il ne doit pas faire l'objet d'une refonte dans le cadre de Mon-Dev-Z12.

## 2.4 Moteurs IA

### Claude Code

[https://github.com/anthropics/claude-code](https://github.com/anthropics/claude-code)

Documentation :

[https://code.claude.com/docs/](https://code.claude.com/docs/)

### OpenAI Codex

[https://github.com/openai/codex](https://github.com/openai/codex)

Documentation :

[https://developers.openai.com/codex/](https://developers.openai.com/codex/)

## 2.5 Référence d'expérience utilisateur

[https://lovable.dev/](https://lovable.dev/)

Lovable constitue une référence de parcours utilisateur, et non une dépendance technique à intégrer.

---

# 3. Principes non négociables

## P01 — Mon-Dev-Z12 est la plateforme principale

Le projet ne consiste pas à améliorer Assistant Frontend.

Le projet consiste à développer une plateforme complète de développement full-stack.

## P02 — Claudex constitue le moteur central

Toutes les phases significatives du développement doivent pouvoir bénéficier de son mécanisme de collaboration contradictoire.

## P03 — Assistant Frontend est une brique spécialisée

Utiliser ses capacités existantes pour le frontend.

Ne pas modifier son dépôt source.

Ne pas convertir systématiquement ses skills pour Codex.

Ne pas reconstruire son orchestrateur.

## P04 — Backend développé directement par Claude et Codex

Ne pas créer un assistant backend autonome supplémentaire.

Claude et Codex disposent des capacités nécessaires pour réaliser les tâches backend, sous réserve de qualification.

Ajouter des skills ou outils spécialisés uniquement lorsqu'un besoin réel le justifie.

## P05 — Indépendance de l'audit

Un modèle ne peut pas valider seul son propre travail.

L'autre fournisseur doit pouvoir examiner les propositions et les livrables.

## P06 — Interchangeabilité des rôles

Claude et Codex peuvent intervenir comme exécuteur ou auditeur selon les tâches.

La duplication des outils n'est pas obligatoire.

Un outil exclusivement compatible avec Claude Code peut être exécuté par Claude et audité par Codex.

## P07 — Double audit

Audit décisionnel avant les décisions structurantes.

Audit d'exécution après les réalisations significatives.

## P08 — Abonnements uniquement

Utiliser les abonnements personnels Claude et ChatGPT via leurs mécanismes officiels autorisés.

Aucune clé API de fournisseur IA supplémentaire.

Aucune facturation additionnelle automatique.

Aucun contournement des restrictions.

## P09 — EVV proportionné

Les imperfections non critiques doivent être présentées à l'utilisateur sans bloquer systématiquement la livraison.

## P10 — Preuves réelles

Aucune validation fictive.

Aucun résultat de test inventé.

Aucun échange simulé présenté comme une collaboration réelle.

---

# 4. Architecture générale

```
flowchart TD
    U[Utilisateur] --> S[Studio Mon-Dev-Z12]
    S <--> API[API sécurisée]
    API <--> O[Orchestration Mon-Dev-Z12]

    O <--> CL[Claudex Loop]

    CL <--> C[Claude Code]
    CL <--> X[OpenAI Codex]

    C <-->|Exécution et audit| X

    CL --> F[Développement Frontend]
    CL --> B[Développement Backend]

    F --> AF[Assistant Frontend]
    AF --> SK[Skills, outils et bibliothèques]

    B --> BE[API, données et logique métier]

    F --> I[Intégration Full-Stack]
    B --> I

    I --> QA[Tests et inspection indépendante]
    QA --> SB[Sandbox isolée]
    SB --> PV[Live Preview]
    PV --> S

    O <--> DB[Persistance et checkpoints]
```

## 4.1 Architecture logique

La plateforme est composée de six couches :

| Couche        | Responsabilité                                |
| ------------- | --------------------------------------------- |
| Studio        | Interaction utilisateur                       |
| Orchestration | Gestion du workflow et des projets            |
| Claudex       | Collaboration entre les deux IA               |
| Expertise     | Assistant Frontend et capacités backend       |
| Exécution     | Workspaces, builds, tests et sandboxes        |
| Persistance   | Historique, décisions, checkpoints et preuves |

## 4.2 Principe de simplicité

Ne pas créer une architecture distribuée complexe pour le MVP.

Privilégier un noyau modulaire avec des responsabilités clairement séparées.

Ajouter des services supplémentaires uniquement si les résultats techniques le justifient.

---

# 5. Responsabilités des composants

## 5.1 Orchestrateur Mon-Dev-Z12

L'orchestrateur logiciel doit :

- Recevoir les demandes.
- Identifier le projet.
- Charger son contexte.
- Déterminer les phases nécessaires.
- Décomposer les tâches.
- Attribuer les rôles.
- Appeler Claudex.
- Appeler Assistant Frontend.
- Gérer les dépendances.
- Organiser les audits.
- Conserver les décisions.
- Enregistrer les résultats.
- Gérer les interruptions.
- Piloter la prévisualisation.

Les transitions critiques, permissions et validations doivent être contrôlées par des règles logicielles.

## 5.2 Claudex Loop

Claudex doit être utilisé comme mécanisme de collaboration.

La couche Mon-Dev-Z12 complète uniquement les fonctions manquantes nécessaires à la gestion de projets full-stack.

## 5.3 Claude Code

Selon la tâche :

- Analyse.
- Architecture.
- Planification.
- Développement.
- Exécution.
- Audit.
- Inspection.
- Correction.

Claude Code constitue également l'environnement natif d'Assistant Frontend lorsque celui-ci le nécessite.

## 5.4 Codex

Selon la tâche :

- Analyse.
- Architecture.
- Développement.
- Exécution.
- Audit.
- Inspection.
- Correction.
- Vérification des modifications.

Codex doit pouvoir auditer les résultats d'Assistant Frontend sans nécessairement exécuter chacun de ses outils natifs.

---

# 6. Collaboration Claude–Codex

## 6.1 Modes de collaboration

| Mode             | Fonctionnement                                   |
| ---------------- | ------------------------------------------------ |
| Automatique      | Attribution selon la tâche et les capacités      |
| Claude exécuteur | Codex auditeur                                   |
| Codex exécuteur  | Claude auditeur                                  |
| Alternance       | Inversion des rôles entre les phases appropriées |

Le mode automatique est recommandé par défaut.

Avant disponibilité des benchmarks, utiliser des règles simples et explicites.

## 6.2 Audit décisionnel

Avant une décision structurante :

1. Un modèle formule une proposition.
2. L'autre examine sa pertinence.
3. Il identifie les risques et les alternatives.
4. Le proposeur répond aux objections.
5. La proposition est conservée, améliorée ou rejetée.
6. La décision est enregistrée.

Ce mécanisme s'applique notamment :

- Au cahier des charges.
- À l'architecture.
- Aux directions artistiques.
- Aux propositions d'Assistant Frontend.
- Aux contrats API.
- À la modélisation des données.
- Aux choix techniques significatifs.

## 6.3 Audit d'exécution

Après réalisation :

1. L'exécuteur transmet le livrable.
2. Les tests réels sont exécutés.
3. L'auditeur inspecte le résultat.
4. Les défauts sont classifiés.
5. L'exécuteur corrige les défauts pertinents.
6. L'auditeur vérifie la nouvelle version.
7. Le moteur enregistre le verdict.

## 6.4 Gestion des cycles

Valeurs initiales proposées :

- Décision normale : trois cycles maximum.
- Décision structurante : cinq cycles maximum.
- Arrêt anticipé lorsque les critères sont satisfaits.
- Arbitrage utilisateur en cas de désaccord persistant.

Ne pas déclencher de débat pour chaque modification mineure.

Ne pas forcer artificiellement les modèles à être en désaccord.

## 6.5 Contrats d'échange

| Contrat    | Contenu                      |
| ---------- | ---------------------------- |
| Task       | Mission et contraintes       |
| Proposal   | Proposition et justification |
| Review     | Objections et preuves        |
| Revision   | Corrections et réponses      |
| Decision   | Verdict et justification     |
| Execution  | Actions et permissions       |
| Evidence   | Tests et résultats réels     |
| Inspection | Audit du livrable exact      |
| Checkpoint | État récupérable du projet   |

Les approbations sont liées à la version exacte du livrable.

---

# 7. Intégration d'Assistant Frontend

## 7.1 Objectif

Utiliser réellement Assistant Frontend comme brique spécialisée pour toute tâche frontend pertinente.

Ne pas le remplacer par une simple collection de prompts génériques.

## 7.2 Capacités à exploiter

Selon l'inventaire réel du dépôt :

- Orchestrateur frontend.
- Directions artistiques.
- Templates.
- Skills.
- Composants.
- Design systems.
- Bibliothèques.
- Animations.
- UX/UI.
- Responsive design.
- Accessibilité.
- Optimisation des performances.
- Analyse et refonte des interfaces.

## 7.3 Trois parcours

### Parcours A — Bibliothèque guidée

L'utilisateur sélectionne les styles, directions artistiques, composants ou templates disponibles.

### Parcours B — Demande directe

L'utilisateur décrit directement le résultat souhaité.

### Parcours C — Expert carte blanche

Assistant Frontend sélectionne les capacités et directions les plus adaptées au besoin.

Les trois parcours peuvent être présentés par Mon-Dev-Z12, même si Assistant Frontend ne les expose pas tous nativement.

## 7.4 Workflow frontend

1. Mon-Dev-Z12 reçoit le besoin frontend.
2. Assistant Frontend est sollicité dans son environnement natif.
3. Il produit une proposition.
4. Claude et Codex examinent cette proposition.
5. Les objections sont traitées.
6. Une direction argumentée est retenue.
7. Assistant Frontend apporte ses compétences à la réalisation.
8. L'autre fournisseur audite le résultat.
9. Les tests navigateur sont exécutés.
10. Le frontend est intégré au backend.

## 7.5 Limites de l'intégration

Ne pas :

- Modifier Assistant Frontend pour satisfaire Claudex.
- Convertir tous ses agents vers Codex.
- Dupliquer ses bibliothèques.
- Reconstruire ses skills.
- Créer un nouvel assistant frontend parallèle.

Développer seulement les mécanismes nécessaires au lancement de ses workflows et à la transmission des propositions, résultats et preuves.

---

# 8. Développement backend

Le backend des applications est développé directement par Claude Code et Codex.

## 8.1 Périmètre

- Architecture serveur.
- API REST.
- Logique métier.
- Bases de données.
- Authentification.
- Autorisation.
- Transactions.
- Gestion des erreurs.
- Validation des données.
- Intégrations externes.
- Webhooks.
- Tests backend.
- Sécurité.
- Documentation.

## 8.2 Workflow backend

1. Un modèle propose l'architecture.
2. L'autre audite.
3. Le modèle de données est défini.
4. Les contrats API sont validés.
5. L'exécuteur implémente.
6. Les tests sont réalisés.
7. L'auditeur inspecte.
8. Les corrections sont apportées.
9. Le backend est intégré au frontend.

Aucun assistant backend autonome n'est requis.

## 8.3 Intégration frontend/backend

Les contrats doivent définir :

- Endpoints.
- Entrées.
- Sorties.
- Authentification.
- Permissions.
- Erreurs.
- Pagination.
- États de chargement.
- États vides.
- Validation.

Les mocks peuvent être utilisés pendant le développement.

Ils ne constituent jamais une preuve de fonctionnement full-stack final.

---

# 9. Studio de développement

## 9.1 Interface principale

L'interface doit être inspirée de la simplicité d'utilisation de Lovable.

```
+-------------------------------------------------------+
| Mon-Dev-Z12 | Projet | Rôles | Paramètres              |
+-------------------------+-----------------------------+
|                         | Preview | Code | Tests      |
| Conversation            | Mobile | Tablette | Bureau  |
|                         |                             |
| Utilisateur             |                             |
|                         |                             |
| Exécuteur               |      LIVE PREVIEW           |
|                         |                             |
| Auditeur                |                             |
|                         |                             |
| Décisions et résultats  |                             |
|                         |                             |
+-------------------------+-----------------------------+
| Nouvelle instruction | Envoyer | Suspendre | Annuler  |
+-------------------------------------------------------+
```

## 9.2 Conversation à trois

Un seul fil comprenant :

- L'utilisateur.
- L'exécuteur.
- L'auditeur.

L'utilisateur peut intervenir à tout moment.

Les nouvelles instructions doivent être prises en compte à un point d'arrêt sûr et les décisions affectées doivent être réévaluées.

## 9.3 Identification des rôles

Exécuteur :

- Fond bleu nuit.
- Texte clair.
- Libellé explicite.

Auditeur :

- Fond ambre ou brun sombre.
- Texte clair.
- Libellé explicite.

Les couleurs suivent les rôles et non les fournisseurs.

En cas d'inversion, les couleurs suivent le nouveau rôle.

Respecter WCAG AA.

## 9.4 Preview

- Rendu réel de l'application.
- Isolation en sandbox.
- Actualisation.
- Mode plein écran.
- Sélecteur mobile.
- Sélecteur tablette.
- Sélecteur bureau.
- Comparaison avant/après lorsque pertinente.

## 9.5 Mode Code

- Arborescence du projet.
- Fichiers.
- Modifications récentes.
- Diff Git.
- Erreurs.
- Logs.
- Résultats de tests.

## 9.6 Gestion des projets

- Nouveau projet.
- Import GitHub.
- Historique.
- Reprise.
- Checkpoints.
- Restauration.
- Export.
- Archivage.
- Paramètres.
- Connecteurs.

## 9.7 Accessibilité

La plateforme doit être utilisable depuis :

- Ordinateur.
- Tablette.
- Navigateur mobile.

Aucune dépendance obligatoire à une application desktop.

---

# 10. Abonnements et infrastructure

## 10.1 Abonnements IA

| Fournisseur        | Mécanisme prévu                       |
| ------------------ | ------------------------------------- |
| Anthropic          | Claude Code avec abonnement personnel |
| OpenAI             | Codex CLI avec ChatGPT Plus           |
| Claudex            | Moteur open source                    |
| Assistant Frontend | Dépôt existant                        |

Ne pas considérer la compatibilité technique comme une autorisation contractuelle.

Qualifier les deux aspects séparément.

Les abonnements ne doivent jamais être utilisés au moyen d'une extraction ou d'un partage non autorisé des identifiants.

## 10.2 Infrastructure MVP

Hébergement initial sur le VPS :

- Studio Web.
- API sécurisée.
- Orchestration.
- Claudex.
- Claude Code.
- Codex.
- Assistant Frontend.
- Persistance.
- Sandboxes.
- Preview.
- Reverse proxy HTTPS.

## 10.3 Infrastructure évolutive

Après qualification, envisager :

- Studio sur Vercel.
- Moteur sur le VPS.
- Environnements d'exécution sur le VPS.
- Persistance adaptée.

La séparation Vercel/VPS doit répondre à un besoin réel.

## 10.4 Stack technique candidate

| Composant             | Choix initial à qualifier            |
| --------------------- | ------------------------------------ |
| Studio                | Framework frontend adapté            |
| API                   | FastAPI                              |
| Moteur                | Claudex Loop                         |
| Exécution             | CLI officielles                      |
| Persistance MVP       | SQLite                               |
| Persistance évolutive | PostgreSQL                           |
| Isolation             | Docker durci ou mécanisme équivalent |
| Versionnage           | Git                                  |
| Tests navigateur      | Playwright                           |
| Événements temps réel | SSE                                  |
| Reverse proxy         | Nginx                                |

La stack définitive doit être arrêtée à partir des contraintes techniques réelles.

Les technologies utilisées pour construire Mon-Dev-Z12 ne doivent pas être imposées à toutes les applications générées.

---

# 11. Sécurité et gouvernance

## 11.1 Isolation

Séparer au minimum :

1. L'orchestrateur.
2. Les environnements authentifiés Claude Code et Codex.
3. Les sandboxes des applications générées.

Le code généré ne doit jamais pouvoir accéder :

- Aux identifiants des fournisseurs.
- Aux secrets du VPS.
- Aux autres projets.
- Au répertoire personnel de l'hôte.
- Au socket Docker.
- Aux données non autorisées.

## 11.2 Permissions

L'auditeur dispose d'un accès en lecture seule lorsque possible.

Un seul exécuteur écrit dans un workspace donné à un instant donné.

Les changements de rôles ne doivent pas permettre de contourner les permissions.

## 11.3 Preview sécurisée

Utiliser une origine Web distincte de celle du Studio.

Protéger les sessions, les cookies et les accès réseau.

## 11.4 Actions sensibles

Exiger une autorisation explicite pour :

- Push distant.
- Déploiement public.
- Changement de visibilité GitHub.
- Suppression destructive.
- Migration de données réelles.
- Modification des permissions.
- Dépense supplémentaire.

Associer l'autorisation à l'action exacte.

## 11.5 Confidentialité

Conserver les projets privés lorsque nécessaire.

Vérifier la confidentialité de Mon-Dev-Z12 avant publication de documents décrivant Assistant Frontend.

Ne pas supposer qu'un changement de visibilité efface les informations déjà publiées.

---

# 12. Plan opérationnel de construction

Conserver la numérotation historique M0–M8.

## M0 — Audit et qualification initiale

### Objectif

Confirmer l'état réel du projet et préparer l'exécution.

### Actions

- Vérifier les dépôts.
- Vérifier les versions Git.
- Vérifier les sous-modules.
- Vérifier les licences.
- Consolider les documents.
- Appliquer la décision D9.
- Identifier les interfaces d'intégration.
- Vérifier les conditions d'utilisation des abonnements.
- Examiner les risques de confidentialité.
- Organiser une revue indépendante lorsque disponible.

### Gate M0

- Sources identifiées.
- Accès qualifié.
- Architecture d'intégration définie.
- Blocages documentés.
- Voie d'utilisation conforme établie avant les opérations concernées.
- Autorisation de poursuivre.

Statut rapporté : PARTIAL.

## M1 — Qualification réelle de Claudex

### Actions

- Auditer le VPS.
- Vérifier Claude Code.
- Vérifier Codex CLI.
- Qualifier les authentifications.
- Exécuter les tests natifs de Claudex.
- Tester Claude exécuteur et Codex auditeur.
- Tester Codex exécuteur et Claude auditeur.
- Tester une proposition non liée au code.
- Vérifier la récupération des résultats.
- Réaliser un test exploratoire d'Assistant Frontend.
- Vérifier le mode de consommation des abonnements.

### Gate M1

Démontrer une collaboration réelle dans les deux configurations, avec preuves et mécanismes d'authentification autorisés.

## M2 — Orchestration Mon-Dev-Z12

### Actions

- Gestion des projets.
- Contrats d'échange.
- Moteur de tâches.
- Attribution des rôles.
- Gestion des audits.
- Gestion des révisions.
- Persistance.
- Checkpoints.
- Reprise.
- Gestion des erreurs.
- Gestion des permissions.

### Gate M2

Un workflow complet peut être exécuté et repris sans transfert manuel des résultats entre les deux IA.

## M3 — Intégration d'Assistant Frontend

### Actions

- Identifier son mécanisme natif d'exécution.
- Exploiter ses capacités existantes.
- Récupérer ses propositions.
- Soumettre les propositions à l'audit contradictoire.
- Récupérer les livrables.
- Vérifier les résultats.
- Préserver les trois parcours.

### Gate M3

Démontrer une réalisation frontend utilisant effectivement Assistant Frontend, avec audit avant et après exécution.

Aucune conversion systématique des skills n'est exigée.

## M4 — Prototype Full-Stack

### Projet de validation proposé

Application fictive de gestion des stocks.

Fonctionnalités :

- Tableau de bord.
- Liste des produits.
- Recherche.
- Filtres.
- Création.
- Modification.
- Suppression.
- API réelle.
- Base de données persistante.
- Gestion des erreurs.
- Interface responsive.

### Gate M4

L'application fonctionne réellement avec un frontend produit grâce à Assistant Frontend et un backend développé par Claude et Codex.

La preview et les tests doivent être disponibles.

## M5 — Construction du Studio

### Actions

- Interface conversationnelle.
- Gestion des projets.
- Affichage des rôles.
- Preview.
- Code.
- Historique.
- Configuration.
- Connecteurs.
- Suivi des phases.
- Export.
- Contrôles de reprise.

### Gate M5

L'utilisateur peut créer, modifier et prévisualiser une application depuis son navigateur sans transfert manuel entre les CLI.

## M6 — Robustesse, sécurité et Red Team

### Actions

- Tests négatifs.
- Tests d'isolation.
- Tests de permissions.
- Tests d'injection.
- Tests de concurrence.
- Tests de reprise.
- Tests de restauration.
- Tests d'exposition des secrets.
- Tests de changements de rôles.
- Tests de validation des versions.

### Gate M6

Aucun défaut critique connu non résolu.

Les barrières de sécurité sont testées réellement.

## M7 — Benchmark de valeur ajoutée

Comparer les quatre configurations :

A. Claude Code seul.

B. Codex seul.

C. Claudex sans Assistant Frontend.

D. Claudex avec Assistant Frontend.

### Gate M7

Démontrer la valeur ajoutée de la collaboration et de l'expertise frontend, en tenant compte du temps et de la consommation des quotas.

## M8 — Livraison et qualification finale

### Actions

- Documentation d'installation.
- Documentation utilisateur.
- Runbook.
- Sauvegarde.
- Restauration.
- Export.
- Qualification de l'environnement personnel.
- Démonstration réelle.

### Gate M8

Plateforme personnelle exploitable, reproductible et vérifiée.

Une éventuelle exploitation commerciale ou multi-utilisateur nécessitera une qualification distincte.

---

# 13. Benchmark et critères d'acceptation

## 13.1 Cas de validation

- Landing page.
- Application CRUD métier.
- Dashboard avec authentification et permissions.
- Refonte d'une application existante.

Utiliser des briefs identiques pour les configurations comparées.

## 13.2 Indicateurs

- Réussite fonctionnelle.
- Qualité visuelle.
- Qualité UX/UI.
- Accessibilité.
- Performance.
- Qualité du code.
- Défauts détectés.
- Défauts résiduels.
- Temps de réalisation.
- Nombre de cycles.
- Consommation disponible.
- Interventions humaines.
- Stabilité.
- Taux de blocage.

## 13.3 Critères minimums

| Critère                              | Exigence                     |
| ------------------------------------ | ---------------------------- |
| Sources qualifiées                   | 2/2                          |
| Moteurs IA opérationnels             | 2/2                          |
| Configurations de rôles démontrées   | 2/2                          |
| Parcours frontend                    | 3/3                          |
| Audit décisionnel                    | Démontré                     |
| Audit d'exécution                    | Démontré                     |
| Backend réel                         | Obligatoire                  |
| Persistance réelle                   | Obligatoire                  |
| Preview réelle                       | Obligatoire                  |
| Tests critiques réussis              | 100 % des tests obligatoires |
| Défauts critiques connus non résolus | 0                            |
| Isolation négative                   | Testée                       |
| Reprise                              | Démontrée                    |
| Export                               | Fonctionnel                  |
| Facturation non autorisée            | 0                            |

Les seuils comparatifs doivent être définis avant les benchmarks.

---

# CONCLUSION

Mon-Dev-Z12 est notre plateforme personnelle de développement full-stack.

Claudex Loop est son moteur de collaboration.

Assistant Frontend est sa brique d'expertise frontend.

Claude et Codex assurent ensemble le développement, l'audit et la correction.

Notre objectif est de supprimer les échanges manuels entre les deux IA et de produire des applications complètes, fonctionnelles, vérifiées et accessibles depuis une seule interface.

**Construire la plateforme. Réutiliser les expertises existantes. Automatiser la collaboration. Vérifier les résultats. Préserver la simplicité.**

**STATUT DE RÉFÉRENCE : M0 PARTIAL — ARCHITECTURE FONCTIONNELLE VALIDÉE CONCEPTUELLEMENT — PRODUCTION NO-GO.**

## **Synthèse de notre architecture**

# **MON-DEV-Z12**

Notre alternative personnelle à Lovable

↓

### **Claudex Loop**

**Claude Code**

Exécuteur / Auditeur

**Codex**

Auditeur / Exécuteur

**Frontend**

Assistant Frontend existant

Skills · Outils · Design · UX/UI

**Backend**

Claude + Codex directement

API · Données · Logique métier

↓

**Intégration · Audit · EVV · Tests**

↓

**Application Full-Stack fonctionnelle**

Live Preview · Code · Export · Déploiement
