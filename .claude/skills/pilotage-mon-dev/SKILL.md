---
name: pilotage-mon-dev
description: Piloter un projet Mon Dev Z12 de bout en bout avec l'exécuteur : étapes, arrêts prévus et leurs solutions, validation à 95 %, mise en ligne.
---

# Piloter un projet Mon Dev Z12

Leçons du projet test « Salon Nuit d'Or » (22 décembre 2026) : réservation full stack, espace admin, planning, production et domaine perso. Tout en français. Principe : **prévoir les étapes, prévoir les arrêts, prévoir les solutions**, et annoncer à Zaki, avant chaque étape, l'arrêt possible et sa parade.

## Rôles (ne jamais les mélanger)

- **Zaki décide** : identité visuelle, compromis, validation, mise en ligne, GitHub, Vercel, domaine.
- **Claude (conversation de pilotage) corrige Mon Dev** sur GitHub (zakibelm/Mon-Dev-Z12-), fusionne dans `main` après les contrôles de la CI, et donne des messages prêts à coller pour l'exécuteur. Jamais de code modifié sur le serveur.
- **L'exécuteur** (agent Claude dans le Chrome de Zaki, terminal VPS via hPanel) déploie, pose et retire le feu vert, lance les constructions, vérifie, rend un rapport.
- **Une seule session à la fois.** Si Zaki colle dans la conversation de pilotage un message destiné à l'exécuteur, demander d'abord s'il faut le faire soi-même. Sans terminal root, ne pas tenter le feu vert.

## Les étapes, avec leur critère de sortie

