# PLAN_DIRECTEUR_V2 — plan directeur de Mon-Dev-Z12

Date : 30 novembre 2026. Statut : **document nouveau**, écrit pour remplacer le `PLAN_DIRECTEUR.md` original, introuvable (dépôt, GitHub, Drive, Notion, conversations). Il n'en est **pas** une copie ni une reconstitution : il est rédigé à partir du cahier v1.1, du recentrage D9, de la validation du 25 novembre, de l'ordre d'exécution maître et de l'audit « truth mode » / red team du 30 novembre. Si l'original est retrouvé, on réconcilie ; en attendant, ce document fait foi pour la technique.

## 0. Précédence

1. Les décisions du propriétaire (D9 figée, aucun push ni changement de visibilité sans autorisation, aucune dépense).
2. `CAHIER_DES_CHARGES_V1.1.md` : le fonctionnel et le déploiement initial.
3. Ce plan : le technique (découpe, contrats, exigences transverses, séquence).
4. Les autres documents de `docs/` : le détail, subordonné à ce plan.

## 1. Principes directeurs

| # | Principe | Conséquence |
|---|---|---|
| P1 | Mon-Dev-Z12 est la plateforme ; Claudex Loop en est le moteur ; Assistant Frontend est une brique frontend utilisée telle quelle (D9) | On n'améliore pas Assistant Frontend ; on développe des applications |
| P2 | Abonnements uniquement, aucune clé API, aucun contournement | Voir les exigences E1 et E4 |
| P3 | L'indépendance de l'audit est obligatoire ; la duplication des outils entre fournisseurs ne l'est pas | Aucun modèle ne valide son propre travail |
| P4 | Une preuve réelle ou rien : un test simulé n'est jamais une intégration | Chaque résultat est étiqueté réel ou simulé |
| P5 | Briques interchangeables derrière une couche d'abstraction | Fournisseurs, stack du Studio et hébergement restent remplaçables |
| P6 | Orchestration automatisée, validations humaines seulement aux points de décision | Les deux points de validation d'Assistant Frontend sont modélisés, pas contournés |
| P7 | Décision technique par test réel | La stack du Studio (D6) se choisit après M1, par benchmark |

## 2. Découpe en composants

Architecture fonctionnelle : voir `ARCHITECTURE.md`. Frontières :

| Composant | Rôle | Interdit |
|---|---|---|
| Studio | Interface, preview, historique | Parler aux CLI ou aux identifiants |
| API | Authentification du propriétaire, file de tâches, journal, validation | Lire, stocker ou exposer un jeton d'abonnement |
| Orchestrateur | Décompose, attribue les rôles, lance Claudex, applique EVV | Écrire dans un workspace pendant qu'un autre exécuteur y écrit |
| Exécuteur de CLI (env. 2) | Seul à appeler Claude Code et Codex, avec un environnement épuré | Hériter de l'environnement de l'orchestrateur |
| Sandboxes (env. 3) | Exécuter les applications générées | Atteindre les identifiants, les autres projets, l'hôte |

## 3. Contrats entre composants (propositions, à valider en M2)

Format de fichiers JSON versionnés, un fichier par objet, conservés avec le projet.

| Objet | Contenu minimal | Produit par | Lu par |
|---|---|---|---|
| Tâche | identifiant, phase, rôle exécuteur, rôle auditeur, entrées, critères de réussite | Orchestrateur | Exécuteur de CLI |
| Proposition | auteur, contenu, justification, version | Exécuteur | Auditeur |
| Audit | verdict (APPROVED / REVISE / BLOCKED), objections classées Critique / Significatif / Mineur, version inspectée | Auditeur | Orchestrateur |
| Décision | choix (retenir, améliorer, remplacer, rejeter), justification, version | Orchestrateur, ou propriétaire en cas de désaccord persistant | Tous |
| Checkpoint | état Git, tâches, approbations, journal, date | Orchestrateur | Reprise |

Règle d'approbation : liée à la version exacte inspectée (empreinte du plan ou du changement), comme le fait déjà le moteur Claudex.

