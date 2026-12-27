# File d'attente des lots (26 décembre 2026)

Demande de Zaki : ne plus attendre entre deux lots ; automatique, sauf blocage (décision D23).

- `apps/server/server.cjs` : `POST /api/turns/<projet>/file` et `/file-retirer` ; la liste et la raison d'arrêt sont dans `/api/turns`.
- `ops/mondev-turn` : `enchainer_file`, appelée à la fin de chaque passage ; un seul lot part à la fois.
- `apps/web/atelier.js` : pendant une étape, « Envoyer » devient « Mettre en file » ; la carte montre la file et sa raison d'arrêt.
- Tests : `ops/tests/test_file_attente.py`, `apps/server/tests/server.test.cjs`, `apps/web/tests/interface-c.navigateur.test.cjs`. Le test qui exigeait une zone d'écriture grisée est changé, car le comportement voulu a changé ; les autres commandes restent grisées.
- À confirmer sur le serveur : premier enchaînement réel (INCONNU au moment de ce rapport).
