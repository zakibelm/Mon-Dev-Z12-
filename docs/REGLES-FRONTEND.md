# Regles permanentes etape front-end 2 (variantes A/B)
- A garde la palette et les polices de la direction choisie ; B DOIT differer : fond clair, accent autre (vert profond ou terracotta), titres a empattements, corps different.
- Regle injectee dans FRONT2 (ops/mondev-turn) ; append_plan REMPLACE le bloc 'Etape front-end N' a chaque relance (sinon l'ancien bloc restait).
- Controle serveur ab_check apres le tour : si --fond, --accent, --titres sont identiques sur 2 criteres ou plus, phase revient a front1_choisi avec message 'Variantes trop semblables'.
- Appels modele : uniquement avec feu vert explicite (/etc/mondev/turns-enabled), retire apres chaque run.

# Mode Full stack
- Ordre : revue -> Definir le contrat front-back (CONTRAT.md + contrat/exemples.json, preuve automatique) -> conception interface (casquette expert-frontend) qui n appelle que les endpoints du contrat.
- Modes : Auto (mots-cles, corrigeable), Code (aucune etape design), Front-end, Full stack.
