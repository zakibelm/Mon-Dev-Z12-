# SOURCE_MANIFEST — sources intégrées (M0)

Date de relevé : 25 novembre 2026.

| | Claudex Loop | Assistant Frontend |
|---|---|---|
| Dépôt | https://github.com/chaseai-yt/claudex-loop | https://github.com/zakibelm/Assistant-frontend- |
| Visibilité | public | **privé** |
| Branche relevée | `main` | `main` (branche par défaut du dépôt depuis le 17 décembre 2026 ; avant : `ccr-9b5832cc-g65xj5`) |
| SHA exact | `53cddc42e39346fb8c6d5d612281a3b1add14e66` (2026-10-14) | `e080b8a5d9c0590d4c2241d1866c9c8c1f0e935b` (2026-12-17 ; avant : `728aaf9`, 2026-11-21) |
| Licence | MIT (© 2026 Chase AI) | Dépôt sans fichier LICENSE propre ; `LICENCES.md` liste les licences des skills (voir ci-dessous) |
| Mode d'intégration | **Copie** dans `vendor/claudex-loop/` (sans historique git) | **Sous-module** `vendor/assistant-frontend` épinglé au SHA ci-dessus |
| Pourquoi ce mode | Public + MIT : copie autorisée, auditable dans ce dépôt | Dépôt privé, ce dépôt est public : copier les fichiers exposerait le code. Le sous-module n'expose que l'URL et le SHA |

## Exception : les règles communes (`.claude/rules/communes.md`)

Seul fichier repris d'Assistant Frontend en clair : `.claude/rules/communes.md`, règles de travail écrites pour les deux projets (langue, honnêteté des résultats, décisions de l'utilisateur, garde-fous, façon de travailler). Il ne contient aucun code. La source est dans Assistant Frontend (`.claude/rules/communes.md`, fusionnée dans `main` au commit `21df9ef`) ; la copie est identique octet pour octet (vérifiée le 17 décembre 2026) et `ops/tests/regles-communes.test.cjs` la compare à la source quand le sous-module est présent.

Le sous-module est épinglé à `e080b8a` (`main` d'Assistant Frontend au 17 décembre 2026 ; avant : `728aaf9`, ancêtre de ce commit). `ops/mondev-turn` y lit l'agent `expert-frontend` et les skills et copie `.claude` dans chaque projet construit. Depuis que l'atelier versionne ses réglages, cette copie écarte `.claude/settings.json`, `.claude/settings.local.json`, `.claude/hooks` et `.claude/rules` (`FRONT_EXCLUS`, test `ops/tests/test_copie_front.py`) : leurs hooks visent `outils/garde-fous.cjs` et impeccable, absents d'un projet construit. Seuls `agents/` et `skills/` passent.

## Licence de Claudex Loop (vérifiée le 25 novembre 2026)

MIT, © 2026 Chase AI. Des parties (acte 1 « grill » de deux skills hérités, `CONTEXT-FORMAT.md`, `ADR-FORMAT.md`) sont adaptées de https://github.com/mattpocock/skills (MIT, © 2026 Matt Pocock) ; garder le `LICENSE`, les `THIRD-PARTY-NOTICES.md` des skills et `ACKNOWLEDGMENTS.md` dans la copie. La copie `vendor/claudex-loop/` est identique octet pour octet au SHA `53cddc42…` (contrôlé par `diff -r`).

## Licences à respecter (Assistant Frontend, d'après son `LICENCES.md`)

| Skill | Licence | Obligation |
|---|---|---|
| Hallmark, Motion design, Web Interface Guidelines | MIT | Garder copyright et licence |
| Impeccable, frontend-design | Apache 2.0 | Garder `LICENSE`/`NOTICE.md`, signaler les modifications |
| Unslop | CC BY 4.0 | Créditer Damir Sokolovsky (@heydamir) avec lien vers https://github.com/heydamir/unslop |
| Photos de Hallmark | Variable (CC0, CC BY, CC BY-SA…) | Créditer chaque photo utilisée |

**Action ouverte :** le dépôt Assistant-frontend- n'a pas de licence propre sur son code (outils, agents `expert-frontend`, skill `refonte`). Tant que c'est ton code personnel, aucun blocage ; à trancher si le projet est un jour distribué.

## Reproduire l'état exact

```bash
git clone --recurse-submodules https://github.com/zakibelm/Mon-Dev-Z12-.git
# ou, après un clone simple :
git submodule update --init   # exige un accès GitHub au dépôt privé (jeton ou clé de déploiement)
```

## Mettre à jour une source (jamais automatiquement)

1. Relever le nouveau SHA, lire le diff.
2. Audit décisionnel (cahier §3.1) avant de changer l'épinglage.
3. Mettre ce manifeste à jour dans le même commit.
