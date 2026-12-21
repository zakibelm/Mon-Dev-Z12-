# Correctifs après le test de bout en bout (21 décembre 2026)

Test mené sur le VPS (projet « Test bout en bout », Full stack, espace Supervisé) : arrêt à l'étape 3 sur 7, au contrat front ↔ back.

| # | Problème constaté | Correctif | Preuve |
|---|---|---|---|
| 1 | L'étape Contrat ajoutait sa section à PLAN.md après l'approbation ; claudex-loop refusait (« Plan changed after approval »), le Full stack ne pouvait pas construire | Les consignes des étapes contrat et front-end passent au constructeur par `--feedback` (fichier temporaire lisible par orch-exec) ; PLAN.md n'est plus modifié après la revue | `ops/tests/test_etape_contrat.py` |
| 2 | Le choix par défaut de la clarification proposait « Maquette sans envoi » alors que la demande disait SQLite | Le défaut suit la demande : base de données si elle est nommée, courriel s'il l'est | idem |
| 3 | Verdicts et remarques de Codex en anglais | Consigne de revue : rédiger en français, mot-clé du verdict inchangé | idem |
| 4 | Après un échec qui laisse le même état et le même message, les boutons restaient grisés | La carte se redessine aussi quand l'heure de début ou de fin de l'étape change | relecture du code ; à confirmer à l'écran |
| 5 | Ancienne version gardée par le navigateur après un déploiement | `ops/deploy.sh` remplace `?v=…` des scripts de `index.html` par le commit déployé | idem |

**Non vérifié** : la construction Full stack complète sur le VPS (à relancer après déploiement depuis Git) ; le passage en français dépend du respect de la consigne par le modèle relecteur.
