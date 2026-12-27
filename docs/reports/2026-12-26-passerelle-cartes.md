# Passerelle « cartes » : vraies adresses et vraies distances (26 déc. 2026)

- **Problème** : un projet n'a pas de réseau. TaxiGo ne connaissait que cinq adresses d'essai.
- **Action** : `apps/prototype/cartes.cjs` (deux questions permises, D22), branchée au lancement d'un prototype ou d'un back-end de production ; `ops/mondev-cartes` prépare et lance OSRM, joignable seulement depuis le serveur.
- **Bénéfice** : toutes les adresses du Québec, sans clé, sans service payant, et sans ouvrir Internet aux projets.
- **Tests** : `apps/prototype/tests/cartes.test.cjs`.
- **Pas automatique** : la mise à jour des routes (relancer `mondev-cartes preparer`, une ou deux fois par an).
- **À faire dans TaxiGo** : brancher ses deux fournisseurs sur `CARTES_SOCKET`.
