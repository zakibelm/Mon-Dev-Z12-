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

## Suite : parcours de TaxiGo arrêté à la deuxième étape

Constat : 43 tests sur 43 réussis, mais « Interface vivante » en échec. Le parcours a été rejoué sur une copie de TaxiGo.

- L'accueil reste caché dans la page. Le banc écrivait dans ses champs, pas dans ceux de l'écran affiché. Ses repères sont maintenant effacés avant chaque remplissage.
- Le banc prenait le champ facultatif « Code de rabais » pour l'étape à remplir. Il le laisse vide et avance. Un champ obligatoire est toujours rempli.
- Serveur coupé : TaxiGo réessaie une fois après 1,5 s, puis affiche l'erreur. Le banc regardait après 0,8 s ; il attend maintenant jusqu'à 5 s. Sans message, il refuse toujours.
- **Vérifié** : 24 essais sur 24 dans un vrai navigateur, dont deux nouveaux ; l'essai « accueil caché et code de rabais » échoue sans la correction. Un parcours qui n'écrit rien reste refusé.
