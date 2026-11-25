# PROJECT_HANDOFF — état au 25 novembre 2026

## Statuts

**RECENTRAGE ARCHITECTURAL — M0 PARTIAL — PRODUCTION NO-GO.** Mon-Dev-Z12 est la plateforme ; Claudex Loop est son moteur ; Assistant Frontend n'est qu'une brique frontend utilisée telle quelle (voir `ARCHITECTURE.md`, `DECISIONS.md` D9).

| Élément | Statut |
|---|---|
| **M0** | **PARTIAL** : qualification incomplète |
| **M1** | Préparation faite (`M1_QUALIFICATION.md`) ; exécution conditionnée aux critères M0 et à l'autorisation du propriétaire |
| **Production** | **NO-GO** |

| Critère M0 | État |
|---|---|
| Claudex Loop intégré (copie, SHA `53cddc42…`) | Fait, déclaré non testé |
| Assistant Frontend référencé (sous-module, SHA `728aaf9d…`) | Fait, déclaré non testé |
| Neuf livrables M0 | Produits |
| Documents de référence originaux | **Incomplet** : `PLAN_DIRECTEUR.md`, `ADDENDUM_V1.1.md`, `docs/reviews/` absents |
| Conformité des abonnements | `NOT_VERIFIED` (`COMPLIANCE.md`) |
| Revue indépendante par Codex | Non réalisée |
| Tests réels | Non exécutés |

## Problèmes, actions, bénéfices

| Problème | Action | Bénéfice |
|---|---|---|
| Documents de référence absents ; recherche dans tes anciennes conversations sans résultat | Déposer les originaux dans `docs/` (`PLAN_DIRECTEUR.md`, `ADDENDUM_V1.1.md`, `reviews/`) ; je vérifierai alors leur cohérence avec les 9 livrables, sans rien reconstituer | Documentation de référence fidèle |
| Dépôt public, alors que les livrables décrivent l'organisation interne d'Assistant Frontend (noms d'agents, de skills, d'outils) | Décision du propriétaire : passer Mon-Dev-Z12- en privé ; l'historique déjà publié reste consultable tant que rien n'est purgé | Protection de l'architecture et de la propriété intellectuelle |
| Pilotage par interface web non couvert par les conditions officielles | Obtenir une confirmation écrite (Anthropic) et vérifier OpenAI avant M1 ; alternative documentée dans `COMPLIANCE.md` | Décision fondée sur un écrit |
| Codex absent, revue indépendante impossible | L'exécuter en M1 une fois Codex connecté (`PLAN-REVIEW-LOG.md`) | Plan contesté par un second modèle |
| Sous-module privé inaccessible sans jeton | Clé de déploiement ou jeton en lecture seule sur le VPS | Clone complet reproductible |

## Contrôle de confidentialité (fait le 25 novembre 2026)

- Aucun motif de secret (clés, jetons, clés privées) dans les trois commits publiés.
- Aucun fichier d'Assistant-frontend- n'est dans l'arbre : seul un lien de sous-module vers le SHA `728aaf9d…` y figure.
- **Mais** `INTEGRATION_MAP.md` et `SOURCE_MANIFEST.md` décrivent son organisation interne ; c'est d'ailleurs la raison de la recommandation de passage en privé ci-dessus.

## Discipline

Pas de construction du Studio, pas de stack figée, pas de service supplémentaire, aucun push, changement de visibilité ou déploiement sans autorisation du propriétaire.
