# Un test indépendant ignoré est nommé au constructeur (26 décembre 2026)

**Constat (TaxiGo)** : 102/102 tests du projet, 16/17 tests indépendants, un test ignoré. Le banc refusait à raison (l'icône du téléphone, REV-72, n'était pas construite), mais ne disait pas quel test. Le constructeur a répondu « preuve inexploitable » deux fois : deux constructions sur trois perdues.

**Changement** (`ops/lib/prove.py`, `ops/mondev-turn`) : un test ignoré ou « à faire » est nommé comme un échec, avec la nature `ignore`, et le constructeur reçoit la consigne de construire ce qui manque. Le seuil ne change pas : un test ignoré reste un refus. Les valeurs du juge restent masquées.

**Reste ouvert** : le constructeur ne peut pas lancer les tests du projet pendant sa construction. C'est un droit à accorder ou non, décision de Zaki.
