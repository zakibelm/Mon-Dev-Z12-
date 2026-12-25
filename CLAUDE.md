# Mon-Dev-Z12

Plateforme personnelle de développement full-stack (alternative à Lovable) : Claude et Codex alternent exécuteur et auditeur grâce à **Claudex Loop**, avec l'expertise frontend d'**Assistant Frontend**, utilisé tel quel.

**Statut** : M0 PARTIAL, M1 en préparation, production **NO-GO**. Repartir toujours du dernier état réellement vérifié (`docs/PROJECT_HANDOFF.md`).

## Où se trouve quoi

| Chemin | Rôle |
|---|---|
| `apps/web/` | interface (atelier, bilan, publication) ; tests `apps/web/tests/*.test.cjs` |
| `apps/server/` | API (`server.cjs`, rôles, publication) ; tests `apps/server/tests/` |
| `apps/prototype/` | service de prototypes vivants |
| `ops/` | scripts du serveur (`mondev-*`, `orch/`, systemd, nginx, sudoers, AppArmor) ; tests `ops/tests/` |
| `vendor/claudex-loop/` | copie de Claudex Loop (MIT) à un SHA figé : ne pas modifier |
| `vendor/assistant-frontend` | sous-module vers Assistant-frontend- (privé, absent de la CI) : ne pas modifier ici |
| `docs/` | cahier des charges, plan directeur, SOP, sécurité, décisions, critères C01–C12, rapports |

Ergonomie de toute interface construite ou corrigée (sections entières à l'écran, menu latéral, aucun texte coupé) : skill `.claude/skills/ergonomie-interface/SKILL.md`, prioritaire, en plus des règles d'Assistant Frontend.

Pour piloter un projet de bout en bout avec l'exécuteur (étapes, arrêts prévus et solutions, messages types, validation à 95 %) : skill `.claude/skills/pilotage-mon-dev/SKILL.md`.

Après tout changement de `apps/web` ou `apps/server`, essayer Mon Dev pour de vrai avant de dire que ça marche : skill `.claude/skills/verify/SKILL.md`.

À lire avant un lot : `docs/SOP.md` (procédures, section 22 « Instructions permanentes »), `docs/PLAN_DIRECTEUR.md`, `docs/CRITERES_ACCEPTATION.md`. Avant une interface : `docs/REGLES-FRONTEND.md`. Avant ops ou sécurité : `docs/SECURITY.md`, `docs/FICHIERS_SENSIBLES_ET_RELECTURE.md`.

## Règles

Les règles communes avec Assistant-frontend sont dans `.claude/rules/communes.md` (copie identique de la source d'Assistant-frontend, ne pas la modifier ici). En plus, propres à ce projet :

- **Périmètre** : ne pas transformer le projet en chantier d'amélioration d'Assistant Frontend ; ne pas créer d'assistant backend autonome (le backend est écrit par Claude et Codex) ; ne pas modifier les dépôts sources (`vendor/`) sans autorisation.
- **Audit contradictoire** : les propositions importantes et les livrables significatifs passent par l'auditeur, qui juge sur le diff et les fichiers, jamais sur le rapport de l'exécuteur.
- **EVV** (exécuter, vérifier, valider), proportionné au risque. Gravités : critique (bloque), significative (corriger ou compromis documenté), mineure, préférence (décision de l'utilisateur).
- **Abonnements seulement** : mécanismes officiels des abonnements personnels, aucune clé d'API IA supplémentaire. Les appels au modèle ne partent qu'avec le feu vert (`/etc/mondev/turns-enabled`), retiré après chaque passage. Depuis D17, le clic de Zaki sur une action de l'Atelier vaut feu vert pour ce seul passage : l'orchestrateur le pose et le retire ; l'interrupteur d'urgence `/etc/mondev/turns-blocked` bloque tout.
- **Modes d'autonomie** (manuel, par phase, automatique), résumé visuel du plan, règle n8n et auto-correction à trois hypothèses : `docs/MODES_AUTONOMIE.md`. Les commandes destructrices sont bloquées par le hook `.claude/hooks/garde-destructif.py` dans tous les modes.
- **Traçabilité** : historique, décisions (`docs/DECISIONS.md`), preuves et checkpoints conservés ; rapport après chaque lot dans `docs/reports/`, `docs/PROJECT_HANDOFF.md` mis à jour.

## Contrôles

Ceux de la CI (`.github/workflows/tests.yml`), à lancer avant de dire qu'un changement marche :

```bash
node --test apps/web/tests/*.test.cjs apps/server/tests/*.test.cjs apps/prototype/tests/*.test.cjs ops/tests/*.test.cjs
python3 -m unittest discover -s ops/tests
```

Plus la vérification de syntaxe des scripts `ops/mondev-*` et `ops/orch/*` décrite dans la CI.

## Langue

Français partout : réponses, documents, commentaires, commits.
