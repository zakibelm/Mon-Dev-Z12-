# Un fichier de tests qui bloque est nommé (26 déc. 2026)

- **Problème** : TaxiGo a perdu trois constructions sur « delai depasse ». Un seul fichier de tests ne se terminait pas ; le banc coupait toute la suite à 240 s et ne rendait aucun nom. Le blocage cachait de vrais échecs (22 tests sur 34 dans `api.test.cjs`).
- **Action** : `ops/lib/prove.py` donne à node un délai par fichier (200 s). Le fichier bloqué est arrêté et nommé (« ne se termine pas ») ; les autres échecs gardent leur titre et leur message. Si le délai global de 240 s tombe quand même, les résultats déjà sortis sont rendus, marqués « résultats partiels ». Même lecture pour le constructeur (`mondev-essais`) et pour les preuves.
- **Bénéfice** : le constructeur sait quoi corriger dès le premier tour.
- **Inchangé** : aucun seuil assoupli. Un fichier bloqué reste un échec.
- **Tests** : `ops/tests/test_test_bloque_nomme.py`.
- **Limite** : un fichier de tests normal ne doit pas dépasser 200 s (le plus long mesuré : 90 s, tests navigateur de TaxiGo).
