# Reconnecter les abonnements (Claude et ChatGPT) sur le serveur

Page concernee : Parametres > Abonnements de mondev.z12.agency.
Regle d'or : ne jamais coller un lien de connexion ou un code dans un journal, un message ou un document. Ils ne servent qu'une fois.

## 1. Verifier l'etat

L'etat affiche par la page vient de /var/lib/mondev/subscriptions.json (booleens et heure de mise a jour seulement). Il est recalcule toutes les 2 minutes.

- Forcer un recalcul : `systemctl start mondev-subs-status.service`
- Lire le resultat : `cat /var/lib/mondev/subscriptions.json`
- Verifier le minuteur : `systemctl list-timers | grep mondev-subs-status`
- Controle direct (le code de retour 0 = connecte, 1 = non connecte, rien n'est affiche) :
  - Claude : `runuser -u cl-exec -- env HOME=/home/cl-exec /home/cl-exec/.local/bin/claude auth status >/dev/null 2>&1; echo $?`
  - ChatGPT : `runuser -u cx-exec -- env HOME=/home/cx-exec /home/cx-exec/.local/bin/codex login status >/dev/null 2>&1; echo $?`

Si la page affiche « Etat inconnu » : le fichier a plus de 5 minutes. Relancer le recalcul ci-dessus et verifier que le minuteur est actif (`systemctl start mondev-subs-status.timer`).

## 2. Reconnecter depuis la page (methode normale)

1. Ouvrir Parametres > Abonnements. Le bouton « Connecter » n'apparait que sur un abonnement « Non connecte ».
2. ChatGPT : cliquer « Connecter », ouvrir le lien, saisir le code affiche, attendre que la page passe a « Connecte ».
3. Claude : cliquer « Connecter », ouvrir le lien, autoriser, copier le code affiche par Claude, le coller dans le champ puis « Valider ».
4. Une tentative dure au maximum 10 minutes. Si le lien expire, cliquer de nouveau sur « Connecter » (attendre une minute entre deux departs).

## 3. Reconnecter a la main depuis le serveur (si la page ou le service echoue)

Ouvrir la console web de l'hebergeur, puis :

- ChatGPT : `runuser -u cx-exec -- env HOME=/home/cx-exec BROWSER=/bin/true /home/cx-exec/.local/bin/codex login --device-auth`
  Ouvrir le lien affiche dans le navigateur, saisir le code montre dans le terminal, attendre le message de reussite.
- Claude : `runuser -u cl-exec -- env HOME=/home/cl-exec BROWSER=/bin/true /home/cl-exec/.local/bin/claude auth login`
  Ouvrir le lien affiche, autoriser, puis coller dans le terminal le code affiche par Claude et valider avec Entree.

Apres une reconnexion, lancer `systemctl start mondev-subs-status.service` pour que la page se mette a jour. Chaque connexion terminee laisse une session active sur le compte : ne reconnecter que si l'etat est reellement « Non connecte ».

## 4. Si le service de connexion echoue

Chaine : la page appelle l'API (aucun droit), l'API depose une demande dans /var/lib/mondev/login-request.json, une unite systemd surveille ce fichier et lance l'assistant root /usr/local/sbin/mondev-subs-login, qui ecrit l'avancement dans /var/lib/mondev-login/login-<fournisseur>.json.

- Le declencheur est-il actif ? `systemctl is-active mondev-subs-login.path` (sinon `systemctl enable --now mondev-subs-login.path`)
- Que dit le service ? `journalctl -u mondev-subs-login --since today --no-pager` (ne contient ni lien ni code)
- La page repond-elle ? `systemctl is-active mondev-api`, puis `curl -s http://127.0.0.1:8810/api/subscriptions` (booleens seulement)
- Etat de la tentative : `cat /var/lib/mondev-login/login-chatgpt.json` n'est pas conseille (peut contenir un lien) ; utiliser seulement `ls -l /var/lib/mondev-login`.
- Une tentative est bloquee ? `systemctl stop mondev-login-chatgpt` ou `systemctl stop mondev-login-claude`, puis attendre une minute.
- Une demande reste coincee : `rm -f /var/lib/mondev/login-request.json`
- La page reste sur « Preparation » : verifier que l'API peut lire /var/lib/mondev-login (le service mondev-api doit avoir le groupe mondev-api, voir /etc/systemd/system/mondev-api.service.d/10-login-group.conf), puis `systemctl restart mondev-api`.
- Messages normaux : « deja connecte » (le test reel du serveur a repondu connecte), « patiente une minute » (depart trop rapproche).

En dernier recours, utiliser la methode manuelle de la section 3. Pour tout retirer, suivre /root/mondev-rollback.txt.

## 5. Si mon adresse est bannie

Apres 5 echecs de mot de passe en 10 minutes, l'adresse fautive est bannie 30 minutes (fail2ban, jail `mondev-auth`). La page ne repond plus du tout depuis cette adresse.

- Voir les adresses bannies : `fail2ban-client status mondev-auth`
- Debannir une adresse : `fail2ban-client set mondev-auth unbanip <adresse>`
- Sinon, attendre 30 minutes : le bannissement tombe tout seul.

Une autre protection existe : au-dela de 30 requetes par minute depuis une meme adresse, le serveur repond 429 (ralentissement, pas un bannissement). Attendre une minute suffit.

## 6. Credit epuise: mise en pause, reprise, alerte

- Detection: `mondev-credit-watch` (root, minuteur 1 min) lit les runs en echec (`result.json` status failed) et cherche une phrase d'epuisement ("usage limit reached", "reached your ... limit") dans stderr/stdout. Les avertissements "Approaching ..." et les runs reussis sont ignores. Il n'appelle aucun modele et ne copie aucun texte: seul l'etat est ecrit dans `/var/lib/mondev/credit.json`.
- Reprise: automatique 30 min apres la detection (variable `MONDEV_CREDIT_RETRY_SECONDS`), ou tout de suite via le bouton "Reessayer maintenant" de la page (POST socket seulement).
- Page: une bannière "Credit epuise - travail en pause" apparait sur la carte de l'abonnement concerne.
- Barriere pour l'executeur: `mondev-credit-gate <claude|codex>` retourne 0 (ok) ou 75 (en pause). A appeler avant de lancer un tour. Etat absent ou illisible = on laisse passer.
- Alerte n8n (optionnelle): mettre l'URL du webhook (https) sur la premiere ligne de `/etc/mondev/credit-webhook` (root, chmod 600). Evenements envoyes: credit_epuise, credit_repris (fournisseur et heure de reprise seulement). Fichier absent = aucune alerte.
- Remise a zero manuelle (root): `echo '{"provider":"claude"}' > /var/lib/mondev/credit-reset-request.json` (le service la consomme dans la minute).
- Retour arriere: voir /root/mondev-rollback.txt (section credit epuise).
- Non verifie sur un vrai epuisement: format exact des messages et code de sortie reels des deux CLI.

## 7. Atelier: projets, plan et revue (un tour a la fois)

- Ton message dans l'Atelier cree un projet: dossier git dans `/srv/mondev-work/projects/<id>` avec un `PLAN.md`. Aucun modele n'est appele.
- Bouton "Lancer la revue": un seul appel du runner en mode `review` (hote claude, relecteur codex (ChatGPT, via le wrapper codex), constructeur claude), apres verification de la barriere de credit. Le service root `mondev-turn` (declenche par `mondev-turn.path`) traite une demande a la fois; l'API n'a aucun droit de lancer un modele.
- Interrupteur: les appels modele ne partent QUE si le fichier `/etc/mondev/turns-enabled` existe. Sans lui, la revue repond "desactivee". Activer: `touch /etc/mondev/turns-enabled`. Couper: `rm /etc/mondev/turns-enabled`.
- Etat: `/var/lib/mondev-turns/turns.json` (root:mondev-api 640). Artefacts de revue: `/srv/mondev-work/artifacts/<id>-review`.
- Non verifie: les arguments exacts attendus par le runner pour une revue (premiere execution reelle a faire avec ton feu vert), et la lecture du verdict dans la page (onglets Code/Fichiers a brancher ensuite).
- Fichiers du projet (lecture seule): GET /api/projects/<id>/files et /file?path=; l API voit les projets via un montage en lecture seule (/var/lib/mondev-projects, drop-in mondev-api.service.d/projects.conf). Bouton Ouvrir dans la liste de gauche.
- Verdict de revue: stocke dans turns.json (verdict, resume, remarques), affiche dans la discussion; le bouton Appliquer au plan (POST /api/turns/<id>/apply, action apply du service root) ajoute les correctifs a PLAN.md et commite dans le projet. Rollback: cp -p /srv/mondev-work/backups/mondev-turn.p7.bak /usr/local/sbin/mondev-turn; cp -p /srv/mondev-work/backups/server.cjs.deployed.p7.bak /opt/mondev-api/server.cjs; systemctl restart mondev-api; cp -p /srv/mondev-work/backups/atelier.js.p7.bak /var/www/mondev-site/atelier.js
