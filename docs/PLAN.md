# PLAN — séquence d'exécution et correspondance avec les lots historiques

## Séquence validée (25 novembre 2026)

| Lot | Objet | Condition d'entrée | Sortie vérifiable | Statut |
|---|---|---|---|---|
| **M0** | Sources intégrées, documents, vérifications | — | `PROJECT_HANDOFF.md`, rapport de lot | **PARTIAL** |
| **M1** | Qualification réelle du moteur Claudex (T01–T10) | M0 satisfait + autorisation du propriétaire | Gate M1 (`M1_QUALIFICATION.md`) | NOT_STARTED |
| **M2** | Orchestration minimale : recevoir une demande, ouvrir un projet, décomposer, attribuer les rôles, lancer Claudex, appeler Assistant Frontend (frontend), lancer le backend directement avec Claude ou Codex, organiser audits et corrections, conserver décisions, checkpoints, livrables, gérer les interruptions | M1 PASS + autorisation | Un projet traité de bout en bout, journalisé | NON DÉMARRÉ |
| **M3** | Premier prototype full-stack : gestion des stocks (tableau de bord, produits, recherche, filtres, formulaires, responsive ; API réelle, base persistante, création/modification/suppression, validation, erreurs) | M2 validé | Preview réelle, tests réussis, code exportable, audits indépendants | NON DÉMARRÉ |
| **Studio** | Interface inspirée de Lovable (fil à trois rôles, preview, Preview/Code, historique, reprise, rôles, bibliothèque frontend, connecteurs, suivi, export) | M3 validé | Parcours complet sur tablette | NON DÉMARRÉ |
| **Red Team** | Audit, tests d'isolation négatifs, qualification finale | Studio | Critères C11 du cahier | NON DÉMARRÉ |

Hébergement initial sur le VPS ; Vercel reste une option évolutive (cahier C06).

## Correspondance avec les lots M0–M8 du plan directeur

**Le plan directeur original est introuvable** (dépôt, GitHub, Drive, Notion, conversations). Le 30 novembre 2026, le propriétaire a décidé de ne pas bloquer sur sa recherche : un **nouveau plan directeur**, `PLAN_DIRECTEUR_V2.md`, le remplace, avec `CRITERES_ACCEPTATION.md` à la place de l'addendum. La numérotation M0–M3 / Studio / Red Team de ce plan est désormais la référence ; les anciens lots M0–M8 ne sont plus utilisés. Si l'original est retrouvé, il sera réconcilié, pas substitué.

Placement des éléments du cahier dans la séquence :

| Élément du cahier v1.1 | Où il se place dans la séquence |
|---|---|
| Socle sécurisé (trois environnements, sandbox, preview isolée, API sécurisée) | M2 |
| Persistance, checkpoints, reprise (C08) | M2 |
| Sélecteur de 4 modes de rôles, double audit câblé, EVV proportionné (C01, C04, C09) | M2 |
| Trois parcours frontend (C05) | M2 (entrée) et M3 (démonstration) |
| Benchmark à 4 configurations (C12) | Après M3 (protocole : `BENCHMARK.md`) |
| Export du code, suivi des phases | M3 et Studio |

## Passage en production

Tous les critères d'acceptation du §7 du cahier. Tant que M1 n'est pas PASS : **NO-GO**.
