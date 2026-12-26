# Tout grisé et sans effet pendant une étape (26 décembre 2026)

**Demande de Zaki** : pendant que Mon Dev travaille, tout griser, et qu'un clic n'active rien.

**Changement** (`apps/web/atelier.js`, `apps/web/etabli.css`) : quand une étape tourne sur le projet ouvert,
- la zone d'écriture (message, image, Envoyer, Mode, Dossier, Projet, Thème, Nouveau projet) est grisée et désactivée, avec « Mon Dev travaille sur ce projet. Tu pourras écrire à la fin de l'étape. » ;
- les boutons et listes de la carte du projet sont désactivés, sauf « Arrêter la mission » ;
- tout se libère seul à la fin de l'étape, et le texte déjà tapé reste.

Restent actifs, car sans effet sur le travail : la liste des projets à gauche, l'aperçu, le code et les fichiers.

**Contrôles**
- Essais web : 29/29 (RÉUSSI). L'essai du navigateur clique sur chaque bouton, clic forcé compris, et vérifie qu'aucune demande ne part au serveur.
- Parcours réel : 13 réussis, 2 en échec, déjà présents sur `main` : message de limite des remarques, débordement sur téléphone.
- Sur le serveur : INCONNU au moment d'écrire ce rapport.
