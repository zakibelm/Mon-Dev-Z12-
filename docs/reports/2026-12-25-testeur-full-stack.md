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

- INCONNU : le nouveau gabarit avec un vrai appel du modèle, et le banc complet dans bubblewrap sur le VPS. À faire après déploiement, sur une copie du salon, avant d'allumer le testeur.

## Deuxième essai sur le VPS (PR 37 déployée, copie du salon)

RÉUSSI : le banc `frozen` tourne dans bubblewrap sur le salon (22 tests, environ 3 s). ÉCHEC : le gel a refusé le fichier, « Motif interdit : rmSync ».

| Problème | Action | Résultat |
|---|---|---|
| Le gel interdit des textes (`rmSync`, `writeFileSync`…) jamais annoncés au testeur | `ops/lib/regles_juge.py`, source unique : le gel refuse, le testeur annonce | Règles connues avant d'écrire ; gel inchangé |
| Les `REV-xx` du plan classés « reserve » par le testeur, « exigence » par le gel | La liste exacte (identifiant et type) est calculée comme au gel et donnée au testeur | Traçabilité sans devinette |
| Titres des échecs masqués pour `REV-`, `EXIGENCE-`, `FR-` : le constructeur corrigeait à l'aveugle | Identifiants en tête lisibles ; le reste reste filtré | Correction ciblée |

## Constat sur le salon

« Construction en échec » est exact : la dernière demande (mention « Démo » masquée) échoue à 6 tests sur 172. La version validée et mise en ligne (`a8361a7`) réussit 170 tests sur 170 (un test d'affichage, REV-19, a échoué une fois sur trois passages).
