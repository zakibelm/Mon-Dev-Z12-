# Banc : prix calculé en direct (26 décembre 2026)

- **Constat** : TaxiGo refondu calcule le prix pendant la saisie et garde « Réserver à ce prix » désactivé jusqu'au résultat. Le banc cliquait aussitôt les champs remplis, sans effet, puis prenait l'estimation pour l'envoi : « le formulaire ne se vide pas apres l ajout (POST api/v1/estimation 200) ».
- **Correction** : comme un visiteur, le banc attend la fin du calcul et l'activation du bouton (4 s au plus) avant d'envoyer. Il laisse vide un code de rabais facultatif. Un bouton jamais activé n'est pas forcé.
- **Vérifié** : 28 essais sur 28 dans un vrai navigateur, dont deux nouveaux ; le premier reproduit l'échec de TaxiGo sans la correction, le second confirme qu'un bouton jamais activé reste refusé.
