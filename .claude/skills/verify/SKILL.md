---
name: verify
description: Vérifier Mon Dev en l'utilisant vraiment, avant de dire qu'un changement marche : ouvrir l'Atelier dans un navigateur, jouer le parcours, essayer de le casser, regarder les captures ordinateur, tablette et téléphone. À utiliser après tout changement de apps/web ou apps/server.
---

# Vérifier Mon Dev

Les tests disent que le code fait ce qu'on a écrit. Ce skill vérifie que Zaki peut s'en servir. Il s'ajoute aux contrôles de la CI, il ne les remplace pas.

## 1. Lancer le parcours

```bash
node .claude/skills/verify/scripts/parcours.cjs
```

Le script démarre la vraie API et la vraie interface sur des données jetables. Aucun appel au modèle, aucun accès au VPS, à GitHub ou à Vercel : les demandes s'arrêtent au fichier de demande, que le script relit.

- Sortie 0 : tout est RÉUSSI. Sortie 1 : au moins un ÉCHEC. Sortie 2 : navigateur absent ou script en panne, donc **INCONNU**, jamais « réussi ».
- Les captures et `resultats.json` sont dans le dossier affiché à la fin (`--sortie DOSSIER` pour le choisir).
- Navigateur : celui du banc (`MONDEV_BROWSER_DIR`, par défaut `/opt/mondev-browser`). Ailleurs, installer `playwright-core` hors du dépôt avec `ops/browser/package.json`, puis donner `MONDEV_BROWSER_DIR` et, au besoin, `MONDEV_CHROME` (chemin de Chrome).

## 2. Vérifier ce qui vient de changer

Le parcours fixe ne connaît pas le nouveau changement. Lire le diff, puis :

1. Écrire en une phrase ce que Zaki doit pouvoir faire maintenant.
2. Ajouter ce geste au script, avec le résultat attendu à l'écran **et** dans le fichier de demande.
3. Essayer de le casser d'au moins deux façons : vide, trop long, double clic, serveur occupé ou coupé, rechargement au milieu.

Un correctif de bogue : montrer d'abord l'échec sans le correctif, puis la réussite avec.

## 3. Regarder les captures

Ouvrir chaque image et la juger avec le skill `ergonomie-interface` : 1366 × 650, 1280 × 600, tablette, téléphone. Texte coupé, élément superposé, action principale cachée : le script ne voit pas tout, l'œil tranche.

## 4. Corriger ou s'arrêter

- Échec dû au changement : corriger le code, relancer tout le parcours. Jamais affaiblir une attente.
- Échec déjà présent avant le changement (le vérifier sur `main`) : le signaler avec sa solution, sans élargir le lot.
- Même échec après trois hypothèses : s'arrêter et le dire.

## 5. Rendre compte

Court : ce qui a été essayé, RÉUSSI / ÉCHEC / INCONNU, les captures, et chaque problème avec son action et son bénéfice.

Toujours dire ce que ce parcours **ne couvre pas** : la construction par le modèle, le prototype vivant, nginx et le VPS. Pour un prototype, vérifier sur son lien vivant (skill `pilotage-mon-dev`). Ce skill n'autorise ni fusion ni déploiement.
