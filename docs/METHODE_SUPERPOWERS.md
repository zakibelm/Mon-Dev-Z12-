# Méthode de construction (Superpowers)

Chaque nouveau plan contient une section « Methode de construction », reprise de [Superpowers](https://github.com/obra/superpowers) (writing-plans, executing-plans, requesting-code-review). Le constructeur, Claude ou Codex, :

1. écrit d'abord TACHES.md. Chaque tâche est la plus petite unité qui a son propre test, avec ses fichiers exacts, ses étapes test d'abord en cases à cocher et une commande de vérification ;
2. exécute les tâches dans l'ordre. Il ne passe à la suivante que si la vérification passe et que sa relecture de la tâche ne trouve rien de bloquant ;
3. relit l'ensemble des changements à la fin.

En fin de construction, l'orchestrateur ajoute au message le bilan de TACHES.md (tâches terminées, tâches sans fichiers ou sans vérification). Ce bilan ne bloque pas la construction. Le testeur indépendant ignore cette section : ce n'est pas une exigence du produit.

Écart avec Superpowers : la relecture entre les tâches est faite par le constructeur lui-même, pas par un relecteur neuf. Le contrôle indépendant reste le testeur et ses tests figés. Ajouter un relecteur séparé après chaque construction demanderait un appel de modèle de plus à chaque tour.

## Reprise d'un tour coupé (Autonomous Coding Agent)

La méthode reprend aussi le principe de l'exemple « autonomous-coding » de claude-quickstarts : un commit Git par tâche terminée et un fichier PROGRESSION.md, dont la première ligne est `Progression : X/Y taches`. Au début de chaque tour, le constructeur lit PROGRESSION.md, `git log` et TACHES.md, revérifie la dernière tâche terminée et reprend à la suivante.

Si un tour est coupé (arrêt du service, redémarrage), l'orchestrateur le marque interrompu et indique la progression gardée. À la relance, le point de reprise déjà en place enregistre le travail non validé, puis le message affiche « Reprise depuis X/Y taches ». On ne garde cette méthode que si l'essai de coupure en plein tour réussit sur le VPS.
