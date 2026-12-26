# Trois petits défauts de Mon Dev corrigés (26 décembre 2026)

- **Téléphone** : les pages débordaient de 55 px, « Paramètres » sortait de l'écran. Jusqu'à 480 px de large, le logo reste seul à l'écran ; le nom « Mon-Dev-Z12 » reste lu par les lecteurs d'écran.
- **Limite des remarques** : le message annonçait 4 000 caractères ; il annonce la vraie limite du serveur, 3 000 pour une remarque, 4 000 pour une nouvelle demande.
- **Conseil d'un échec passé** : « Consulter les contrôles en échec » ne s'affiche plus pendant qu'une étape tourne.

Le parcours réel reconnaît le nouveau début de message (« Remarque refusée ») ; ses attentes n'ont pas changé.