| Étape | On passe à la suivante quand |
|---|---|
| 1. Demande (mode Autonome : thème de couleurs demandé d'abord) | Le plan existe, avec des identifiants de tâches et de tests |
| 2. Revue du plan par l'auditeur | Ses conseils sont dans le plan, section « Recommandations du relecteur » |
| 3. Construction | Tous les tests passent, aucun ignoré, relecture du code rendue |
| 4. Prototype (lien d'un mois) | Les deux côtés essayés à l'écran : client puis admin, même adresse |
| 5. Remarques du client | Toutes regroupées dans **une seule** correction |
| 6. Validation | Règle des 95 % respectée (plus bas), « Production prête ✓ » |
| 7. « Déployer » | Domaine perso en ligne ✓, ou Vercel, ou « plus tard » noté |
| 8. Premier compte admin | Installation fermée, 1 compte, aucune trace de démo, 401 sans connexion |

## Arrêts prévus et leurs solutions

| Arrêt | Cause connue | Solution |
|---|---|---|
| Le passage refuse de partir (« Passages bloqués ») | Interrupteur d'urgence `/etc/mondev/turns-blocked` présent | Depuis D17, le clic vaut feu vert : plus rien à poser à la main. Retirer l'interrupteur d'urgence seulement si Zaki le demande |
| Abonnement ou crédit épuisé | Limite de l'abonnement atteinte | Attendre la réinitialisation ; jamais de clé d'API payante |
| Construction échouée, tests nommés | Code à corriger | Construction ciblée sur ces noms, « Ne change rien d'autre » |
| Construction échouée, un échec **sans nom** | Défaut de Mon Dev (titre trop long, fichier qui plante, titre masqué) | Corriger Mon Dev d'abord, déployer, puis relancer ; sinon le constructeur tourne à l'aveugle |
| Limite de 3 tours internes atteinte | Même échec à chaque tour | Lire la cause, nouvelle construction ciblée ; ne pas relancer à l'identique |
| Un test exige l'ancien comportement | La règle a changé | Le remplacer par une vérification au moins aussi stricte, en le disant dans la demande |
| Relecture REVISE avec une remarque high | Défaut réel | La corriger, ou compromis accepté par Zaki si l'impact réel est faible (D14) ; **la sécurité se corrige toujours** |
| Nouvelle version construite depuis la validation | Correction après validation | « Valider la nouvelle version » dans la carte (accepter d'abord les compromis voulus) : la production bascule sans coupure. **Ne plus retirer la validation** : le retrait coupait la production (~7 min le 23 déc.) |
| Production avec données de démo | Variables de production absentes | `MONDEV_SANS_DEMO=1` et code d'installation ; redémarrer `mondev-production` |
| Pas de « Première installation » | Mauvaise adresse (prototype au lieu de production) | Vérifier l'adresse dans la barre du navigateur |
| L'exécuteur s'arrête au mot de passe | Il ne tape ni mot de passe ni code | Zaki les saisit lui-même ; jamais de mot de passe dans le chat |
| Identifiant refusé | « @ » non accepté | Identifiant = courriel accepté ; message clair en cas de refus |
| « Mes rendez-vous ne s'enregistrent pas » | Confirmation hors écran, ou autre base | Lire la base d'abord ; prototype et production ont deux bases |
| Page vide ou très lente | Lien Chrome ↔ VPS lent | Mesurer la réponse du serveur avant d'accuser le code ; passer par le terminal |
| Deux validations en même temps | Deux sessions sur la même action | Une seule session ; vérifier qu'aucun passage ne tourne avant d'agir |
| Domaine « en attente du DNS » | Enregistrement absent | A « @ » et « www » vers l'IP du VPS (sous-domaine : son nom, ex. « test »), puis « Vérifier le domaine » |
| Domaine « certificat refusé » | DNS pas propagé ou port 80 bloqué | Attendre la propagation, vérifier le DNS, revérifier |
| Domaine perso grisé | Site vitrine (pas encore branché) | Vercel |
| Sur Vercel, connecté : « Le serveur ne répond pas » | Appel avec jeton (« Authorization ») bloqué par le navigateur : en-tête non autorisé par la production | Corrigé le 23 déc. ; si ça revient, vérifier la pré-vérification CORS de la production (en-têtes et méthodes) |
| Réservation « de test » faite sur le site Vercel | Le site en ligne utilise la vraie base de production | Tester sur le prototype ; sur le site en ligne, annuler aussitôt avec le code |
| Déploiement : `nginx -t` échoue | Configuration nginx invalide (ex. expression avec accolades sans guillemets) | Depuis le 23 déc., le déploiement remet seul l'ancienne configuration et s'arrête ; corriger sur GitHub, puis redéployer. Si un fichier fautif est déjà sur le disque, le remettre depuis la dernière sauvegarde **avant** de redéployer |
| Remarque écrite autrement que voulu (ex. « Hbarber » au lieu de « H-Barber ») | Texte tapé vite, nom propre ambigu | Avant « Appliquer mes remarques », relire la remarque enregistrée ; ajouter une remarque qui donne l'orthographe exacte |
| « Valider la nouvelle version » visible sans construction | Avant le 23 déc., une remarque (commit de PLAN.md) suffisait à l'afficher | Corrigé : le bouton n'apparaît qu'après une vraie construction ; ne valider qu'après un passage terminé à 100 % |
| Vercel affiche l'ancien nom après « Valider la nouvelle version » | Vercel ne suit pas la production du VPS | « Déployer » → Vercel (« Changer la mise en ligne ») après chaque nouvelle version validée ; GitHub reste en retard tant que Zaki n'autorise pas sa mise à jour |
| Carte figée sur l'ancien état après un clic | Connexion lente | Depuis le 23 déc., la carte se recharge seule après 30 s ; sinon lire l'état sur le serveur |
| « Appliquer mes remarques » s'arrête après la revue | Avant le 23 déc., seule la revue partait | Corrigé : revue, corrections du plan (2 au plus) et construction s'enchaînent ; arrêt sur BLOCKED, corrections épuisées ou échec |
| Image jointe (« + ») absente du site, case vide | Le serveur du projet ne servait pas `assets/remarques/` comme image | Corrigé le 23 déc. : la preuve d'interface échoue sur toute image non servie, et le constructeur reçoit la consigne de servir ce dossier avec un test |
| « Le serveur ne répond pas » et images vides dans l'onglet Démo (`about:blank`) | C'est l'aperçu statique, sans serveur ni fichiers | Normal : vérifier sur le prototype vivant (« Remettre en ligne un mois » si son lien est retiré, avec l'accord de Zaki) |
| « Le serveur ne répond pas » au premier chargement d'un prototype remis en ligne | Prototype qui se réveille, connexion lente | Recharger une fois ; si l'erreur revient, c'est l'arrêt prévu. Les nouvelles constructions réessaient seules une fois |
| Premier écran trop grand : titre géant, action principale cachée, texte qui chevauche | Mise en page pensée pour grand écran | Remarque ciblée (premier écran tenu dans la hauteur visible à 1366 × 768 et 1280 × 720, sans chevauchement) ; règle ajoutée au constructeur le 23 déc. |
| Retirer le lien d'un prototype validé | Avant le 23 déc., seul « Refuser et supprimer » le faisait | Bouton « Retirer le lien du prototype » sur un projet validé : la production et le site en ligne ne sont pas touchés |
| Quand retirer le lien du prototype ? | Règle de Zaki (23 déc.) | Il reste en ligne un mois au plus, même après la validation et la mise en ligne ; Zaki le retire avec « Retirer le lien du prototype » quand il a fini |
| Deux corrections du plan épuisées, seulement des remarques moyennes ou mineures | Chaque revue ajoute des détails | Depuis le 23 déc., construction avec réserves acceptées (notées dans le plan), quel que soit le mode ; une remarque grave arrête toujours |
| Remarque grave sur le sens de la demande (ex. menu des sections vs écrans séparés) | Demande interprétée trop largement | Une décision courte dans le plan (« seulement les sections de l'écran ouvert »), puis nouvelle revue |
| Test en échec après trois tours, le constructeur corrige « à l'aveugle » | Avant le 23 déc., il ne recevait que le titre du test | Corrigé : il reçoit le message exact (attendu, obtenu) ; relancer avec une remarque ciblée si l'échec persiste |
| Prototype qui montre une version en échec | Avant le 23 déc., la copie prenait l'arbre de travail | Corrigé : seul le commit enregistré est copié ; « Retirer le lien » puis « Remettre en ligne » recrée la copie propre |
| Revue bloquée par une remarque grave sur la méthode d'un test, plan de plus en plus long | Auditeur qui juge les détails de tests | Depuis le 23 déc., une remarque sur la méthode de test est au plus moyenne, et le plan décrit le résultat, pas les tests |
| L'exécuteur s'arrête car « un autre fichier change » (tests, rapport) | Autorisation trop étroite (« tel fichier seulement ») | Écrire toujours « arrêt si un autre fichier **sensible** change » ; tests et rapports ne sont pas installés sur le serveur |
| Testeur indépendant : « Gel des tests indépendants refusé » (code 4) | Avant le 25 déc., `node:sqlite` était refusé et le démarrage supposé `src/index.js` | Corrigé (D19) ; si ça revient, lire `detail_gel` dans `/root/mondev-testeur.log` |
| Test périmé jamais remplacé, trois tours pour rien | Aux tours 2 et 3, le constructeur n'a pas le droit de toucher aux tests | Nouvelle remarque qui dit quel test remplacer, par quoi, « dès le premier tour », et qui lève toute décision contraire du plan |
| Juge en échec sur un point d'écran | Avant le 25 déc., il lisait le code de la page | Corrigé (D20) : boîte noire en Full stack ; une nouvelle remarque fait réécrire le juge |
| Animations sans GSAP, `lib/` absent du projet | Avant le 25 déc. (TaxiGo), GSAP venait seulement du `node_modules` de l'assistant front-end, non installé sur le serveur | Corrigé : la copie de Mon Dev (`apps/web/vendor`) sert de réserve ; un projet sans `lib/` la reçoit au passage suivant |
| Contrôle des secrets en échec sur un message d'écran, « structure html » en échec à cause d'une carte SVG, « aucun champ texte » sur une réservation en étapes | Avant le 25 déc. (TaxiGo), trois fausses alertes du banc | Corrigé : consigne de longueur reconnue, titre SVG ignoré, parcours en plusieurs étapes suivi jusqu'à l'écriture. **Ne pas relancer une construction avant de corriger une fausse alerte de secret** : le fichier signalé serait remis à sa version précédente |
| « Travail interrompu » vers 1 h du matin | La mise à jour automatique d'Ubuntu (needrestart) relançait `mondev-turn` en pleine construction | Corrigé le 26 déc. : `ops/needrestart/mondev.conf` l'en exclut. Le travail fait est gardé : « Appliquer mes remarques » ou « Relancer » reprend à la tâche suivante |
| « Le banc de preuves n'a pas produit de résultat valide » juste après une construction | `SPEC.md` modifiée par le constructeur après le gel des tests | Remarque qui rappelle que `SPEC.md` est figée, puis « Appliquer mes remarques » : la revue refait le gel. Ne jamais demander au constructeur de mettre `SPEC.md` à jour |
| Changement de nginx, systemd, `deploy.sh`, script root | Fichiers sensibles | Les signaler et attendre le feu vert de Zaki avant le déploiement |

## Message type pour l'exécuteur

Dans un bloc de code, dans cet ordre :
1. **Déploiement** si Mon Dev a changé : `cd /srv/mondev-work/deploy && git pull --ff-only && sh ops/deploy.sh .`, avec la version attendue.
2. **Action** : texte exact de la demande, entre guillemets français, terminé par « Ne change rien d'autre. ».
3. **Feu vert** : automatique au clic (D17). Vérifier seulement après le passage qu'il est bien retiré.
4. **Vérifications en lecture seule**, numérotées, avec le résultat attendu.
5. **L'arrêt possible et sa parade** : « si X arrive, fais Y et arrête-toi ».
6. **Interdits** : GitHub, Vercel, « Déployer », « Refuser et supprimer », sauf autorisation de Zaki écrite dans le message.
7. **Rapport court** : tests (réussis, échecs avec noms complets, ignorés), relecture, remarques graves, chaque point fait ou non et vérifié ou non. Jamais de mot de passe ni de code.

## Après chaque test

Mon Dev est le produit ; un projet d'essai n'est qu'un banc d'essai. Après chaque test : synthèse, liste des corrections de Mon Dev (faites sur GitHub, avec un test), et nouveaux arrêts ajoutés au tableau ci-dessus avec leur solution.

## Règle de validation

- Viser **95 % et plus, pas 100 %**. Le client décide en dernier.
- Validable (D13) : tous les tests passent, aucun ignoré, aucune remarque high ou critique non acceptée.
- Compromis (D14) : décision de Zaki, notée, avec l'impact réel expliqué.

## Ce que Mon Dev doit garantir (acquis du 22 décembre)

- Un seul lien par étape : prototype, puis domaine du client ou Vercel ; GitHub pour Zaki seulement ; l'adresse api n'est jamais montrée (D16).
- Accès admin visible (« Connexion », « Paramètres ») ; compte de démo capable d'essayer les réglages, jamais ses identifiants.
- Une seule bannière de démo, celle de Mon Dev.
- Conseils de l'auditeur remplacés à chaque revue ; nom complet de chaque test en échec transmis au constructeur.

## Avant de dire « validable » ou « réussi »

- Distinguer **vérifié** (commande lancée, sortie vue, écran regardé) de **non vérifié**.
- Contrôles avant chaque fusion : `node --test apps/web/tests/*.test.cjs apps/server/tests/*.test.cjs apps/prototype/tests/*.test.cjs ops/tests/*.test.cjs` et `python3 -m unittest discover -s ops/tests`.
- Chaque correction de Mon Dev : un test, une ligne dans le rapport du lot, une décision dans `docs/DECISIONS.md` si la règle change.
- Un problème arrive toujours avec sa solution : problème → action → bénéfice.
