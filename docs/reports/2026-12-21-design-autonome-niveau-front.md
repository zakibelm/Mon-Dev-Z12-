# Rapport du 21 décembre 2026 : design autonome et niveau front-end (D12)

## Constat de départ

Le prototype « Carnet » du test de bout en bout était propre mais basique. Trois causes ont été trouvées dans Mon Dev, pas dans Assistant Frontend :

| Problème | Action | Résultat |
|---|---|---|
| Une règle imposait à la variante B un fond crème, des titres à empattements et un accent vert ou terracotta (reste d'un ancien projet) | Règle retirée ; la divergence A/B reste vérifiée, sans palette imposée | Le style vient de la direction et du thème, plus de l'Atelier |
| La règle hors ligne interdisait GSAP, Lenis et les polices | `livrer_libs` copie GSAP, ScrollTrigger, Lenis et des polices `@fontsource` d'Assistant Frontend dans `lib/` du projet ; consignes mises à jour | Animations possibles, toujours sans ressource externe |
| Les skills étaient copiés mais rien n'obligeait à les appliquer | Section « ## Skills appliques » exigée (preuves PROOF1 et PROOF2) ; noms comparés aux skills réels (`skills_notice`) | Application déclarée et contrôlée |
| Aucun niveau visuel n'était exigé | Section `NIVEAU_FRONT` dans les étapes front et la construction : tout animé, menus animés, glassmorphisme, responsive réel, adaptation à la machine (perf-haute, moyenne, basse) | Interface moderne et dynamique dans les deux espaces |
| En Autonome, la mission s'arrêtait pour la direction et le choix A/B ; et après le choix A/B, le moteur ne savait pas lancer la construction (état non prévu) | Thème de couleurs obligatoire à la création ; `design_autonome` retient la direction puis la variante recommandées ; `prochaine_etape` construit après une variante | La mission va seule jusqu'au prototype |
| Bannière DÉMO jaune fixe ; note de démonstration de l'application en encadré | Bannière en verre dépoli aux couleurs du thème (`--accent`), une ligne centrée en gras, texte court sur mobile ; note de démonstration exigée sur une ligne centrée en gras | Plus de jaune imposé |

## Contrôles

- `node --test apps/web/tests/*.test.cjs apps/server/tests/*.test.cjs apps/prototype/tests/*.test.cjs ops/tests/*.test.cjs` : RÉUSSI (140 sur 140).
- `python3 -m unittest discover -s ops/tests` : RÉUSSI (203 sur 203), dont 6 nouveaux tests (design autonome, thème, niveau front, skills, librairies).
- Syntaxe des scripts `ops/mondev-*` et `ops/orch/*` : RÉUSSI.
- Bannière : captures Chrome sans interface, thème clair et thème sombre, 900 px et 360 px : RÉUSSI.
- Une attente de test de la bannière a été mise à jour pour le nouveau balisage ; elle vérifie en plus l'absence du jaune fixe.

## Non vérifié

- INCONNU : présence de GSAP, Lenis et `@fontsource` dans `vendor/assistant-frontend/node_modules` sur le VPS. Sans eux, les consignes demandent le mouvement en CSS et JavaScript natifs.
- INCONNU : une vraie mission autonome de bout en bout sur le VPS. Prochain test recommandé : petite demande en Autonome, avec un thème de couleurs.

## Correctif complémentaire : ajout refusé sur le prototype (403 « origine non autorisée »)

| Problème | Action | Résultat |
|---|---|---|
| Sur le lien du prototype, l'ajout d'un contact renvoyait 403 « origine non autorisée » (constaté par le propriétaire) : le relais présente l'hôte local `127.0.0.1:port` au serveur du projet, alors que la page envoie l'origine publique | Le relais (`entetesAmont`) traduit seulement l'origine publique exacte de la requête (et le Referer qui en découle) en origine locale, et transmet `X-Forwarded-Host` | Les ajouts depuis le lien passent ; une autre origine reste intacte, donc toujours refusée par le projet |

Contrôle : test `relais : l'origine publique du lien devient locale, une autre origine reste intacte` RÉUSSI ; suites complètes RÉUSSIES. Non vérifié : l'ajout sur le vrai prototype après redéploiement (le correctif touche le service de prototypes, le carnet n'a pas à être reconstruit).

## Retour du test de 17 h (mission autonome « Maison Saphir ») et correctifs

La mission autonome est allée seule jusqu'au prototype : thème respecté, direction et variante retenues par l'expert, animations, menu, mobile. Défauts trouvés et corrigés :

