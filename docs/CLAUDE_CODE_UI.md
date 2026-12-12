# Claude Code UI (CloudCLI)

[Claude Code UI](https://github.com/siteboon/claudecodeui) (paquet `@cloudcli-ai/cloudcli`, version figée 1.37.13) donne une interface web à Claude Code sur le VPS.

## Sécurité

- Compte dédié `ccui`, sans sudo, avec sa propre connexion Claude, séparée des comptes de l'orchestrateur.
- Écoute sur `127.0.0.1:3011` seulement (`HOST=127.0.0.1`). Rien n'est ouvert dans nginx ni dans le pare-feu.
- Accès depuis les appareils de Zaki par Tailscale (`tailscale serve` sur le port 8444, sans toucher à ce qui est déjà servi), visible seulement sur son réseau Tailscale. Jamais par l'adresse publique.
- Le port 3001 était déjà pris sur le VPS par un autre service : l'interface utilise 3011, et le script s'arrête si le port est occupé.
- Un seul utilisateur. Il est créé par le script d'installation avec un mot de passe aléatoire, écrit dans `/etc/mondev/cloudcli-identifiants` (root seulement) et jamais affiché. Personne d'autre ne peut prendre la place.
- Sans Tailscale connecté, le service reste arrêté.

## Installation (depuis Git, sur le VPS)

Après le déploiement : `/usr/local/sbin/mondev-cloudcli-setup /srv/mondev-work/deploy`. Le script crée le compte, installe l'application et la CLI Claude du compte, crée l'utilisateur unique et vérifie l'écoute. Il sert ensuite l'interface par Tailscale, ou arrête le service si Tailscale n'est pas connecté.

## À faire par Zaki

1. Installer Tailscale sur le VPS et le connecter à son compte : `curl -fsSL https://tailscale.com/install.sh | sh` puis `tailscale up`. La commande donne un lien de connexion qu'il ouvre lui-même. Installer aussi Tailscale sur son téléphone ou son PC, avec le même compte.
2. Relancer `/usr/local/sbin/mondev-cloudcli-setup /srv/mondev-work/deploy`.
3. Connecter Claude pour le compte `ccui` : `runuser -u ccui -- /home/ccui/.local/bin/claude`, puis `/login` dans la CLI.
4. Lire ses identifiants : `cat /etc/mondev/cloudcli-identifiants` (dans le terminal hPanel, sans les partager), puis ouvrir l'adresse affichée par `tailscale serve status` depuis un appareil du réseau Tailscale.

Les outils de Claude sont désactivés par défaut dans l'interface ; on les active un par un dans ses réglages.