## 4. Exigences transverses (issues de l'audit du 30 novembre)

| # | Problème | Action | Bénéfice | Lot |
|---|---|---|---|---|
| E1 | Le moteur lance les CLI sans épurer l'environnement ; une clé API présente basculerait en facturation | Exécuteur de CLI avec environnement minimal en liste blanche ; contrôle `claude auth status` et `codex login status` avant chaque tour ; test négatif avec une fausse clé | Zéro facturation involontaire, démontré | M1 (test), M2 (mise en œuvre) |
| E2 | Une injection de prompt peut viser les fichiers d'identifiants des CLI (l'env. 2 vit à côté de ses jetons) | Menace S11 ; test négatif en M1 (le builder ne lit pas les identifiants) ; stockage par trousseau si le CLI le permet ; sortie réseau restreinte | Le vol de session par un projet piégé est testé avant d'exister | M1, M2 |
| E3 | Le sous-module peut disparaître par `git add -A` | Garde automatique qui échoue si le gitlink `160000` manque | L'épinglage ne casse pas en silence | M0 (garde), CI |
| E4 | Les statuts de conformité dépassent leurs sources ; usage « ordinaire et individuel » ; suspension possible sans préavis | Statuts alignés sur les sources ; confirmation écrite d'Anthropic ; décision explicite sur les crédits API de la mise à jour du 7 octobre | Le risque est décidé, pas découvert | Avant M1 |
| E5 | Dépôt public qui expose la structure d'Assistant Frontend | Passage en privé (autorisation du propriétaire) | Savoir-faire interne protégé | M0 |
| E6 | Quotas et limites inconnus | Suivi « inconnu » tant que les CLI ne l'exposent pas ; simulation des quotas en M1 | Aucun faux chiffre affiché | M1, Studio |

## 5. Séquence des lots

Numérotation de ce plan (elle remplace la correspondance « non établie » avec les anciens lots M0–M8).

| Lot | Objet | Entrée | Sortie vérifiable |
|---|---|---|---|
| M0 | Sources, documents, vérifications, plan et critères | — | Handoff, rapport, audit de vérité |
| M1 | Qualification réelle du moteur (T01–T10 + tests E1 et E2) | M0 + autorisation + accès VPS | Gate M1 |
| M2 | Orchestration minimale : projet, décomposition, rôles, Claudex, Assistant Frontend, backend direct, audits, checkpoints, interruptions | M1 PASS | Un projet traité de bout en bout, journalisé |
| M3 | Prototype de gestion des stocks (frontend + API + base persistante) | M2 | Preview réelle, tests réussis, code exportable, audits indépendants |
| Benchmark | Quatre configurations A–D (`BENCHMARK.md`) | M3 | Décision sur la valeur du mécanisme contradictoire |
| Studio | Interface complète (fil à trois, preview, reprise, rôles, export) | M3 + benchmark | Parcours complet sur tablette |
| Red Team | Isolation négative, qualification finale | Studio | Critères d'acceptation (`CRITERES_ACCEPTATION.md`) |
| Vercel (facultatif) | Séparer le Studio seulement si un bénéfice est mesuré | Red Team | Mesure avant/après (C06) |

Aucun lot ne démarre sans la sortie vérifiable du précédent. Le Studio ne se construit pas avant que le moteur soit prouvé.

## 6. Conditions d'arrêt (valables pour tous les lots)

Signe de facturation ou de dépassement payant : arrêt. Message d'usage non autorisé : `BLOCKED_SUBSCRIPTION_COMPLIANCE`, sans contournement. Source inaccessible : `BLOCKED_SOURCE_ACCESS`. Authentification expirée : reconnexion demandée au propriétaire. Aucun push, déploiement ni changement de visibilité sans autorisation.

## 7. Ce que ce plan ne prétend pas

Il n'a pas été relu par un second fournisseur (Codex indisponible) : `PLAN-REVIEW-LOG.md` le consigne. Les contrats du §3 sont des propositions, pas des interfaces éprouvées.
