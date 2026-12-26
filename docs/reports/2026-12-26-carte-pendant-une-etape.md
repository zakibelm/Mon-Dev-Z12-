# Atelier : une seule information pendant une étape (26 décembre 2026)

- **Constat** (Zaki) : pendant la construction de TaxiGo, la carte montrait en haut l'ancien rapport et « Relancer la mission », et en bas « Le modèle travaille ». Mon Dev semblait arrêté.
- **Correction** : quand une étape tourne hors mission, la carte dit seulement laquelle, depuis quelle heure, et « Mon Dev travaille : rien à relancer ». Le rapport et le bouton reviennent quand l'étape est finie. Une mission en cours garde son suivi et son bouton d'arrêt.
- **Vérifié** : 29 essais web sur 29 dans un vrai navigateur, dont un nouveau qui échoue sans la correction. Parcours réel : 13 réussis, 2 échecs déjà présents sur `main` (message de limite des remarques, débordement de 55 px sur téléphone).
- **Non vérifié** : sur le serveur, tant que la version n'est pas installée.
