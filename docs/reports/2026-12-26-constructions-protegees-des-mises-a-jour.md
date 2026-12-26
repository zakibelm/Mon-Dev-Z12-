# Constructions protégées des mises à jour automatiques (26 décembre 2026)

- **Constat** : le 26 décembre à 1 h 02 (heure du Québec), la mise à jour automatique d'Ubuntu a relancé les services du serveur, dont `mondev-turn`, et coupé la construction de TaxiGo. Le travail déjà écrit était gardé.
- **Correction** : `ops/needrestart/mondev.conf`, installé dans `/etc/needrestart/conf.d/`, exclut `mondev-turn` de ces relances. Les mises à jour de sécurité continuent, et les autres services sont toujours relancés.
- **Limite** : un redémarrage complet du serveur couperait encore une construction.
