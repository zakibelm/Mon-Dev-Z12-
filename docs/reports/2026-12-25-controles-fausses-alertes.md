# Trois fausses alertes du banc corrigées (25 décembre 2026)

Constat : construction complète de TaxiGo refusée par quatre contrôles, dont trois à tort.

| Contrôle | Cause | Correction |
|---|---|---|
| Secrets | Le message « 12 caractères au moins. » pris pour un mot de passe | Consigne de longueur reconnue comme texte d'interface ; « 12 chevaux bleus. » reste signalé |
| Structure HTML | Le `<title>` accessible d'une carte SVG compté comme second titre de page | Titres à l'intérieur d'un SVG comptés à part ; deux vrais titres restent refusés |
| Interface vivante | Réservation en étapes non suivie : l'accueil n'a que des listes, dates et heures | Le banc suit les étapes (8 au plus), exige une écriture 2xx, puis la relecture après rechargement |

- **Vérifié** : 22 essais sur 22 dans un vrai navigateur, dont trois nouveaux parcours en étapes (un accepté, deux refusés) ; 275 tests Python, 1 ignoré, aucun échec.
- **Non vérifié** : le banc du serveur sur TaxiGo lui-même.
- **Reste à corriger dans TaxiGo** (vrais défauts) : erreur 500 après refus puis expiration ; bouton « Calculer mon prix » 35 px sous l'écran à 390 × 844.
