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

## Second passage (21 décembre 2026, après-midi)

Le test est allé au bout sur un projet neuf : contrat écrit sans « Plan changed after approval », 10 contrôles verts (49 tests réussis), prototype ouvert avec 9 contacts et le bouton Remarques. Revues en français et clarification « base de données » confirmées à l'écran.

| # | Problème constaté | Correctif | Preuve |
|---|---|---|---|
| 6 | L'API ne transmettait à l'interface ni l'espace, ni le dossier, ni la mission, ni les heures de l'étape : la liste Dossier restait vide, le filtre Supervisé / Autonome et la carte de mission ne pouvaient pas marcher | `readTurns` transmet `espace`, `dossier`, `debut`, `fin` et une version bornée de `mission` (sans le marqueur du feu vert) | `apps/server/tests/server.test.cjs` |
| 7 | En-tête « Construction en cours » après un échec | La signature de l'en-tête suit aussi l'état et la phase | relecture ; à confirmer à l'écran |
| 8 | Bannière DÉMO absente : elle se masquait dès que l'application avait son propre encadré de démonstration (même attribut `data-mondev-demo`) | Marqueur propre `data-mondev-banniere` ; la bannière s'affiche toujours sur le prototype | test + Chrome |
| 9 | Plan modifié avant le correctif : « Plan changed after approval » sans issue | Le projet repasse en « Plan prêt » avec le message « relance la revue » | `ops/tests/test_etape_contrat.py` |
| 10 | Le constructeur modifiait des tests pendant la correction | Consigne explicite dans le retour de correction : ne modifier aucun test existant | idem |

**Non corrigé, choix assumé** : pas de relance automatique en Supervisé (chaque passage demande le feu vert) ; la mission Autonome relance déjà une construction échouée une fois.
