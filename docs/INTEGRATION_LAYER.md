# INTEGRATION_LAYER — couche d'intégration minimale (spécification)

**Spécification seulement : aucun code, aucun service ajouté en M0.** Ce document remplace la version précédente, trop centrée sur Assistant Frontend.

## Principe

Mon-Dev-Z12 est la plateforme. Claudex Loop pilote la collaboration Claude–Codex sur tout le cycle. Assistant Frontend est une **brique spécialisée** utilisée pour la partie frontend, telle quelle :

- son dépôt n'est jamais modifié ;
- ses skills, outils et agents s'exécutent dans leur environnement natif (Claude Code) lorsque c'est pertinent ;
- aucune conversion de ses skills vers Codex n'est exigée ;
- l'indépendance de l'audit est obligatoire, la duplication des outils entre fournisseurs ne l'est pas.

## Besoins réels de la couche

| Besoin | Réponse minimale |
|---|---|
| Lancer Assistant Frontend sur un projet | Exécuter son circuit dans le workspace du projet, sous Claude Code, dans l'env. 3 |
| Récupérer ses propositions et livrables | Lire les fichiers qu'il produit (directions, variantes, livrable, rapports de contrôle) |
| Soumettre le tout à l'audit contradictoire | Fournir ces fichiers à l'autre fournisseur via Claudex Loop, avant puis après l'exécution |
| Rapporter les objections | Les consigner et les présenter à Zaki ; la décision finale reste la sienne |

Si Codex est exécuteur d'une phase frontend, il peut travailler sur les livrables ou les lire, mais rien n'oblige à lui faire exécuter les outils d'Assistant Frontend : Claude les exécute, Codex audite.

## Adaptateurs

Aucun adaptateur n'est développé tant qu'une incompatibilité réelle n'empêche pas le fonctionnement. Toute incompatibilité constatée en M1 ou plus tard est consignée dans `DECISIONS.md` avec la preuve, puis traitée.

## Parcours frontend (cahier §3.3)

Bibliothèque guidée, demande directe et expert frontend / carte blanche passent par le même audit contradictoire. À vérifier au moment de les construire : Assistant Frontend n'expose aujourd'hui que son circuit `/refonte` ; les trois parcours seront des façons de préparer le brief envoyé à ce circuit.
