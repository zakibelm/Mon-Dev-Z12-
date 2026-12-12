# Consommation de Claude et Codex (ccusage)

`ops/mondev-conso` lance [ccusage](https://github.com/ccusage/ccusage) (version figée 20.1.3, dans `/opt/mondev-conso`) toutes les 10 minutes (`mondev-conso.timer`). Il lit les journaux locaux des CLI du serveur (compte `cl-exec` pour Claude, `cx-exec` pour Codex), hors ligne et sans télémétrie, et écrit seulement des agrégats dans `/var/lib/mondev/conso.json`.

L'API les sert en lecture seule : `GET /api/conso`. Le Centre de contrôle peut s'en servir comme source de consommation réelle.

## Ce que contient la réponse

- `claude` et `codex` : jetons et valeur au tarif de l'API pour aujourd'hui (heure de Toronto) et sur 30 jours, puis le détail par jour.
- `claude.fenetre_5h` : la fenêtre de 5 heures en cours (début, fin, jetons, projection). Elle est comparée à la plus grosse fenêtre passée, qui sert de repère et non de limite.
- `estimation: true`, toujours, avec une note : la limite exacte du plan Max n'est pas publiée. La valeur en dollars est le prix équivalent de l'API, pas une facture. La conversion en CAD utilise un taux fixe (`MONDEV_TAUX_USD_CAD`, 1,38 par défaut), à ajuster.

Le contenu des conversations n'est jamais copié.
