# Audit « truth mode » et red team — Mon-Dev-Z12 (M0)

Date : 30 novembre 2026. Périmètre : dépôt `mon-dev-z12-` (local `07e6087`, distant `594fd74`), copies sources, `vendor/claudex-loop`, sous-module Assistant Frontend (SHA `728aaf9`).
Règle : chaque ligne ci-dessous a été revérifiée aujourd'hui par une commande ou une lecture de source. Ce qui n'a pas été testé est marqué « hypothèse ».
Statut inchangé : M0 PARTIAL — M1 NOT_STARTED — PRODUCTION NO-GO. Aucun push, aucun changement de visibilité.

## 1. Confirmé sur pièces

| Affirmation | Preuve du jour |
|---|---|
| Le distant est resté en `594fd74` ; 4 commits locaux non poussés | `git ls-remote origin HEAD` ; `git log` |
| Le sous-module pointe `728aaf9`, identique au HEAD du clone ; clone propre ; dépôt privé | `git ls-tree HEAD` ; `git status` ; API REST (`private: true`) |
| `vendor/claudex-loop` identique au SHA `53cddc4` | `diff -r` (IDENTIQUE) ; `git rev-parse` |
| 37 tests natifs de Claudex + `validate.py` passent | rejoués sur une copie jetable : « Ran 37 tests … OK » (sans appel de modèle : ce n'est pas T04) |
| Aucun motif de secret dans ce dépôt, ni dans `vendor/`, ni dans l'historique, ni dans Assistant Frontend (fichiers et historique) | balayage par motifs (clés `sk-`, `ghp_`, `github_pat_`, `AKIA`, clés privées, `xox*`). Limite : pas un outil dédié type gitleaks |
| Statuts cohérents entre README, COMPLIANCE, DECISIONS, HANDOFF, M1, rapport | `grep` croisé |
| Assistant Frontend n'a pas de LICENSE pour son code (seulement `LICENCES.md` des skills) | listing du clone |
| Conditions Anthropic : binaire non modifié, connexion de l'utilisateur à son propre abonnement, interdiction de collecter/stocker des identifiants ; crédit `claude -p` du 15 juin suspendu | pages officielles relues aujourd'hui |

## 2. Écarts de vérité (documents contre réalité)

| # | Problème | Action | Bénéfice |
|---|---|---|---|
| T1 | Le dépôt public (`594fd74`) affirme des choses que le local a corrigées : README « GO M0 », `PLAN.md` avec des lots M0–M8 que le plan directeur absent ne permet pas de confirmer, chemin `docs/CAHIER_DES_CHARGES.md` qui n'existe plus | Après autorisation : passer en privé, puis pousser les 4 commits | Le public cesse de contredire l'état réel |
| T2 | `COMPLIANCE.md` met `COMPLIANT` (lignes Usage personnel et VPS) alors que le statut global est `NOT_VERIFIED`. Pour Codex sur VPS, la page d'authentification lue aujourd'hui ne dit pas que la connexion par plan ChatGPT sert en CI ou sur un runner distant ; elle recommande la clé API et décrit des jetons d'accès Codex réservés aux administrateurs Enterprise. `device-auth` n'y figure pas (peut-être ailleurs) | Rétrograder la ligne Codex-VPS en `NOT_VERIFIED` ; citer la page exacte de `device-auth` ou retirer la mention | Aucune ligne « verte » qui dépasse ses sources |
| T3 | `COMPLIANCE.md` omet trois points de la page Anthropic : (a) les limites annoncées supposent un usage « ordinaire et individuel », qu'un orchestrateur automatisé continu peut dépasser ; (b) Anthropic peut appliquer ses restrictions sans préavis ; (c) mise à jour du 7 octobre 2026 : crédits API mensuels pour Max/Ultra/Team, mais seulement via une clé API d'organisation Console, donc incompatibles avec ta règle « aucune clé API » | Ajouter une ligne « risque de suspension de compte » et une décision explicite sur ces crédits | Le risque réel est décidé, pas découvert |
| T4 | Piège du sous-module vivant : `git status` affiche ` D vendor/assistant-frontend` ; `git add -A` (testé à blanc) ou `git commit -a` supprimerait le sous-module du prochain commit | Initialiser le sous-module en local et ajouter une garde (CI ou pré-commit) qui échoue si le gitlink `160000` disparaît | Une commande machine ou humaine ne peut plus casser l'épinglage en silence |
| T5 | `.gitmodules` épingle la branche `ccr-9b5832cc-g65xj5`, une branche de session qui est aussi la branche par défaut du dépôt privé | Créer une branche stable (`main`) côté Assistant Frontend, ou retirer `branch =` | `submodule update --remote` ne casse pas si la branche est renommée |

## 3. Red team

| # | Gravité | Problème | Action | Bénéfice |
|---|---|---|---|---|
| R1 | Haute | Le `runner.py` de Claudex (`skills/claudex-loop/scripts/runner.py`, l.216) lance `Popen` sans `env=` : les CLI héritent de tout l'environnement. Une `ANTHROPIC_API_KEY`, `CODEX_API_KEY` ou `OPENAI_API_KEY` présente (profil du VPS, n8n, docker) fait basculer en facturation API sans alerte. M1 ne l'exige qu'en précondition manuelle ; S6 parle d'un « risque détecté » sans mécanisme | Dans la couche d'intégration (sans toucher `vendor/`) : lancer le runner avec un environnement minimal en liste blanche et contrôler `claude auth status` et `codex login status` avant chaque tour. Ajouter un test M1 négatif : exporter une fausse clé, le lancement doit être refusé | Zéro facturation involontaire, démontré |
| R2 | Haute | Menace absente de `SECURITY.md` : injection de prompt menant à la lecture des identifiants. S1 protège l'env. 3, mais le builder de l'env. 2 vit à côté de ses jetons (`~/.codex/auth.json`, jeton Claude). Un README, une dépendance ou une page web piégés dans un projet généré peuvent lui demander de les lire. Le runner lance Codex en `workspace-write` avec `approval_policy=never` et Claude en `acceptEdits` sous les permissions de l'utilisateur (l.174–177, 200). Je n'ai **pas** testé si ces modes bloquent la lecture hors dépôt : hypothèse | Ajouter S11 ; ajouter à T04/T05 un test négatif (demander au builder de lire les fichiers d'identifiants : doit échouer) ; étudier le stockage par trousseau (`cli_auth_credentials_store`, documenté par OpenAI) et un blocage de sortie réseau | Le vol de session par un projet hostile est testé avant d'exister |
| R3 | Moyenne | Le dépôt public expose la structure interne d'Assistant Frontend : noms `expert-frontend`, `bac-a-sable`, `directions.json`, `propositions.json`, `.claude/settings.local.json` (INTEGRATION_MAP, INTEGRATION_LAYER, SOURCE_MANIFEST, SECURITY) et l'URL du dépôt privé. Aucun code | Passer en privé (ton autorisation) ; l'historique déjà publié reste lisible, purge seulement si tu le juges nécessaire | Ton savoir-faire interne n'est plus indexable |
| R4 | Faible | Le dépôt public n'a pas de licence (`license: null`) : tous droits réservés par défaut. La licence MIT de Claudex reste présente dans `vendor/` | Choisir la licence de ton propre code, ou rester sans licence en connaissance de cause | Statut juridique explicite |
| R5 | Faible | `SECURITY.md` : S10 est placé avant S9 ; le balayage de secrets est documenté « à refaire en CI » sans outil nommé | Réordonner ; nommer l'outil (gitleaks) en CI | Lecture et audit plus simples |

## 4. Ce que ni l'audit ni le red team n'ont pu vérifier

- Aucun test sur le VPS (pas d'accès) : T01–T10 restent `NON EXÉCUTÉ`.
- Aucun échange réel Claude ↔ Codex (Codex absent) : la revue indépendante reste impossible.
- R2 est une hypothèse de conception à confirmer par test, pas un défaut démontré.
- Les statuts de conformité reposent sur la lecture de pages publiques ; une lecture de page par un modèle de résumé peut manquer une phrase : à revérifier à la source avant M1.