| Problème | Action | Résultat |
|---|---|---|
| Espace Autonome vide : la liste Dossier n'avait pas « + Nouveau dossier… » (`loadTurns` sortait avant `remplirDossiers`) | `remplirDossiers()` appelé aussi quand l'espace est vide | Premier projet Autonome créable sans contournement |
| « Mission terminée » malgré une relecture REVISE et aucun test | `prochaine_etape` termine « avec réserves » (verdict, nombre de remarques, absence de test) ; le rapport liste les remarques de relecture | Plus de faux succès |
| « Skills appliqués » écrasé dans la carte | Ligne ajoutée au journal de mission au choix de la variante | Trace durable |
| Mode allégé (perf-basse) sur une machine puissante, page ouverte en arrière-plan | Consigne : mesure seulement page visible ; 4 cœurs et 4 Go jamais classés perf-basse par la seule mesure | Verre dépoli conservé |
| Prix en euros, adresse à Lyon, horaires incohérents | Consigne : contenu de démonstration québécois (CAD, indicatifs, formats), textes cohérents | Démo adaptée aux clients |
| Bannière collante sous laquelle glisse le menu du site | Bannière en position normale (défile avec la page) | Le menu collant du site reste visible |
| Bouton « Remarques » sur le bouton « Réserver » au téléphone | Bouton rond compact, remonté à 88 px sur téléphone | Capture vérifiée à 390 px |
| Texte de lancement périmé (« s'arrête pour les choix de design ») | Textes mis à jour | Conforme à D12 |

Contrôles : Node 141/141, Python 204/204 (dont le nouveau test de fin avec réserves), capture du bouton et de la bannière à 390 px.

Décisions laissées au propriétaire : autorisation des tests du constructeur (refusés dans sa session : permissions d'orch-exec sur le VPS, hors dépôt), conservation des données du prototype pendant son mois, correction automatique après une relecture REVISE en Autonome, GSAP et Lenis absents du VPS.

## Retour du test de 17 h 45 et correctif : tests des projets Front-end

| Problème | Action | Résultat |
|---|---|---|
| Projet Front-end : 0 test au bilan ; le constructeur n'a pas le droit de lancer ses tests, et la seule preuve de construction était `test -s index.html` (le profil `front` du banc ne contenait aucun test) | Nouvelle preuve `tests_front` dans le profil `front` : le banc (bac à sable bwrap) lance lui-même `node --test` sur les fichiers de test du projet (dossiers test, tests, __tests__ ou noms *.test.*), sans élargir les droits du constructeur | « Tests du projet » apparaît dans la carte avec ses compteurs ; sans fichier de test : ⚠️ 0 test ; un test en échec fait échouer la construction |

Décision existante respectée : pas de correction automatique en Front-end (`RETRYABLE_BY_MODE`), un test en échec arrête la construction ; la mission autonome la relance une fois.
Contrôles : Python 208/208 (4 nouveaux tests), Node 141/141. Non vérifié : sur le VPS, que les tests de « Maison Saphir » (tests/ui/*.cjs) tournent dans le bac à sable du banc.

## Retour du test de 18 h 40 : tests front qui tournent, Playwright, tests ignorés

Vérifié par l'exécuteur : `✅ Tests du projet · 5 tests · 4 réussis · 1 ignoré` (la preuve `tests_front` tourne sur le VPS).

| Problème | Action | Résultat |
|---|---|---|
| Le test navigateur du projet sautait (« Playwright introuvable ») : 5 vérifications jamais faites | Pour `tests_front`, le banc monte son navigateur (`/opt/mondev-browser`) avec `NODE_PATH` vers `playwright-core` et `PLAYWRIGHT_BROWSERS_PATH` ; délai 100 s (limite 120 s) ; consigne : `require('playwright-core')`, jamais de test sauté en silence | Les tests navigateur peuvent tourner dans le banc (résolution par NODE_PATH vérifiée en local ; lancement de chromium dans le banc non vérifié) |
| ✅ affiché malgré un test ignoré | Un test ignoré donne ⚠️ (avertissement) pour `tests` et `tests_front` ; la fin de mission ajoute « n test(s) ignoré(s) » aux réserves | Plus de faux succès |
| Carte : ancien « Mission terminée » après une reprise à la main | Mention « Ce résumé date de la mission… » quand le projet a été repris après la fin de la mission | Pas de confusion avec l'état actuel |

Contrôles : Python 210/210, Node 141/141.

## Retour du test de 19 h : 12 tests sur 12 dans un vrai navigateur

Vérifié par l'exécuteur sur le VPS : `✅ Tests du projet · 12 tests · 12 réussis · 0 ignoré`, dans le navigateur du banc. Défaut restant corrigé :

| Problème | Action | Résultat |
|---|---|---|
| La mention « Ce résumé date de la mission » ne s'affichait pas : `cleanMission()` ne transmettait pas les dates de la mission | `debut` et `fin` transmis (bornés à 25 caractères), test serveur ajouté | La carte peut comparer la reprise et la fin de mission |

Erreur de consigne : la remarque du propriétaire (rédigée par Claude) donnait « Barbe, 30 min » alors que le site affichait 20 min ; le constructeur a suivi la remarque. À trancher par le propriétaire.
Contrôles : Node 141/141 (test serveur complété).

## Décision D13 : validation des prototypes Front-end et règle des remarques graves

| Problème | Action | Résultat |
|---|---|---|
| « Maison Saphir » (Front-end) n'avait pas de bouton « Valider » : la production était réservée au Full stack | `motifNonValidable` accepte Front-end ; `valider` enregistre `type: 'front'` ; pas de back-end ni d'entrée dans `production.json` ; `verifierProduction` ne fait aucun appel réseau pour un site Front-end ; export statique (index et fichiers, README) pour GitHub puis Vercel ; textes des pages Prototypes et Publication adaptés | Un site Front-end se valide, puis part sur Vercel à la demande du propriétaire |
| Relecture sans fin : avec « APPROVED obligatoire », jamais validable | Validable si tous les tests réussissent sans test ignoré, sans preuve en échec, sans BLOCKED ni remarque high ou critique ; les remarques medium ou low sont gardées comme « réserves acceptées » et affichées dans la carte | Validation possible à « 95 % » sans masquer ce qui reste |

Contrôles : Node 142/142 (test de validation mis à jour selon D13, nouveau test Front-end), Python 210/210. Non vérifié : la validation réelle de « Maison Saphir » sur le VPS.

## Correctif : demande longue refusée par nginx (413)

| Problème | Action | Résultat |
|---|---|---|
| La demande de la mission Full stack (2 023 caractères, 2 193 octets) a été refusée : nginx limitait `/api/` à 2 Ko, alors que l'API accepte 4 000 caractères ; l'Atelier affichait seulement « La demande n'a pas pu être enregistrée » | `client_max_body_size 16k` ; messages distincts pour 413 (trop longue) et 422 (refusée) dans l'Atelier ; test qui vérifie qu'une demande de 4 000 caractères accentués, avec thème et dossier, passe la limite | La demande du salon passe ; la vraie cause s'affiche |

Contrôles : Python 213/213, Node 142/142.

## Correctif : tests Full stack introuvables (mission « salon de coiffure » bloquée)

| Problème | Action | Résultat |
|---|---|---|
| Le banc lançait `node --test` dans `serveur/` seulement ; le constructeur avait rangé ~36 tests dans `tests/serveur/` : « ❌ Tests du projet · 0 test », construction en échec, mission bloquée | `node_tests` utilise `test_files()` (tout le projet, hors node_modules, lib, sorties…) ; `NODE_PATH` vers `serveur/node_modules` ; délai 100 s (limite 120 s) ; navigateur du banc monté pour `tests` ; délai total du banc relevé (420 s, 560 s avec les tests figés) | Les tests sont trouvés où qu'ils soient |
| Échec sans explication | « aucun test trouvé (dossiers test, tests ou __tests__, ou fichiers *.test.*) » ; le motif s'affiche dans la carte quand il n'y a pas de compteurs, et part au constructeur dans le retour des preuves | Cause visible et corrigeable |

Non retenu : autoriser le constructeur à lancer `node --test` (permissions d'orch-exec sur le VPS, hors dépôt) ; le banc lui renvoie déjà les résultats et les motifs. Décision laissée au propriétaire.
Contrôles : Python 214/214 (3 nouveaux tests Full stack), Node 142/142.

## Correctif : « Relancer la mission » bloquée par le compteur de constructions

| Problème | Action | Résultat |
|---|---|---|
| La première mission avait épuisé les 3 constructions (`MAX_BUILD_ROUNDS`) ; la nouvelle mission remettait ses relances à zéro mais pas `tours_construction` : construction refusée en moins d'une seconde | `do_mission` ouvre un nouveau budget de constructions quand le projet est en échec de construction (le clic de Zaki vaut feu vert ; la limite reste valable dans chaque mission), noté au journal | La mission relancée reconstruit |
| Le motif était remplacé par « la construction a échoué après relance » | Raison précise : « n constructions sur n utilisées » | Cause visible |

Non retenu pour l'instant : repasser les preuves sans reconstruire quand le code existe déjà (la construction repasse les preuves elle-même).
Contrôles : Python 215/215, Node 142/142.

## Mission « salon de coiffure » réussie jusqu'au prototype ; bulle Remarques

Vérifié par l'exécuteur : ✅ 75 tests sur 75, 9 autres contrôles verts, semaine simulée et semaine suivante conformes, 5 réservations simultanées (1 acceptée, 4 refusées). Non validé : 2 remarques high (règle D13).
Correctif Mon Dev : au téléphone, la bulle « Remarques » cachait le champ de l'heure ; elle s'efface pendant la saisie dans un champ du site (capture vérifiée à 390 px).

## Correctif du 22 décembre : délai des tests et identifiants de démonstration

| Problème | Action | Résultat |
|---|---|---|
| Solution complète du salon : « Tests du projet » en délai dépassé (95 tests en 82 s, ~30 ajoutés, limite 100 s) | Délai des tests 240 s (`prove.py`), limite 260 s (`proof_driver.py`), délai total du banc `PROOF_BANK_TIMEOUT` = 620 s (+150 s avec les tests figés) ; test qui vérifie que la somme des limites du profil Full stack reste sous ce délai | Les gros projets ont le temps de faire tourner leurs tests |
| 2 alertes de secrets : mot de passe fictif du compte de démonstration écrit en dur (`serveur/base.js`, tests) | Consigne : identifiants de démonstration générés au démarrage (crypto.randomBytes), montrés seulement sur la page de démonstration, jamais écrits dans le code, la base de départ ni les tests | Le contrôle des secrets reste aussi strict |

Décision existante gardée : un échec du contrôle des secrets arrête la construction sans correction automatique (pas de renvoi des emplacements au constructeur).
Contrôles : Python 215/215, Node 142/142.

## Correctif : construction bloquée par des secrets dans des fichiers non enregistrés

| Problème | Action | Résultat |
|---|---|---|
| Après l'échec d'hier, 12 fichiers non enregistrés dont 2 avec un mot de passe en dur : la construction exige un dépôt propre, le point de reprise refusait (contrôle des secrets) ; impasse | Si le contrôle échoue, `secrets_en_dur` repère les fichiers fautifs (hors tests, fichier, ligne et type, jamais la valeur) ; ils sont copiés hors du dépôt (`/var/lib/mondev/quarantaine/<projet>/`, root, 0700), remis à leur version enregistrée ou retirés s'ils sont nouveaux ; le contrôle est refait avant tout commit ; le constructeur reçoit la liste en consigne | Aucun secret n'entre dans Git, la construction peut corriger |
| « Appliquer mes remarques » effaçait l'état d'échec : le point de reprise n'était plus tenté, « Build requires a clean checkout » | Le point de reprise passe aussi quand le dépôt a des fichiers non enregistrés | Reprise après une revue |
| Raison peu claire | « contrôle des secrets non valide (n fichier(s) non enregistré(s)) » | Cause visible |

Contrôles : Python 217/217 (2 nouveaux tests), Node 142/142. Non vérifié : le parcours complet sur le VPS.

## Correctif : fausse alerte de secret et titres des tests en échec

Vérifié par l'exécuteur : la mise à l'écart a fonctionné (« Secret écrit en dur retiré de : serveur/app.js (ligne 460) »), la construction a tourné, identifiants générés au démarrage ; 115 tests sur 121.

| Problème | Action | Résultat |
|---|---|---|
| Fausse alerte : `mot_de_passe: 'Indiquez le mot de passe.'` (message d'erreur) signalé comme secret ; la construction s'arrêtait sans correction automatique | `est_phrase` : un texte qui commence par une majuscule suivie de minuscules, contient un espace et finit par une ponctuation n'est pas un secret ; même filtre dans la mise à l'écart ; tests (« DemoSalon2026! », clé d'API et phrase de passe restent signalés) | Plus de blocage sur un texte d'interface |
| Le constructeur ne recevait que des compteurs pour les tests en échec | Titres des tests en échec (« not ok ») joints au résultat, bornés à 10 ; transmis au constructeur quand ils portent un identifiant du plan (filtre existant) ; consigne : chaque titre de test commence par l'identifiant du critère ou du contrat | Le constructeur sait quels tests corriger |

Gardé : un échec réel du contrôle des secrets arrête la correction automatique ; le droit du constructeur de lancer `node --test` reste un réglage du VPS (décision du propriétaire).
Contrôles : Python 219/219 (2 nouveaux tests), Node 142/142.

## D14 : accepter une remarque grave comme compromis

Salon : 92 tests sur 92, 10 preuves sur 10, les 3 corrections confirmées ; nouvelle remarque high (REV-01 : motif d'une plage bloquée lisible par le compte de démo, prototype seulement).
Ajout : route `POST /api/publication/<projet>/compromis` (écriture, socket), bouton « Accepter … comme compromis » dans la carte avec confirmation, `motifNonValidable` ignore une remarque grave acceptée seulement si l'identifiant et le texte correspondent ; trace dans l'état de publication.
Contrôles : Node 143/143 (nouveau test du compromis).

## Correctif : production du salon en mode démonstration

Vérifié par l'exécuteur : salon validé (REV-01 acceptée comme compromis), « Production prête ✓ », API protégée (401) ; mais compte de démo et 137 rendez-vous d'exemple en production : `MONDEV_SANS_DEMO` n'était pas transmis (décision restée ouverte dans PUBLICATION.md). L'affirmation « le compte de démo n'existe pas en production » faite pour accepter REV-01 était fausse.

| Problème | Action | Résultat |
|---|---|---|
| Production en mode démonstration | Le service de production transmet `MONDEV_SANS_DEMO=1` à chaque application validée | Plus de compte ni de données de démo (selon le code de l'application) |
| Sans démo, aucun premier compte possible | `MONDEV_CODE_INSTALLATION` : code généré à la validation (base64url, 18 octets), transmis par `production.json`, affiché masqué au propriétaire ; consigne : page de première installation protégée par ce code | Le salon peut créer son premier compte |
| Bouton « Valider » encore affiché sur la page Prototypes après une validation depuis la carte | La liste des prototypes indique « Validé » et masque le bouton | Pas de double validation |

Non fait : « Production prête ✓ » ne vérifie pas encore l'absence de données de démo (contrôle propre à chaque application).
Contrôles : Node 144/144 (test du service de production, test du code d'installation), Python 219/219.

## Ajout : « Valider vers GitHub », « Déployer vers Vercel » et « En attente » (demande du propriétaire)

Page Prototypes, pour un projet validé : état de publication (GitHub, Vercel, en attente), boutons « Valider vers GitHub » (nom du dépôt privé demandé, confirmation), « Déployer vers Vercel » (après GitHub, confirmation) et « En attente » / « Retirer « en attente » ». Carte de l'Atelier : même marque « en attente ». Route `POST /api/publication/<projet>/attente` (écriture, socket ; refusée avant validation) : simple marque datée, rien n'est publié.
Contrôles : Node 145/145 (nouveau test de la route).

## Fenêtre « Déployer » : domaine perso, Vercel ou plus tard (demande du propriétaire)

La proposition n° 34 (« Valider et livrer », choix de la mise en ligne) est fusionnée dans `main`, avec résolution des conflits avec `d6a6274`. Ses trois boutons et ceux de `d6a6274` (GitHub, Vercel, En attente) sur la page Prototypes sont remplacés par une seule fenêtre « Déployer » : domaine perso par défaut (champ du nom de domaine, vérifié avant tout envoi), Vercel (connexion vérifiée avant tout envoi), plus tard. « En attente » et « Plus tard » ne font plus qu'une seule marque (`destination.type = attente`), permise après validation, même avant GitHub.
Contrôles : Node 154 réussis, 0 échec, 9 ignorés (environnement : bwrap, navigateur du banc, sous-module) ; Python OK ; syntaxe des scripts ops OK. Nouveau test navigateur de la fenêtre (3 choix, Annuler, refus sans appel) : RÉUSSI ici avec Chrome et un faux serveur, ignoré en CI faute de navigateur. Captures bureau et mobile regardées. INCONNU : la fenêtre avec les vrais GitHub et Vercel depuis Mon Dev. Hébergement du domaine perso sur le VPS : pas fait (lot suivant).

## Domaine perso branché et « un seul lien par étape » (demande du propriétaire, D16)

- Service de production : avec `X-Mondev-Domaine: 1` (posé par les vhosts clients), redirections et cookies à la racine du domaine.
- Nouveau réconciliateur root `ops/mondev-domaines`, déclenché par `mondev-domaines.path` : DNS, vhost nginx, certificat, vérification HTTPS. L'API n'écrit que l'état voulu (domaine → projet).
- API : liste demandée réécrite à chaque choix, retrait de validation, nouvelle validation ou « Vérifier » ; état et IP du serveur dans la vue ; domaine refusé pour un site vitrine et pour un domaine déjà pris.
- Interface : la fenêtre affiche le réglage DNS ; la carte affiche l'état (en attente du DNS, certificat, en ligne ✓) et « Vérifier le domaine » ; l'adresse api n'est plus affichée (carte et Paramètres).
- **Fichiers sensibles touchés, à relire par le propriétaire avant déploiement** : `ops/nginx/api.z12labs.cloud` (efface X-Mondev-Domaine), `ops/systemd/mondev-domaines.service` et `.path` (nouveau service root), `ops/deploy.sh` (installation et activation), `ops/mondev-domaines` (écrit des vhosts nginx, lance certbot, recharge nginx). Pas de sudoers ni d'AppArmor.
- Contrôles : Node 157 réussis, 0 échec, 9 ignorés (environnement) ; Python OK (10 nouveaux tests du réconciliateur, sans réseau ni root) ; syntaxe ops OK ; test navigateur de la fenêtre RÉUSSI ici avec Chrome. INCONNU : un vrai domaine sur le VPS (DNS, certificat, nginx réels).

Suite au rapport de déploiement de `85e1441` (6 points conformes) : textes « GitHub puis Vercel » remplacés par « Déployer » (carte et confirmation) ; consigne DNS adaptée aux sous-domaines (ex. enregistrement « test » pour test.z12.agency) ; un sous-domaine libre du propriétaire est permis (seuls z12labs.cloud, les racines du propriétaire et les noms servis par un autre vhost sont refusés). Contrôles : Node 157/0 échec, Python OK (11 tests du réconciliateur), test navigateur RÉUSSI ici.

## Correction groupée du salon (rapport du 22 déc., 16 h 56) : deux défauts de Mon Dev corrigés

- **Conseils de l'auditeur perdus dès la 2e correction** : la section « Recommandations du relecteur » du plan n'était ajoutée qu'une fois ; elle est maintenant remplacée à chaque revue (`append_plan(..., remplacer=True)`). Test : `ops/tests/test_conseils_auditeur.py`.
- **Double bannière DÉMO** : les règles full stack demandaient à l'application son propre bandeau en plus de la bannière de Mon Dev. Désormais, pas de bandeau général dans l'application ; seule mention permise : les identifiants de démonstration sur l'écran de connexion (élément `data-mondev-demo`, retiré en production). S'applique aux prochaines constructions.
- Contrôles : Node 157/0 échec ; Python OK.

## Planning des coiffeurs : « troisième échec » sans nom (rapport du 22 déc., 18 h 12)

Cause : `echecs_tap` écartait les lignes « not ok - fichier.test.cjs », prises pour des doublons. Sous Node 20+, elles ne paraissent que si le fichier échoue hors de ses tests (erreur au chargement, exception asynchrone) : c'est un échec compté. Elles sont maintenant nommées (« fichier X : erreur hors des tests ») dans le rapport et dans les consignes de correction du constructeur. Vérifié sur une vraie sortie de Node 22. Contrôles : Node 157/0 échec ; Python OK.

Suite (rapport de 20 h 20, 1 échec sur 135 sans nom, trois tours sans changement) : deux causes, corrigées.
1. `echecs_tap` ne lisait que les titres de 120 caractères ou moins (plus de 20 tests du salon dépassent) : 400 acceptés, coupés à 200 (constat et essai de l'exécuteur).
2. Le constructeur ne recevait que l'identifiant du plan extrait du titre, sinon « [MASQUÉ] » : un test sans identifiant reconnu, ou un fichier en erreur, échouait sans qu'il sache lequel. Il reçoit maintenant le titre lisible (caractères imprimables, 200 au plus), et la carte l'affiche aussi.
Tests : `ops/tests/test_conseils_auditeur.py` (titre long, titre sans identifiant jusqu'aux consignes du constructeur). Contrôles : Node 157/0 échec ; Python 235 OK.

## Contrôle « interface » et donnée protégée (rapport du 23 déc., 10 h 03)

La correction de sécurité REV-03 du salon (le courriel est demandé avant d'afficher un rendez-vous après rechargement) faisait échouer le contrôle « interface » : « la donnée créée n'est pas relue après rechargement ». Correction de `ops/lib/ui-proof.cjs` : si la donnée n'est pas relue et qu'un petit formulaire (2 champs texte au plus) demande un courriel, le banc saisit le courriel utilisé à la création, envoie, et exige que la donnée réapparaisse. Sans formulaire de courriel, ou si la donnée ne réapparaît pas, échec comme avant.
Tests réels (navigateur, ici avec Chrome) : 14/14, dont « donnée protégée relue après le bon courriel » (réussi ; l'ancien contrôle échouait sur ce cas, vérifié) et « donnée jamais rendue, même avec le courriel » (refusé). Contrôles CI : verts.

## Nouvelle version validée sans coupure (rapport du 23 déc., 10 h 44)

Constat : pour valider la version corrigée du salon, il fallait retirer la validation puis revalider ; la production a été coupée environ 7 minutes. L'API acceptait déjà une revalidation directe (la liste de production passe d'une version à l'autre en une écriture, et le service de production bascule à la requête suivante, données gardées) ; seule la carte imposait le retrait. Correction : la vue indique `nouvelle_version` quand le projet a été reconstruit depuis la validation ; la carte propose « Valider la nouvelle version » (avec les compromis éventuels), sans retrait. Message `version_depassee` mis à jour. Skill de pilotage mis à jour.
Test : `publication.test.cjs` « nouvelle version : validée directement par-dessus l’ancienne » (l'ancienne version reste servie jusqu'au clic, puis la nouvelle ; jamais de moment sans version validée). Contrôles : Node 158/0 échec ; Python OK.

## Cycle complet : GitHub puis Vercel au premier clic (rapport du 23 déc., 11 h 43)

Salon livré sur GitHub (dépôt privé zakibelm/salon-de-coiffure) puis Vercel (https://salon-de-coiffure-azure.vercel.app) en un clic ; l'interface Vercel relaie `/api/*` vers la production du VPS (données, 401 sans connexion). Leçons appliquées : la fenêtre « Déployer » annonce maintenant, avant le clic, que le lien du prototype sera retiré à la livraison et que le site en ligne utilise la vraie base de production ; skill de pilotage complété (deux arrêts prévus et la règle « après chaque test »). Test navigateur de la fenêtre mis à jour (RÉUSSI ici) ; contrôles CI : Node 158/0 échec, Python OK. Reste à éprouver : connexion admin depuis Vercel, puis une mise à jour avec « Valider la nouvelle version » et « Redéployer ».

## Espace admin bloqué sur Vercel une fois connecté (23 déc., 11 h 53)

Constat de Zaki : connexion réussie sur le site Vercel, puis « Le serveur ne répond pas » dans Paramètres. Cause (lue dans le dépôt livré) : `config-api.js` envoie les appels `api/` vers la production du VPS (autre origine) et le salon ajoute `Authorization: Bearer` une fois connecté ; la pré-vérification CORS de la production n'autorisait que `Content-Type, Accept`, donc le navigateur bloquait tout appel connecté. La connexion elle-même passait (pas de jeton). Correction : `Authorization` ajouté aux en-têtes permis (Allow-Origin reste « * », aucun cookie entre origines). Test : pré-vérification PUT avec `authorization, content-type` acceptée. Le contrôle « interface » ne pouvait pas le voir : le prototype est servi sur la même origine. Contrôles : Node 158/0 échec. À vérifier sur le VPS après déploiement : Paramètres sur Vercel, connecté.

## Bouton « + » : joindre une image à une remarque (demande de Zaki, 23 déc.)

Constat : la discussion de l'Atelier n'acceptait que du texte ; impossible de donner un logo ou une capture. Ajout :
- Atelier : bouton « + » à gauche de la saisie, jusqu'à 4 images PNG, JPEG ou WebP de 2 Mo au plus, retirables avant l'envoi ; seulement sur un projet ouvert. Les images partent d'abord, puis la remarque qui les cite.
- API : `POST /api/turns/<projet>/piece` (socket d'écriture seulement), type vérifié sur les premiers octets (SVG et texte déguisé refusés, 415), 2 Mo au plus (413), rangé dans `/var/lib/mondev/pieces/<projet>/<empreinte>.<ext>`. La note accepte `pieces` (noms vérifiés et existants).
- Orchestrateur : copie dans `assets/remarques/` du projet (type revérifié, liens symboliques refusés), ajout à Git, et la remarque du plan cite les chemins avec la consigne de les utiliser telles quelles.
- **Fichier sensible** : `ops/nginx/mondev.z12.agency`, nouvelle route `…/piece` à 3 Mo (le reste de l'API reste à 16 Ko).
Tests : API (formats, taille, TCP refusé, noms forgés refusés, demande de passage) et orchestrateur (copie, faux PNG ignoré, plan). Contrôles CI : verts. Non vérifié : le bouton à l'écran et l'envoi réel sur le VPS.

## Feu vert au clic (D17, demande de Zaki, 23 déc.)

Constat : chaque passage demandait de poser le feu vert à la main dans le terminal du VPS ; Zaki ne l'aurait pas su sans qu'on le lui dise. Correction : le clic sur une action de l'Atelier vaut feu vert pour ce passage. `mondev-turn` le pose (marqué `clic-<projet>`), exécute, et le retire dans un `finally` ; jamais posé pendant une mission ni si l'interrupteur d'urgence `/etc/mondev/turns-blocked` existe ; un feu vert déjà ouvert est laissé tel quel. L'API ne refuse plus que sur l'interrupteur d'urgence (403 « turns_blocked »). Tests : `ops/tests/test_conseils_auditeur.py` (posé pendant, retiré après, retiré après une erreur, interrupteur, feu déjà ouvert, remarque sans feu) et `server.test.cjs` (relecture : 403 avec l'interrupteur, 202 sans). CLAUDE.md, D17 et skill mis à jour.

## Déploiement de 6b261c5 refusé par nginx (23 déc., 12 h 19)

Cause (mon erreur) : la route des images, `location ~ ^/api/turns/p-[0-9]{8}-…/piece$`, sans guillemets ; nginx lit `{8}` comme un bloc (« unknown directive "8}-[0-9]" »). Le déploiement s'est arrêté avant le rechargement : rien n'a été coupé, mais le fichier fautif restait sur le disque (risque au prochain redémarrage de nginx). Corrections :
1. Expression entre guillemets. Vérifié avec un vrai nginx 1.24 : la version corrigée passe `nginx -t`, l'ancienne reproduit exactement l'erreur du serveur.
2. `ops/deploy.sh` : si `nginx -t` refuse, les fichiers nginx de ce déploiement sont remis (anciens restaurés, nouveaux retirés), nginx est retesté, et le déploiement s'arrête sans recharger ni redémarrer.
3. Test `ops/tests/test_nginx_conf.py` : expressions avec accolades obligatoirement entre guillemets (détecte la faute du 23 déc.), accolades équilibrées, remise en état présente avant tout rechargement.
Contrôles : Node 161/0 échec ; Python 246 OK.

## Mise à jour « H-Barber » : feu vert au clic, bascule sans coupure, redéploiement Vercel (23 déc., 13 h)

Résultat rapporté par l'exécuteur : 136 tests sur 136, 10 contrôles sur 10, relecture APPROVED ; feu vert posé au clic puis retiré seul ; 25 mesures curl sur 2 min pendant « Valider la nouvelle version », 25 fois 200 (bascule à 13 h 02 min 40 s) ; Vercel affiche « H-Barber » ; données de production gardées. Limite : une coupure de moins de 5 s passerait entre deux mesures.

Leçons et corrections :
1. « Valider la nouvelle version » s'affichait dès qu'une remarque était enregistrée (commit de PLAN.md), avant toute construction. Corrigé : `aNouvelleVersion` ignore PLAN.md et `assets/remarques/` ; test dans `publication.test.cjs` (échoue avec l'ancien code, vérifié).
2. L'Atelier redemandait `/api/turns` (84 Ko) toutes les 5 s, ce qui aggravait une connexion lente. Corrigé : ETag et 304 si la liste n'a pas changé (ETag affaibli par la compression accepté) ; rythme de 5 s pendant un passage, 20 s au repos, 60 s onglet caché, relecture au retour sur l'onglet. Test du 304 dans `server.test.cjs` ; tests navigateur de l'interface C réussis.
3. La carte de publication restait figée sur l'ancien état quand la réponse tardait. Corrigé : après 30 s, elle relit l'état sur le serveur (boutons gardés inactifs tant que l'action n'a pas répondu), et elle le relit aussi après chaque action. Non vérifié à l'écran avec une connexion lente.
4. La remarque enregistrée disait « Hbarber » : l'exécuteur l'a vu avant de lancer le passage. Ajouté au skill comme arrêt prévu.

## Logo H-Barber : image absente et passage arrêté après la revue (23 déc., 17 h 48)

Constat de l'exécuteur : construction à 139 tests sur 139, 10 contrôles sur 10, mais le logo joint apparaît en case vide dans l'aperçu ; « Appliquer mes remarques » s'est arrêté après la revue, même approuvée. Rien n'a été validé ni déployé.
Corrections :
1. Preuve d'interface (`ops/lib/ui-proof.cjs`) : chaque image de même origine (balises img, icône d'onglet) doit être servie en 2xx avec un type image, sinon échec « image absente ». Test navigateur : refusée quand le serveur la sert en octet-stream, acceptée une fois servie en image/png.
2. Consigne au constructeur (`do_note`) : la page appelle `assets/remarques/...` par un chemin relatif, le serveur du projet doit servir ce dossier avec le bon type, et un test le vérifie.
3. « Appliquer mes remarques » : revue, corrections du plan (2 au plus) puis construction s'enchaînent seules (`suite_remarques`, 6 étapes au plus, arrêt si une étape ne change rien) ; arrêt sur BLOCKED, corrections épuisées, échec ou fin de construction. Le feu vert est posé et retiré à chaque étape (D17). Tests `SuiteRemarques`.
Note : la liste « Voir ce qui part » montre la version validée ; le dossier `assets/remarques/` n'est pas exclu de l'export, il partira avec la nouvelle version validée.

## L'« Aperçu navigateur » n'est pas le prototype (23 déc., 18 h 10)

Capture de Zaki : onglet `about:blank`, thème noir, or et ivoire appliqué, case du logo vide et « Le serveur ne répond pas ». C'est l'aperçu statique (page écrite dans un cadre `srcdoc`, base `about:srcdoc`, sandbox sans même origine) : par conception il n'a ni API ni fichiers du projet, donc ni données ni images. Le logo vide qu'y a vu l'exécuteur ne prouve pas un défaut du salon ; seul le prototype vivant le dit.
Correction : la barre de l'aperçu l'écrit désormais (« aperçu sans serveur : données et images absentes, le vrai test se fait sur le prototype vivant »). Le contrôle « image absente » de la preuve, ajouté plus tôt, vérifie le vrai serveur.

## Logo H-Barber en ligne (23 déc., 18 h 15)

Résultat rapporté par l'exécuteur : « Appliquer mes remarques » a enchaîné revue, corrections et construction après un seul clic (vérifié en réel) ; 140 tests sur 140, 10 contrôles sur 10, aucune « image absente » ; feu vert retiré (terminal) ; logo et rendez-vous vérifiés sur le prototype vivant ; validation à 18 h 15 ; paquet de 8 fichiers, logo compris ; logo, icône d'onglet et thème noir, or et ivoire en ligne sur Vercel ; espace admin refusé sans connexion.
Leçons et corrections :
1. Après « Changer la mise en ligne », le prototype remis en ligne restait ouvert alors que la fenêtre annonçait son retrait : il est maintenant retiré aussi à un redéploiement (un seul lien par étape).
2. « Voir ce qui part » précise que la liste vient de la version validée, et signale une version plus récente construite.
3. Erreur « Le serveur ne répond pas » au premier chargement d'un prototype qui se réveille : règle du constructeur, une lecture qui échoue au chargement est réessayée une fois après environ 1,5 s ; jamais pour une écriture. Le contrôle « API coupée » de la preuve reste valable (le second essai échoue aussi).
Non vérifié en réel : ces trois corrections (prochain passage).

## Premier écran trop grand (23 déc., 18 h 24)

Capture de Zaki sur Vercel : titre géant (« Votre prochaine coupe, à l'heure près. ») sur la moitié gauche, cadran coupé en bas, cartes Femme/Homme sous la ligne de flottaison, texte « 10 h 00 à 18 h 00 » qui passe sur l'aiguille du cadran. Règle ajoutée au constructeur : premier écran tenu dans la hauteur visible (1366 × 768, 1280 × 720 et mobile), dimensions en clamp() et svh, aucun chevauchement. Pour le salon : remarque ciblée au prochain passage.

## Menu latéral : arrêt sur remarque grave, règle des 95 % pour le plan (23 déc., 18 h 52)

Constat de l'exécuteur : la suite « Appliquer mes remarques » s'est arrêtée après deux corrections du plan avec seulement deux remarques moyennes (méthode de test) ; une revue relancée à la main a ensuite fait ressortir une remarque grave (le menu de l'espace salon listerait des écrans séparés, pas des sections). Rien n'a été construit.
Correction : après deux corrections, des remarques toutes low ou medium déclenchent la construction avec réserves acceptées (`accept_build`, notées dans le plan), désormais en mode Full stack et Front-end aussi, dans la suite des remarques comme dans les missions ; une remarque high, critical ou sans gravité arrête toujours. Tests `SuiteRemarques`.

## Menu latéral : 156 tests sur 157 après trois tours, prototype montrant la version en échec (23 déc., 20 h)

Constat de l'exécuteur : construction du menu latéral, un test sur 157 en échec après trois tours de correction (près d'une heure) ; le constructeur ne recevait que le titre du test et corrigeait à l'aveugle. Le prototype vivant montrait déjà la version en échec.
Corrections :
1. `ops/lib/prove.py` relève le message exact de chaque test en échec (champs error, expected, actual du bloc TAP de node:test, 300 caractères au plus) ; `feedback_text` le transmet au constructeur avec le titre (limite du retour portée à 4096 octets, messages raccourcis avant de retirer des tests). Tests `MessagesEchec` et `test_constructeur_recoit_le_message_exact`.
2. Le service des prototypes copie le commit enregistré (`git archive`), plus l'arbre de travail : une construction en échec, jamais enregistrée, ne part plus en ligne quand le clone est recréé. Liens symboliques et dossiers exclus retirés, mêmes limites. Repli sur l'arbre de travail si Git échoue (noté dans `copie.json`, champ `mode`). Test dans `apps/prototype/tests/server.test.cjs`.
Non vérifié en réel : Git lancé par le service des prototypes sur le VPS (à lire dans `copie.json`).

## Revue qui tourne en rond, prototype sur un point de reprise (23 déc., 20 h 40)

Constat de l'exécuteur : `mode` « commit » vérifié dans `copie.json`, mais le prototype montrait toujours la construction en échec, car elle était enregistrée comme « Point de reprise : construction en echec ». La revue s'est arrêtée sur une remarque grave portant sur la méthode d'un test (attente des animations) ; le plan dépassait 900 lignes de détails de tests.
Corrections :
1. Référence `refs/mondev/construction-reussie`, posée par l'orchestrateur après chaque construction réussie (et, pour un projet plus ancien, sur le dernier commit « Construction par … ») ; le prototype copie ce commit. Tests `RefConstructionReussie` et `apps/prototype/tests/server.test.cjs`.
2. Contexte de revue du plan : gravité high réservée aux défauts de la solution (sécurité, perte de données, exigence absente ou contredite, conception impossible) ; la façon d'écrire un test est au plus medium.
3. Correction du plan (`RESOLVE_PROMPT`) : décrire le résultat voulu, jamais la mécanique des tests ; une ou deux phrases par décision.

## Espace salon compact, bandeaux de démo qui faussent la mesure (23 déc., 22 h 02)

Résultat rapporté par l'exécuteur : 170 tests sur 170, 10 contrôles sur 10, relecture approuvée sans remarque ; toutes les sections de l'espace salon tiennent à 1366 × 650 et 1280 × 600 ; accueil Vercel conforme (aiguille sous le 10, barre du bas centrée) ; validation à 22 h 02.
Leçon : sur le prototype, la bannière DÉMO (insérée en tête de page) et les bandeaux de démonstration prenaient 77 px ; les sections paraissaient trop hautes sur tablette et téléphone alors qu'elles tiennent sur le vrai site.
Correction : la bannière DÉMO du service des prototypes devient une pastille flottante (position fixe, sans hauteur dans la page, sans clic) ; la consigne du constructeur interdit tout bandeau ou pastille « démonstration » qui prenne de la place. Test dans `apps/prototype/tests/suivi.test.cjs`. Non vérifié à l'écran.

## Pastille DÉMO et panneau Remarques (23 déc., 22 h 14)

Constat de l'exécuteur après `7bcf12c` : la bannière ne décale plus la page, mais la pastille (342 px) masquait le bas des cartes sur ordinateur et des fiches sur téléphone ; le panneau Remarques dépassait à gauche sur téléphone (marge intérieure ajoutée à la largeur).
Corrections (`apps/prototype/suivi.cjs`) : pastille courte « DÉMO » sur tous les écrans (la mention complète reste pour les lecteurs d'écran et au survol) ; panneau en `box-sizing: border-box`, largeur bornée à l'écran. Vérifié dans Chromium : pastille de 63 px, en-tête de la page à y = 0 (aucun décalage), panneau de 16 à 374 px sur un écran de 390 px.
Le salon garde sa propre mention « Démo » en haut (environ 42 px) : la consigne l'interdit désormais, elle partira au prochain passage du salon.
