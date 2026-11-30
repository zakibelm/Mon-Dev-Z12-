# PLAN — lots M0–M8 et correspondance

Référence : `PLAN_DIRECTEUR.md` §12 (numérotation historique **conservée**, aucune renumérotation). Les procédures sont dans `SOP.md`, les exigences de l'audit du 30 novembre dans `EXIGENCES_TRANSVERSES.md`.

## Séquence et statuts (30 novembre 2026)

| Lot | Objet | Condition d'entrée | Gate (résumé) | Statut |
|---|---|---|---|---|
| **M0** | Audit et qualification initiale : sources, licences, documents, D9, conformité, confidentialité | — | Sources identifiées, accès qualifié, architecture d'intégration définie, blocages documentés, autorisation de poursuivre | **PARTIAL** |
| **M1** | Qualification réelle de Claudex (T01–T10 + N1, N2) | M0 satisfait + autorisation + accès VPS | Collaboration réelle dans les deux configurations, preuves, authentifications autorisées (`M1_QUALIFICATION.md`) | NOT_STARTED |
| **M2** | Orchestration Mon-Dev-Z12 | M1 PASS + autorisation | Un workflow complet exécuté et repris sans transfert manuel entre les deux IA | NOT_STARTED |
| **M3** | Intégration d'Assistant Frontend | M2 | Une réalisation frontend utilisant réellement Assistant Frontend, audit avant et après exécution | NOT_STARTED |
| **M4** | Prototype full-stack (gestion des stocks) | M3 | Application réelle (frontend d'Assistant Frontend, backend de Claude et Codex), preview et tests | NOT_STARTED |
| **M5** | Construction du Studio | M4 | Créer, modifier et prévisualiser une application depuis le navigateur sans transfert manuel | NOT_STARTED |
| **M6** | Robustesse, sécurité et Red Team | M5 | Aucun défaut critique connu non résolu ; barrières de sécurité testées réellement | NOT_STARTED |
| **M7** | Benchmark de valeur ajoutée (configurations A–D) | M6 | Valeur démontrée de la collaboration et de l'expertise frontend | NOT_STARTED |
| **M8** | Livraison et qualification finale | M7 | Plateforme personnelle exploitable, reproductible et vérifiée | NOT_STARTED |

Hébergement initial sur le VPS ; Vercel reste une option évolutive (cahier C06). Tant que M1 n'est pas PASS : **NO-GO production**.

## Correspondance avec l'ordre d'exécution maître (25 novembre 2026)

L'ordre d'exécution maître désigne les lots par une numérotation courte. Elle se rattache au plan directeur ainsi, sans renumérotation :

| Ordre d'exécution maître | Lot du plan directeur |
|---|---|
| M0 finalisation | M0 |
| M1 qualification du moteur (T01–T10) | M1 |
| M2 orchestration | M2 |
| M3 premier prototype full-stack (gestion des stocks) | **M3 (intégration d'Assistant Frontend) puis M4 (prototype)** |
| Studio Web | M5 |
| Red Team, qualification finale | M6 à M8 |

## Feuille de route (vue d'ensemble)

1. Architecture et vision : validées conceptuellement (D9 figée).
2. M0 — finalisation : en cours.
3. M1 — Claude, Codex et Claudex : prochaine priorité.
4. Orchestration et intégration d'Assistant Frontend : M2 et M3, après qualification du moteur.
5. Premier prototype full-stack : M4.
6. Studio web inspiré de Lovable : M5.
7. Audit, Red Team et qualification finale : M6 à M8.

## Placement des éléments du cahier

| Élément du cahier v1.1 | Lot |
|---|---|
| Socle sécurisé (trois environnements, sandbox, preview isolée, API sécurisée) | M2 (construction), M6 (tests négatifs) |
| Persistance, checkpoints, reprise (C08) | M2 |
| Sélecteur de 4 modes de rôles, double audit câblé, EVV proportionné (C01, C04, C09) | M2 |
| Trois parcours frontend (C05) | M3 |
| Benchmark à 4 configurations (C12) | M7 (protocole : `BENCHMARK.md`) |
| Export du code, suivi des phases | M4 et M5 |

## Passage en production

Critères d'acceptation du cahier §7, détaillés dans `CRITERES_ACCEPTATION.md` et au §13.3 du plan directeur. Tant que M1 n'est pas PASS : **NO-GO**.
