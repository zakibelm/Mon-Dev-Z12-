# Modes d'autonomie, plan visuel, règle n8n et auto-correction

Décision D11 (21 décembre 2026). Complète le SOP sans le modifier.

## 1. Trois modes, choisis au début de chaque mission

| Mode | Comportement | Pauses du propriétaire |
|---|---|---|
| **Manuel** | Comportement actuel : feu vert à chaque étape | Toutes |
| **Par phase** (défaut) | Avance seul à l'intérieur d'une phase | Celles cochées (par défaut : choix du design, puis le jugement final) |
| **Automatique** | Va jusqu'au but sans s'arrêter | Seulement les pauses toujours actives (section 2) |

Réglages par défaut du mode « par phase » :

- **Plan** : revu par l'auditeur ; pas de validation du propriétaire, sauf si la demande est floue (le résumé visuel suffit, section 3).
- **Design** : en Supervisé, pause : les variantes passent par Assistant Frontend et le propriétaire choisit. En Autonome (D12), le propriétaire donne le **thème de couleurs** à la création ; ensuite l'expert front-end choisit seul la direction et la variante qu'il recommande, sans pause.
- **Niveau front-end, toujours** (D12) : interface moderne et dynamique, entièrement animée (entrées, transitions, menus animés, micro-interactions), glassmorphisme, responsive réel, et adaptée à la machine (niveaux perf-haute, perf-moyenne, perf-basse : moins de flou et d'animations sur un appareil modeste, prefers-reduced-motion respecté). Les skills d'Assistant Frontend sont lus et appliqués ; le rapport les liste dans « ## Skills appliques », vérifié par le banc. GSAP, ScrollTrigger, Lenis et les polices de l'assistant sont copiés dans `lib/` du projet quand ils y sont installés (aucune ressource externe). Aucune palette n'est imposée par l'Atelier.
- **Code** : pas de pause. L'auditeur valide sur le diff et les tests, jamais sur le rapport de l'exécuteur.
- **Fin** : le propriétaire juge le résultat fini sur le rapport (section 5).

La mission s'arrête au prototype : l'aperçu dans le bac à sable et le prototype vivant temporaire sur `prototype.z12labs.cloud` (projets Full stack). Le propriétaire le juge là. Après sa validation seulement, et à sa demande : envoi sur GitHub et déploiement sur Vercel (Paramètres > Connexions), puis, à sa demande, branchement d'un domaine client (ajout dans Vercel, enregistrements DNS préparés en brouillon). Rien de tout cela n'est automatique.

## 2. Pauses toujours actives (tous modes)

- Commandes destructrices : bloquées techniquement par `.claude/hooks/garde-destructif.py` (DROP, TRUNCATE, DELETE sans WHERE, rm -rf hors projet, push forcé, chmod 777, `ops/deploy.sh`, `vercel --prod`).
- Déploiement en production, modification du VPS, activation d'un workflow n8n en production.
- Tout message envoyé au nom du propriétaire (courriel, DNS au client…) : brouillon, envoi après sa validation.
- Fichiers sensibles : règle de `FICHIERS_SENSIBLES_ET_RELECTURE.md` inchangée.

Le feu vert des appels au modèle (`/etc/mondev/turns-enabled`) reste en place. Cible pour les modes « par phase » et « automatique » : un seul feu vert donné au lancement de la mission, valable jusqu'à sa fin, au lieu d'un par passage. **À implémenter et tester** avant d'activer ces modes (lot à planifier ; la commande `/goal` de Claude Code n'est pas vérifiée et n'est pas une dépendance).

## 3. Résumé visuel en tête du plan

Au-dessus du plan technique, une page pour un non-spécialiste :

1. **Schéma du chemin**, dans l'ordre : utilisateur → page → serveur → données ou IA → retour à l'écran. Une boîte par étape, un mot simple, des flèches. La partie modifiée par ce plan est en couleur.
2. **Trois ou quatre phrases sans jargon** : ce que l'utilisateur va obtenir, ce qui change, ce qui pourrait coincer.
3. **Choix d'automatisation** : n8n ou code, avec la raison en une ligne (section 4).

Le plan technique complet reste en dessous, pour l'auditeur.

## 4. Règle n8n : la colle, pas le cerveau

Mon-Dev-Z12 décide seul, selon cette règle, et note son choix dans le résumé visuel.

- **n8n** pour ce qui relie, déclenche ou planifie : webhook entrant, tâche récurrente, transfert de données entre services externes.
- **Code** pour ce qui calcule, décide ou touche aux données importantes, avec ses tests.
- Un workflow qui accumule conditions et calculs doit revenir dans le code.
- Architecture : interface sur Vercel, back-end et n8n sur le VPS. Le back-end appelle n8n par webhook interne ; l'interface ne parle jamais à n8n directement.
- Prototype client : pas de n8n tant que la démo n'en a pas besoin.
- Connexion : `apps/server/n8n.cjs`. Clé d'API saisie dans Paramètres > Abonnements (champ masqué, jamais réaffichée, fichier 0600) ou `MONDEV_N8N_API_KEY` dans `/etc/mondev/n8n.env`. Niveau 1 en place : vérification de la clé et déclenchement d'un workflow existant par webhook (`POST /api/n8n/declencher`). Niveau 2 (création de workflows désactivés, activation sur feu vert) : à construire.

## 5. Auto-correction à trois hypothèses

Quand un test ou l'audit échoue, avant tout retour en arrière :

1. Lire l'erreur en entier (trace, journaux, sortie).
2. Formuler trois hypothèses de cause **distinctes** (probable, adjacente, structurelle).
3. Appliquer un correctif minimal pour la première, relancer les tests ; sinon la deuxième, puis la troisième.
4. Si les trois échouent : retour au dernier état vert, nouveau plan avec une approche différente, une seule tentative.
5. Échec à nouveau : arrêt, rapport dans `docs/reports/`, `PROJECT_HANDOFF.md` mis à jour.

Chaque hypothèse et son résultat sont notés dans le rapport du lot.

## 6. Rapport de fin

Le propriétaire juge sur un rapport séparé en deux colonnes : **vérifié** (avec la preuve : sortie de tests, URL du prototype, verdict de l'auditeur) et **non vérifié**. Un test non exécuté n'est jamais un test réussi.

## 7. Espaces et dossiers

- Deux espaces séparés, **Supervisé** et **Autonome**, choisis en haut de la liste des projets (Atelier et page Projets). Chaque espace a sa propre liste et son propre historique.
- Avant une nouvelle demande, deux niveaux : le **dossier** (client existant, ou nouveau dossier « Client » ou « Client/Sous-dossier »), puis le **projet** (existant dans ce dossier, ou nouveau). Pas de nouveau projet sans dossier.
- Un projet ne passe dans l'autre espace qu'à la demande du propriétaire (bouton « Revoir dans Supervisé » / « Passer dans Autonome » de la page Projets), jamais pendant un tour. Les projets ne sont pas partagés par défaut.
- Les anciens projets, sans espace ni dossier, apparaissent dans Supervisé sous « Sans dossier ».
- **Moteur de mission** (`ops/mondev-turn`, fonctions `do_mission`, `enchainer`, `prochaine_etape`) : dans l'espace Autonome, « Lancer la mission autonome » vaut feu vert pour toute la mission (le moteur pose `/etc/mondev/turns-enabled` s'il est absent et le retire à la fin ; un feu vert déjà ouvert par le propriétaire n'est jamais retiré). Les étapes s'enchaînent seules : précisions du plan par défaut, revue, correction du plan (2 au plus), contrat front ↔ back, interface, variantes, construction (1 relance après échec).
- Design en Autonome : le thème de couleurs est obligatoire à la création (champ de l'Atelier, refus 422 sinon) et inscrit dans PLAN.md ; la direction recommandée par l'expert (`directions.json`) puis la variante recommandée (celle copiée en `index.html`) sont retenues seules et notées dans le plan et le journal. Une variante retenue enchaîne sur la construction.
- Arrêts : design seulement si l'expert n'a rien proposé, fichiers sensibles à décider, crédit épuisé, verdict BLOCKED, corrections épuisées, étape sans effet, budget de 14 étapes, ou « Arrêter la mission » (pris en compte à la fin de l'étape en cours). Une seule mission à la fois ; passer le projet en Supervisé arrête la mission.
- Tout s'affiche dans la carte du projet : journal des étapes, compteur, puis rapport (vérifié, non vérifié, points faibles, à revoir). Les boutons manuels sont masqués pendant une mission.
- **Non vérifié** : un vrai passage de bout en bout sur le VPS (appels au modèle réels). Testé : la logique d'enchaînement (tests `ops/tests/test_mission_autonome.py`) et l'affichage dans Chrome sur des données de test.

## 8. Prototypes en cours (envoi au client)

- Chaque projet Full stack ou Front-end (site web) garde son propre lien secret sur `prototype.z12labs.cloud` (jeton HMAC par projet) : il n'efface plus le précédent. Le lien vit **un mois** à partir de sa première ouverture ; ensuite il affiche « Prototype expiré » (410). Les back-ends inactifs se mettent en veille (15 min) et redémarrent à l'ouverture du lien (au plus 3 en même temps).
- Menu **Prototypes** : pour chaque prototype, dossier client, état, date d'expiration, remarques, et les actions « Copier le lien », « Ouvrir », « Prolonger d'un mois » (30 jours à partir de maintenant), « Reprendre le projet » (rouvre le projet et sa conversation dans l'Atelier), « Supprimer le prototype » (avec confirmation : le lien ne marche plus et le back-end est arrêté ; le projet reste, et le prototype peut être remis en ligne).
- **Remarques du client** : une petite fenêtre « 💬 Remarques » est ajoutée aux pages du prototype (pas en production). Le client y écrit ; ses remarques sont gardées par le service de prototypes. Elles n'entrent dans le projet que sur le clic du propriétaire « Ajouter les remarques au projet », qui en fait une note du projet (puis « Appliquer mes remarques » ou une nouvelle mission). Le texte du client est marqué comme demande, jamais comme instruction système.
- Bannière **DÉMO** en haut de chaque page du prototype (sauf si la page a déjà son bandeau de démonstration) : un prototype reste une démo, site web compris. Un site sans back-end est servi en statique.
- **Prototype jetable** : le prototype est un clone (interface + back-end + base). Sa base repart vide à chaque démarrage (première ouverture, réveil après la veille, nouvelle version) et le projet recrée ses données de démonstration : rien de ce que le client saisit n'est gardé. Un prototype expiré ou supprimé voit son clone effacé du service (le projet source reste dans Mon Dev).
- **Valider et livrer** (page Prototypes) : un seul clic, avec confirmation, fige la version, vérifie la production, crée le dépôt GitHub privé (nom tiré du titre) et y pousse la version. Le prototype n'est effacé qu'une fois l'envoi réussi ; en cas d'échec il reste en ligne et le clic se reprend. Ensuite la carte demande où mettre en ligne : **Domaine du client** (noté ; hébergement sur le VPS pas encore automatisé), **Vercel** (déployé après confirmation) ou **Stand-by** (rien ne part, choix modifiable).
- **Valider sans livrer / Refuser** (page Prototypes) : « Valider sans livrer » fige le commit, crée la version de production, **vérifie qu'elle répond** (appel réel à `api.z12labs.cloud/a/<projet>/`), efface le clone du prototype si la production répond, puis rouvre le projet dans l'Atelier où la carte « Mise en production » affiche « Production prête ✓ » (ou « Production pas prête » avec la raison) et les boutons GitHub / Vercel. « Refuser et supprimer » efface le clone. Les remarques du client restent.
- **Validé** : la validation fige le commit, et la version de production est créée à partir de ce commit (service mondev-production, base durable séparée qui ne reprend rien du prototype), puis livrée au client (GitHub, Vercel) à la demande du propriétaire (`docs/PUBLICATION.md`).
- Données : un prototype partagé tourne avec des **données de démonstration** générées par l'exécuteur, jamais les vraies données du client ; la fenêtre de remarques le rappelle au client.
- Technique : `apps/prototype/suivi.cjs` (durée, retrait, remarques), routes d'administration `/__admin/...` signées HMAC avec la clé du service ; `apps/server/prototypes.cjs` (API, socket seulement) ; `apps/web/prototypes.js` (page).

## 9. Historique du projet (retour d'expérience)

- Bouton **Historique** (page Projets) et **Historique du projet** (page Prototypes) : plan de départ (section « Demande » et précisions de PLAN.md), remarques du client classées automatiquement (bug, design, contenu, autre) avec la version du prototype commentée, parcours (revue, corrections, preuves, mission, validation, production) et **constat** écrit par le propriétaire (ce qui a marché, ce qui a coincé, l'erreur à ne plus refaire).
- Les remarques restent après la suppression ou l'expiration du prototype ; le constat est gardé dans `/var/lib/mondev/historique/<projet>.json`. Données de clients : servies seulement sur le socket (derrière l'authentification).
- Loi 25 : la fenêtre de remarques indique au client que ses remarques et son nom (facultatif) sont conservés par Z12 Web Solutions, et comment les consulter ou les faire supprimer.
