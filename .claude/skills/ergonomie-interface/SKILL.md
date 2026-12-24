---
name: ergonomie-interface
description: Règles d'ergonomie de Mon Dev pour toute interface construite ou corrigée : sections entières à l'écran, menu latéral vers les sections, aucun texte coupé, images servies, lecture réessayée, prototype gardé un mois.
---

# Ergonomie des interfaces Mon Dev

Le métier que Zaki veut garder pour chaque projet : une interface claire et nette, facile à voir, à comprendre, à consulter et à déployer, affichée de manière modulaire. Ces règles viennent du test du salon H-Barber (23 déc. 2026). Elles sont aussi injectées dans les consignes du constructeur (`ops/mondev-turn`, règles front-end) : ce fichier en est la référence lisible.

L'identité visuelle (palette, typographie, ton) reste la décision de Zaki : ces règles portent sur l'ergonomie, pas sur le style.

## 1. Chaque section entière à l'écran, quel que soit l'appareil

- Une page est faite de sections indépendantes. Chacune tient entière dans la hauteur **réellement visible** : ordinateur 1366 × 650 et 1280 × 600 (barres du navigateur et de Windows déduites, constat du 23 déc. 2026 sur l'espace salon), tablette et téléphone.
- Aucune zone vide ne pousse du contenu sous la ligne de flottaison : blocs côte à côte plutôt qu'un résumé à gauche et un grand vide à droite.
- Tout y est visible et compréhensible d'un coup d'œil : aucun texte coupé, à moitié caché, superposé à un autre élément ou à aller chercher.
- Tailles des titres et des visuels avec `clamp()` et la hauteur d'écran (`svh`). Jamais un titre géant qui pousse l'action principale sous la ligne de flottaison.
- Section trop longue pour un téléphone : son contenu défile à l'intérieur de la section, il ne déborde pas.
- Premier écran : l'en-tête, le titre et l'action principale (réserver, choisir) visibles sans défiler.

## 2. Menu latéral vers les sections

- Une page à plusieurs sections a un menu latéral (sidebar) en verre dépoli, assorti au thème, fermé par défaut.
- Il s'ouvre et se rétracte d'un clic. Il liste les sections ; un clic amène en douceur à la section choisie.
- Pendant le défilement, la section courante y est indiquée.
- Sur téléphone, il s'ouvre en tiroir. Accessible au clavier (focus visible, Échap ferme).

## 3. Images et fichiers joints

- Une image jointe par Zaki (bouton « + ») est utilisée telle quelle ; cadrage et taille par CSS.
- La page l'appelle par un chemin relatif (`assets/remarques/...`), et le serveur du projet sert ce dossier avec le bon type d'image. Un test le vérifie.
- La preuve d'interface échoue sur toute image du site non servie (« image absente »).

## 4. Robustesse perçue

- Une lecture (GET) qui échoue au chargement est réessayée une fois après environ 1,5 s avant d'afficher l'erreur : un prototype qui se réveille répond souvent à la deuxième demande.
- Jamais de nouvel essai automatique pour une écriture.
- Si l'API ne répond pas : message d'erreur clair en français, jamais de faux enregistrement.

## 5. Ce que Zaki voit dans Mon Dev

- Un seul lien par étape ; l'adresse technique (api) n'est jamais affichée.
- Le prototype reste en ligne un mois au plus, même après la mise en ligne. Zaki le retire avec « Retirer le lien du prototype » quand il a fini (D18).
- L'aperçu statique (« Aperçu navigateur ») n'a ni serveur ni images : on vérifie toujours sur le prototype vivant.
- La bannière DÉMO et le bouton Remarques du prototype flottent, sans hauteur dans la page : le prototype a la mise en page exacte du vrai site, et ce qu'on y mesure vaut pour la production.

## 6. Niveau visuel (déjà exigé, mis en avant)

Assistant Frontend couvre déjà une bonne part de ce niveau ; Mon Dev le met en avant dans ses consignes (`NIVEAU_FRONT`) :
- **Mouvement :** chaque section et chaque liste entrent avec une animation, transitions entre les écrans, menus animés, micro-interactions. GSAP (avec ScrollTrigger) quand il apporte un vrai mouvement ; sinon CSS. Toujours une version sans mouvement (`prefers-reduced-motion`).
- **Glassmorphisme :** menus, cartes, fenêtres et menu latéral en verre dépoli (flou, fond semi-transparent, bordure fine, ombre douce).
- **Couleurs :** une primaire (actions, accents), une secondaire (fonds, détails), plus fond et texte, en variables CSS ; elles dérivent du thème choisi par Zaki (ex. couleurs du logo).
- **Contraste :** texte d'au moins 4,5:1 (3:1 pour les grands titres et les icônes), y compris sur le verre et pour les états désactivés ou fermés.

## Vérifier avant de dire « conforme »

Section par section, à 1366 × 650 et 1280 × 600, sur tablette et sur téléphone : chaque section entière et lisible, aucun texte coupé, menu latéral qui s'ouvre, se rétracte et amène à chaque section, images visibles sur le prototype vivant. Une capture par appareil dans le rapport.
