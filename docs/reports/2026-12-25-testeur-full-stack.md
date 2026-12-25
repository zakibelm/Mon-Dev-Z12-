# Rapport du 25 décembre 2026 : testeur indépendant sur un projet Full stack (D19)

Essai sur une copie isolée du salon (VPS, projet et site en ligne intacts) : le testeur a écrit 34 tests en 8 minutes, puis le gel les a refusés.

| Problème | Action | Résultat |
|---|---|---|
| Gel refusé, « Module hors liste autorisée » : le juge relit la base avec `node:sqlite`, que Mon Dev impose aux projets | `node:sqlite` ajouté à la liste du gel | Le juge vérifie les données enregistrées ; `node:vm`, `node:https`, etc. restent refusés |
| Gabarit figé sur `node src/index.js` : le salon démarre avec `serveur.js` | Le banc lit le démarrage réel (`server_entry`) et le donne par `SERVEUR_ENTREE` ; `src/index.js` par défaut | Tout projet accepté par la preuve « smoke » est testable |
| Projet monté en lecture seule : le serveur testé ne pouvait pas créer sa base | Copie jetable dans `/tmp` du bac isolé (`writable_copy`, déjà utilisée par « smoke ») | Le projet ne change pas |
| 2 fausses alertes sur 34 : `overflow: hidden auto` non reconnu, nom de fichier trouvé dans un commentaire | Consigne : retirer les commentaires, accepter les écritures équivalentes, sinon statut partielle ou non_couverte | Moins de blocages injustifiés (effet à mesurer) |

## Contrôles

- `ops/tests/test_testeur_full_stack.py` : 7 tests, RÉUSSI. Sur l'ancien code, aucun ne passe (les 4 tests du banc s'y arrêtent dès la préparation, faute des nouvelles constantes). Un vrai écart fait toujours échouer le juge.
- Suites complètes de la CI : RÉUSSI (Node et Python).

## Non vérifié

- INCONNU : une construction complète lancée depuis l'Atelier avec le testeur allumé (retour des échecs au constructeur compris).

## Deuxième essai sur le VPS (PR 37 déployée, copie du salon)

RÉUSSI : le banc `frozen` tourne dans bubblewrap sur le salon (22 tests, environ 3 s). ÉCHEC : le gel a refusé le fichier, « Motif interdit : rmSync ».

| Problème | Action | Résultat |
|---|---|---|
| Le gel interdit des textes (`rmSync`, `writeFileSync`…) jamais annoncés au testeur | `ops/lib/regles_juge.py`, source unique : le gel refuse, le testeur annonce | Règles connues avant d'écrire ; gel inchangé |
| Les `REV-xx` du plan classés « reserve » par le testeur, « exigence » par le gel | La liste exacte (identifiant et type) est calculée comme au gel et donnée au testeur | Traçabilité sans devinette |
| Titres des échecs masqués pour `REV-`, `EXIGENCE-`, `FR-` : le constructeur corrigeait à l'aveugle | Identifiants en tête lisibles ; le reste reste filtré | Correction ciblée |

## Troisième essai sur le VPS (PR 38 déployée, copie du salon)

RÉUSSI : tests écrits en 8 minutes, acceptés par le gel, puis lancés dans le banc en moins d'une seconde. Version en ligne : 25 sur 27 (mention « Démo » pas encore masquée, demandée après ; titres de tests du projet sans identifiant). Dernière version : 26 sur 27 (titres sans identifiant).

Limite mesurée : sur 97 exigences du plan, 3 couvertes, 30 partielles, 64 non couvertes. Le testeur juge par HTTP et lecture de fichiers ; le plan du salon porte surtout sur l'affichage, vérifié par la preuve « interface ».

Défaut trouvé : un titre sans deux-points (« EXIGENCE-05 REV-29 un seul élément… ») restait masqué. Corrigé, avec un test.

## Première chaîne complète avec le testeur allumé (salon)

| Passage | Tests du projet | Juge | Cause |
|---|---|---|---|
| 1 | 169 sur 172 | 27 sur 28 | Plan contradictoire (REV-31 « assertions identiques » contre le remplacement demandé) ; fausse alerte : chemin cité dans un titre pris pour un chargement |
| 2 | 172 sur 172 | 23 sur 24 | Fausse alerte : « Aucun formulaire » alors que la preuve « interface » en a rempli un |
| 3 (après D20) | 172 sur 172 | 13 sur 13 | Réussi au premier tour ; relecture du diff : APPROVED ; état « Solution construite » |

Problème : le juge lisait le code de la page. Action : D20, boîte noire en Full stack. Résultat : aucune fausse alerte au passage 3.

Limite : 13 tests au lieu de 24. Le juge couvre moins d'exigences ; l'écran repose sur la preuve « interface » et les tests du projet.

Défaut réel trouvé au passage 3 par la revue du plan (pas par le juge) : le compte de démonstration pouvait voir des fiches de vrais clients. Corrigé (REV-34, `serveur/app.js`), avec un test du projet mis à jour (REV-35).

Leçon : une remarque « ne change rien » n'empêche pas la revue du plan de décider une correction. Toujours lire le diff avant de conclure.

Leçon de pilotage : après le premier tour, le constructeur ne peut plus modifier les tests (garde-fou voulu). Un test périmé se remplace donc au premier tour, avec une décision explicite dans la remarque.

## Constat sur le salon

« Construction en échec » est exact : la dernière demande (mention « Démo » masquée) échoue à 6 tests sur 172. La version validée et mise en ligne (`a8361a7`) réussit 170 tests sur 170 (un test d'affichage, REV-19, a échoué une fois sur trois passages).
