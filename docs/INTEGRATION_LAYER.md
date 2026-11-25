# INTEGRATION_LAYER — couche entre Claudex et Assistant Frontend (spécification)

**Spécification seulement : aucun code, aucun service ajouté en M0.** La couche vivra dans ce dépôt, hors de `vendor/`, et sera construite après M1.

## Principe

Assistant Frontend reste **intact** (sous-module épinglé, lecture seule). Toute adaptation, tout contrôle croisé et toute traduction entre Claudex et lui passent par la couche. Une amélioration d'Assistant Frontend se fait dans son propre dépôt, selon ses règles, puis on met à jour l'épinglage après audit.

## Ce que la couche permet à Claude et à Codex

| Besoin | Mécanisme prévu |
|---|---|
| Exploiter son orchestrateur | Lancer le circuit `/refonte` d'Assistant Frontend dans un workspace de projet (env. 3), sans le modifier |
| Accéder à ses skills et outils | Mettre à disposition `.claude/agents`, `.claude/skills` et les commandes `npm run …` en lecture seule |
| Utiliser ses bibliothèques | Exposer ses modèles, skills et références comme contexte, avec licences respectées (`SOURCE_MANIFEST.md`) |
| Analyser ses propositions | Récupérer les directions (`directions.html`), variantes et `propositions.json` produites à chaque point de validation |
| Contester ses recommandations | Soumettre ces propositions à l'autre fournisseur via Claudex Loop ; objections consignées |
| Proposer des révisions | Retourner à l'orchestrateur une liste de révisions justifiées ; l'orchestrateur ou Zaki tranche |
| Inspecter les résultats | Après `npm run ci` et la relecture d'Assistant Frontend, audit d'exécution par l'autre fournisseur sur le livrable exact |

## Mécanisme contradictoire : avant et après

1. **Avant (audit décisionnel)** : à chaque point de validation d'Assistant Frontend (directions, puis variantes), le fournisseur qui n'a pas produit la proposition la conteste. Issue : retenir, améliorer, remplacer ou rejeter. Rien n'est construit avant.
2. **Après (audit d'exécution)** : le livrable validé est inspecté par l'autre fournisseur, avec les mesures d'Assistant Frontend (Lighthouse, WCAG, logique métier). Les défauts sont classés critique, significatif ou mineur (cahier §3.4).
3. L'approbation reste liée au livrable exact (empreintes), comme dans Assistant Frontend.

## Les trois parcours (cahier §3.3)

Bibliothèque guidée, demande directe et expert frontend / carte blanche doivent tous passer par le même mécanisme contradictoire. **À vérifier :** d'après sa documentation, Assistant Frontend n'expose aujourd'hui qu'un seul circuit (`/refonte`). Les trois parcours seraient donc des modes d'entrée de la couche, qui préparent le brief avant de lancer ce circuit.

## Risques et réponses

| Problème | Action | Bénéfice |
|---|---|---|
| Les agents et skills d'Assistant Frontend sont écrits pour Claude Code ; un sous-agent n'y peut pas en lancer un autre, l'orchestration reste dans la conversation principale | Le rôle « Claude exécuteur » les utilise tels quels ; pour « Codex exécuteur », tester en M1/M6 la lecture de leurs instructions par Codex, sinon limiter Codex à l'audit sur le frontend | Pas de promesse non vérifiée ; le benchmark configuration D tranche |
| Les points de validation sont humains, pas contradictoires | Insérer la contestation avant chaque point, sans changer la décision finale de Zaki | Audit décisionnel démontré (critère C01) |
| Mise à jour d'Assistant Frontend qui casse la couche | Épinglage par SHA ; mise à jour seulement après audit | Reproductibilité |
