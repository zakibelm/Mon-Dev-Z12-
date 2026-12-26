# Banc : prix demandé dès l'accueil (26 décembre 2026)

- **Constat** : Zaki demande que TaxiGo affiche le prix dès l'accueil, puis un seul écran de coordonnées. Le banc aurait pris l'enregistrement du prix pour la réservation, et l'aurait cherchée en vain après rechargement.
- **Correction** : si le premier envoi écrit puis mène à un autre écran avec un formulaire, le banc continue le parcours. Sa dernière écriture acceptée est celle qu'il relit. Un petit formulaire de courriel, qui sert à revoir une donnée protégée, garde son traitement.
- **Vérifié** : 26 essais sur 26 dans un vrai navigateur, dont deux nouveaux ; le parcours « prix dès l'accueil » échoue sans la correction, et un envoi final refusé reste refusé.
- **Non vérifié** : sur la nouvelle version de TaxiGo, pas encore construite.
