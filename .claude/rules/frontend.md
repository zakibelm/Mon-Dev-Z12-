---
paths:
  - "apps/web/**"
  - "apps/prototype/**"
---

# Interface

- L'expertise frontend vient d'Assistant Frontend, utilisé tel quel (casquette `expert-frontend`) : ne pas réécrire ses règles ici, les appliquer.
- Règles permanentes de `docs/REGLES-FRONTEND.md` : variantes A et B vraiment différentes (A garde la direction choisie, B change fond, accent, titres et corps) ; en mode full stack, l'interface n'appelle que les endpoints du contrat (`CONTRAT.md`, `contrat/exemples.json`).
- Planchers : contraste AA, `prefers-reduced-motion` respecté, aucune erreur console, pas de débordement en mobile, tablette et bureau.
- Tests : `node --test apps/web/tests/*.test.cjs` ; les tests `*.navigateur.test.cjs` sautent si le navigateur est absent, ce qui fait un contrôle INCONNU, pas RÉUSSI.
