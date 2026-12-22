# Mise en production d'un projet (GitHub, Vercel, back-end durable)

## Le flux

1. Le projet Full stack est construit et essayé sur le prototype (`prototype.z12labs.cloud`).
2. **Valider le prototype** (carte du projet, section « Mise en production ») : le commit courant est figé.
   Le projet obtient un back-end de production sur le VPS : `https://api.z12labs.cloud/a/<projet>/api/`,
   avec sa propre base SQLite (`/var/lib/mondev-production/<projet>/data/app.db`).
   Cette base est séparée du prototype : rien de ce que fait le prototype ne l'efface.
3. **Envoyer sur GitHub** : Mon Dev crée un dépôt **privé** sur le compte du jeton et y pousse l'interface :
   - la mention de démo est retirée (éléments `data-mondev-demo`, ou bandeau court dont la classe contient « demo ») ;
     ce qui reste et parle encore de démo est signalé, pas deviné ;
   - `config-api.js` (chargé en premier) envoie les appels relatifs `api/...` vers l'API de production du VPS ;
   - `vercel.json` et `_redirects` relaient aussi `/api/*` vers cette API ;
   - le dossier `serveur/` reste sur le VPS, sauf si l'option « le client prend aussi le back-end » est cochée
     (le dépôt reste relié au SQLite du VPS par défaut).
4. **Déployer sur Vercel** : les mêmes fichiers sont publiés en production sur Vercel ; l'adresse
   `https://<dépôt>.vercel.app` s'affiche sur la carte.

Raccourci : **« Valider et livrer »** (page Prototypes) fait les étapes 2 et 3 en un clic (`POST /api/prototypes/<projet>/livrer`).

« Mettre à jour GitHub » et « Redéployer sur Vercel » repartent du commit validé.

## Où mettre les jetons (Zaki)

Au choix :

- **Paramètres > Connexions** dans Mon Dev : coller le jeton, « Enregistrer ». Il est gardé sur le serveur
  (`/var/lib/mondev-publication/jetons.json`, 0600) et n'est jamais réaffiché.
- ou sur le VPS, fichier `/etc/mondev/publication.env` (root, 0600), puis `systemctl restart mondev-api` :

  ```
  GITHUB_TOKEN=github_pat_...
  VERCEL_TOKEN=...
  # VERCEL_TEAM_ID=team_...   (seulement pour publier dans une équipe Vercel)
  ```

Jetons à créer :

- GitHub : <https://github.com/settings/personal-access-tokens/new> — jeton « fine-grained », propriétaire = ton compte,
  « All repositories », permissions **Administration : Read and write** (créer le dépôt) et **Contents : Read and write** (pousser).
- Vercel : <https://vercel.com/account/settings/tokens> — portée = ton compte (ou l'équipe voulue).

## Domaine de l'API de production (une fois)

1. DNS (hPanel, zone `z12labs.cloud`) : enregistrement **A** `api` vers l'IP du VPS (comme `prototype`).
2. Sur le VPS : `certbot certonly --webroot -w /var/www/html -d api.z12labs.cloud`
   (ou `certbot --nginx -d api.z12labs.cloud`), puis relancer `ops/deploy.sh` : le site nginx est installé dès que
   le certificat existe.

## Fournisseurs interchangeables

`apps/server/publication.cjs` : `DEPOTS` (GitHub) et `HEBERGEURS` (Vercel) exposent la même petite interface
(`compte`, `publier` / `deployer`). Ajouter GitLab ou Netlify = ajouter une entrée.

## Données de démonstration

Les apps existantes insèrent des données d'exemple quand leurs tables sont vides : la base de production d'un
ancien projet démarre donc avec ces lignes. Les nouvelles constructions sautent ces lignes quand
`MONDEV_SANS_DEMO=1` est défini. Le service de production le définit pour chaque application validée (22 décembre 2026), avec `MONDEV_CODE_INSTALLATION` : un code généré à la validation, gardé dans l'état de publication, transmis par `production.json` et affiché masqué au propriétaire dans la carte. Sans compte, l'application crée le premier compte seulement avec ce code.

## Fenêtre « Déployer » (page Prototypes)

Le bouton « Déployer » ouvre une fenêtre à trois choix : **Domaine perso** (par défaut, avec le nom de domaine), **Vercel**, **Plus tard**. Rien ne part avant le clic sur « Déployer » (« Enregistrer » pour « Plus tard »). Ordre des étapes : version validée si besoin, dépôt GitHub privé si besoin (`POST /api/prototypes/<projet>/livrer`), puis le choix (`POST /api/publication/<projet>/destination`). « Plus tard » valide si besoin puis marque le projet (`POST /api/publication/<projet>/attente`), sans GitHub ni Vercel. Vercel non connecté : refus avant tout envoi. Si une étape échoue après une étape réussie, la carte montre l'état réel et « Déployer » reprend la suite.
### Domaine perso (projet full stack validé)

1. Dans la fenêtre, Zaki saisit le domaine du client. La carte affiche le réglage DNS à faire chez le registraire : un enregistrement A pour « @ » (et « www ») vers l'adresse IPv4 du VPS.
2. L'API écrit l'état voulu dans `/var/lib/mondev-publication/domaines.json` (domaine → projet, aucune commande). `mondev-domaines.path` lance `mondev-domaines` (root).
3. `mondev-domaines` : motifs stricts ; refus de z12labs.cloud et de ses sous-domaines, des racines z12.agency, optigenius.pro, xtream.space et des noms déjà servis par un autre site du VPS (un sous-domaine libre comme test.z12.agency est permis) ; DNS vers l'IP du VPS, sinon « en attente du DNS » ; vhost HTTP (défi ACME), certificat Let's Encrypt (`certbot --webroot`, nom `mondev-client-<domaine>`), vhost HTTPS (`proxy_pass` vers `/a/<projet>/` du service de production, en-tête `X-Mondev-Domaine: 1`, redirections et cookies ramenés à la racine) ; `nginx -t` avant chaque rechargement, ancien fichier remis en cas de refus ; vérification que https://<domaine>/ répond. Résultat dans `domaines-etat.json`.
4. « Vérifier le domaine » (page Prototypes) relance la vérification une fois le DNS réglé. Retirer la validation ou choisir « Plus tard » retire le vhost.

Le vhost api.z12labs.cloud efface l'en-tête `X-Mondev-Domaine`. L'adresse api reste technique (interfaces Vercel), elle n'est plus affichée dans Mon Dev.
Limite : site vitrine (Front-end) sur domaine perso pas encore branché ; Vercel en attendant.
