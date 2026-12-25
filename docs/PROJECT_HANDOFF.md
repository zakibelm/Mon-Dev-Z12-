# PROJECT_HANDOFF — état au 30 novembre 2026

**M0 : PARTIAL — M1 : NOT_STARTED — PRODUCTION : NO-GO.**
Architecture fonctionnelle : validée (D9 figée). Rapport détaillé : `docs/reports/RAPPORT_M0_2026-11-25.md`.

Mon-Dev-Z12 est la plateforme ; Claudex Loop est son moteur ; Assistant Frontend est une brique frontend utilisée telle quelle ; Claude Code et Codex développent et auditent l'ensemble.

## Lot du 25 décembre 2026 : testeur indépendant en Full stack (D19, D20)

- Fait et déployé : SQLite permis au juge, démarrage réel transmis, copie inscriptible jetable, règles du gel annoncées au testeur, boîte noire en Full stack. Testeur allumé sur le VPS.
- Vérifié sur le VPS : une construction complète du salon avec le testeur allumé (172 tests du projet sur 172, juge 13 sur 13, relecture APPROVED). Non vérifié : un nouveau projet créé de zéro avec le testeur allumé. Rapport : `docs/reports/2026-12-25-testeur-full-stack.md`.

## Lot du 21 décembre 2026 : design autonome et niveau front-end (D12)

- Fait et testé hors VPS (CI locale : Node 140/140, Python 203/203) : thème de couleurs obligatoire à la création en Autonome ; direction et variante recommandées retenues seules ; construction enchaînée après la variante ; niveau front-end (animations partout, menus animés, glassmorphisme, adaptation à la machine) dans les consignes ; skills déclarés et vérifiés ; palette imposée retirée ; librairies locales dans `lib/` ; bannière DÉMO aux couleurs du thème (captures vérifiées, thème clair et sombre, bureau et mobile).
- Non vérifié : présence de GSAP, Lenis et des polices dans `node_modules` d'Assistant Frontend sur le VPS ; une vraie mission autonome de bout en bout. Rapport : `docs/reports/2026-12-21-design-autonome-niveau-front.md`.

## Tâches réellement terminées (vérifiées)

- Sources intégrées : Claudex Loop copié (identique au SHA `53cddc42e39346fb8c6d5d612281a3b1add14e66`), Assistant Frontend en sous-module sur `e080b8a5d9c0590d4c2241d1866c9c8c1f0e935b` (avant : `728aaf9`).
- Licences vérifiées (`SOURCE_MANIFEST.md`) ; aucun secret dans l'historique ; aucun fichier d'Assistant Frontend dans l'arbre.
- Tests natifs de Claudex : 37 OK sur une copie jetable, **hors VPS, CLI factices** : ce n'est pas une qualification M1.
- Conditions officielles relevées : `NOT_VERIFIED` (`COMPLIANCE.md`).
- Procédure M1 T01–T10, tests négatifs N1–N2 et gate : `M1_QUALIFICATION.md`.
- Plan directeur et SOP (version 2.0) intégrés (`PLAN_DIRECTEUR.md`, `SOP.md`, D10) ; `CRITERES_ACCEPTATION.md` remplace l'addendum ; `EXIGENCES_TRANSVERSES.md` complète le plan. Numérotation M0–M8 conservée.
- Audit « truth mode » et red team du 30 novembre : `docs/reports/AUDIT_TRUTH_REDTEAM_2026-11-30.md` (écarts de conformité corrigés ; menaces S11 et S12 ajoutées).

## Tâches ouvertes

| Problème | Action | Bénéfice |
|---|---|---|
| 4 commits locaux non poussés (`3ee8be3`, `0310340`, `f7af0d7` + le commit de ce lot) | Après autorisation explicite du propriétaire : décider de la visibilité, puis pousser | Dépôt distant à jour |
| Dépôt public alors que des documents décrivent l'organisation interne d'Assistant Frontend | Décision du propriétaire : passage en privé (le sous-module reste un lien, sans copie) | Protection de l'architecture ; l'historique déjà publié reste consultable tant que non purgé |
| Pas d'accès au VPS dans cette session | Fournir l'accès et autoriser M1 (T01 d'abord) | Début de la preuve réelle |
| Conformité des abonnements pour le pilotage par interface web non établie | Obtenir une confirmation écrite d'Anthropic et vérifier OpenAI ; alternative : session Claude Code pilotée via le contrôle à distance officiel | Décision sur pièces |
| Addendum C01–C12 et évaluations indépendantes toujours introuvables (C03 et C07 : contenu inconnu) | S'ils sont retrouvés, les déposer pour réconciliation ; les évaluations ne se recréent pas ; la revue indépendante se fera avec Codex | Aucune perte de temps ; réconciliation possible |
| Piège du sous-module (` D vendor/assistant-frontend` dans le répertoire de travail) | Ajouter une garde (CI ou pré-commit) sur le gitlink `160000` | L'épinglage ne casse plus en silence |
| L'exécuteur de CLI doit épurer l'environnement (E1, S12) | Le construire dans la couche d'intégration en M2, tester en M1 (N1) | Zéro facturation involontaire |
| Revue indépendante par Codex impossible sans Codex | La réaliser en M1 (`PLAN-REVIEW-LOG.md`) | Plan contesté par un second modèle |
| Sous-module privé inaccessible sans jeton | Clé de déploiement ou jeton en lecture seule sur le VPS | Clone complet reproductible |

## Discipline

Pas de construction du Studio avant démonstration du moteur ; pas de stack figée ; pas d'adaptateur sans incompatibilité démontrée ; aucun push, changement de visibilité ni dépense sans autorisation ; ne pas utiliser `git add -A` sans réinjecter le lien du sous-module.
