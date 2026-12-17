# Mon-Dev-Z12-

Projet **claudex-fullstack-platform** — outil personnel de développement full-stack (alternative à Lovable) où Claude et Codex alternent exécuteur et auditeur, avec l'expertise d'Assistant Frontend.

**Architecture :** Mon-Dev-Z12 est la plateforme ; Claudex Loop est son moteur de collaboration ; Assistant Frontend apporte l'expertise frontend, utilisé tel quel ; Claude Code et Codex développent et auditent l'ensemble.

**Statut :** M0 **PARTIAL** — M1 en préparation — production **NO-GO**.

## Contenu

| Chemin | Rôle |
|---|---|
| `docs/CAHIER_DES_CHARGES_V1.1.md` | Cahier des charges v1.1 |
| `docs/SOURCE_MANIFEST.md` | Sources, SHA exacts, licences |
| `docs/INTEGRATION_MAP.md` | Capacités réutilisables et écarts |
| `docs/INTEGRATION_LAYER.md` | Spécification de la couche entre Claudex et Assistant Frontend |
| `docs/PLAN_DIRECTEUR.md`, `docs/SOP.md` | Plan directeur et procédures (version 2.0, lots M0–M8) |
| `docs/EXIGENCES_TRANSVERSES.md` | Exigences issues de l'audit du 30 novembre |
| `docs/CRITERES_ACCEPTATION.md` | Critères C01–C12 rattachés à des tests (remplace l'addendum introuvable) |
| `docs/reports/` | Rapport de lot M0 et audit « truth mode » / red team du 30 novembre |
| `docs/COMPLIANCE.md` | Conformité des abonnements (statut `NOT_VERIFIED`) |
| `docs/M1_QUALIFICATION.md` | Procédure des 10 tests réels (non exécutés) |
| `docs/ARCHITECTURE.md`, `SECURITY.md`, `PLAN.md`, `DECISIONS.md`, `BENCHMARK.md` | Livrables M0 |
| `docs/PLAN-REVIEW-LOG.md`, `PROJECT_HANDOFF.md` | Revue et passation |
| `vendor/claudex-loop/` | [Claudex Loop](https://github.com/chaseai-yt/claudex-loop) (MIT), copie au SHA `53cddc4` |
| `vendor/assistant-frontend` | Sous-module vers [Assistant-frontend-](https://github.com/zakibelm/Assistant-frontend-) (privé), SHA `e080b8a` (`main`, 17 décembre 2026) |

## Cloner

```bash
git clone --recurse-submodules https://github.com/zakibelm/Mon-Dev-Z12-.git
```

Le sous-module exige un accès GitHub au dépôt privé Assistant-frontend-.
