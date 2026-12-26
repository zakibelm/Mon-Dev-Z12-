# GSAP livré à chaque projet (25 décembre 2026)

- **Constat** (projet TaxiGo) : `lib/` absent, donc variantes animées sans GSAP. `livrer_libs` ne cherchait que dans le `node_modules` de l'assistant front-end, non installé sur le serveur.
- **Correction** (`ops/mondev-turn`) : si l'assistant front-end ne fournit pas GSAP et ScrollTrigger, la copie déjà livrée avec l'interface de Mon Dev (`/var/www/mondev-site/vendor`) est utilisée. L'assistant front-end garde la priorité ; un `lib/` existant n'est jamais écrasé.
- **Vérifié** : nouveau test (réserve, priorité), 274 tests Python (1 ignoré) et 182 tests Node (16 ignorés, faute de navigateur dans l'environnement), aucun échec.
- **Non vérifié** : un vrai passage sur le serveur. À confirmer par la présence de `lib/gsap.min.js` dans TaxiGo.
