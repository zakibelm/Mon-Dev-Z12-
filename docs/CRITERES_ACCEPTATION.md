# CRITERES_ACCEPTATION — corrections C01–C12 rattachées à des tests vérifiables

Date : 30 novembre 2026. Document **nouveau**, qui sert de document de travail à la place de `ADDENDUM_V1.1.md` (introuvable). Il ne reprend pas le texte de l'addendum : il traduit en tests ce que le cahier v1.1 en dit. Les numéros **C03** et **C07** ne sont cités nulle part dans le cahier : leur contenu est **inconnu** et n'est pas inventé ici. Tous les statuts sont `NON ÉPROUVÉ` tant qu'un test réel n'a pas été exécuté.

## 1. Corrections C01–C12

| Réf. | Exigence (source : cahier v1.1) | Test vérifiable | Preuve attendue | Lot | Statut |
|---|---|---|---|---|---|
| C01 | Double audit : décisionnel avant exécution, d'exécution après (§3.1) | Une proposition d'Assistant Frontend est contestée et améliorée par l'autre fournisseur **avant** tout développement | Échange réel, décision justifiée | M1 (T07, T08) | NON ÉPROUVÉ |
| C02 | Trois environnements séparés ; le Studio ne parle jamais aux CLI (§5) | Application générée hostile : ne lit aucun identifiant, n'atteint aucun autre projet, ne contrôle pas le VPS | Journal des tentatives et échecs | Red Team | NON ÉPROUVÉ |
| C04 | Quatre modes de rôles, Automatique par défaut ; aucun modèle ne valide son propre travail (§3.2) | Deux configurations de rôles testées ; changement de rôle visible et journalisé | Journal des rôles | M1 (T05, T06), M2 | NON ÉPROUVÉ |
| C05 | Réutilisation réelle des capacités d'Assistant Frontend ; trois parcours (§3.3) | Bibliothèque, demande directe, carte blanche passent par le même mécanisme contradictoire | Trois parcours exécutés | M2 (entrée), M3 | NON ÉPROUVÉ |
| C06 | MVP tout sur le VPS ; Vercel seulement si bénéfice démontré (§2 A3) | Mesure avant/après de la séparation | Chiffres comparés | Après Red Team | NON ÉPROUVÉ |
| C08 | Le fil n'est pas la seule mémoire ; reprise après interruption (§6) | Checkpoint réellement restauré après fermeture du navigateur, changement d'appareil, redémarrage du VPS | État restauré sans rejouer d'action externe incertaine | M2, Red Team | NON ÉPROUVÉ |
| C09 | EVV proportionné : Critique, Significatif, Mineur ; 3 cycles (normal) ou 5 (structurant) (§3.4) | Un défaut Critique bloque ; un Significatif est présenté ; un Mineur ne bloque pas ; arrêt anticipé testé | Classement et décisions journalisés | M2 | NON ÉPROUVÉ |
| C10 | Rôles identifiables par couleur **et** libellé (§4) | Libellé « Claude · exécuteur » présent, couleur qui suit le rôle lors d'une inversion | Capture d'écran | Studio | NON ÉPROUVÉ |
| C11 | Critères d'acceptation de production (§7) | Voir le tableau 2 | Voir le tableau 2 | Red Team | NON ÉPROUVÉ |
| C12 | Benchmark à 4 configurations A–D, seuils fixés avant les essais (§8) | Mêmes briefs et critères sur A, B, C, D | Résultats chiffrés | Après M3 | NON ÉPROUVÉ |
| C03, C07 | Non cités dans le cahier | — | À compléter si l'addendum est retrouvé | — | INCONNU |

## 2. Les 15 critères d'acceptation de production (cahier §7)

| # | Critère | Test | Lot |
|---|---|---|---|
| 1 | Deux dépôts accessibles et versionnés | `git ls-tree` (gitlink + copie) et accès au sous-module depuis le VPS | M0, M1 |
| 2 | Deux CLI réellement authentifiées | `claude auth status`, `codex login status`, exécution minimale réelle | M1 (T02, T03) |
| 3 | Usage des abonnements autorisé et vérifié | `COMPLIANCE.md` à jour, confirmation écrite d'Anthropic, statut non `NOT_VERIFIED` | Avant M1 |
| 4 | Deux configurations de rôles testées | Les deux sens exécuteur/auditeur | M1 (T05, T06) |
| 5 | Audit décisionnel démontré sur une proposition frontend | Voir C01 | M1 (T08) |
| 6 | Audit d'exécution démontré sur un livrable réel | Audit du prototype par l'autre fournisseur | M3 |
| 7 | Trois parcours frontend fonctionnels | Voir C05 | M3 |
| 8 | API et base de données réelles | Création, lecture, modification, suppression sur base persistante | M3 |
| 9 | Preview exécutable | Application servie dans la sandbox, depuis une origine distincte | M3 |
| 10 | Tests critiques réussis | Suite de tests du prototype | M3 |
| 11 | Zéro défaut critique non résolu | Rapport EVV sans entrée Critique ouverte | Red Team |
| 12 | Tests d'isolation négatifs réussis | Voir C02 ; inclut la lecture des identifiants des CLI (exigence E2) | Red Team |
| 13 | Checkpoint réellement restauré | Voir C08 | M2, Red Team |
| 14 | Export exploitable | Le code exporté se construit et se lance ailleurs | M3 |
| 15 | Zéro facturation non autorisée | Relevés d'usage et de facturation avant/après ; test négatif d'une fausse clé API (exigence E1) | M1 à Red Team |

Règle : les tests simulés servent au développement, jamais de preuve d'intégration (cahier §7).
