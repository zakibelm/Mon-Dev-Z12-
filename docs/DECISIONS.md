# DECISIONS — journal des décisions

Format : décision, justification, statut. Les décisions A1–A5 et C01–C12 du cahier ne sont pas rejouées ici.

| # | Décision | Justification | Statut |
|---|---|---|---|
| D1 | Claudex Loop copié dans `vendor/claudex-loop/` au SHA `53cddc4` | Public, MIT, auditable ici, relevé exact | Acté |
| D2 | Assistant Frontend lié en **sous-module** (SHA `728aaf9`), non copié | Dépôt privé ; ne pas dupliquer son code, même si ce dépôt devient privé (maintenance et mises à jour plus simples) | Acté |
| D3 | Cahier dans `docs/CAHIER_DES_CHARGES_V1.1.md` | Nom demandé par le propriétaire | Acté |
| D4 | Aucune modification des sources vendorisées ni d'Assistant Frontend | Traçabilité au SHA ; le mécanisme de confrontation Claude–Codex vit dans la couche d'intégration (`INTEGRATION_LAYER.md`) | Acté |
| D5 | Écart réel : aucun second modèle ne conteste les directions frontend | Dans Assistant Frontend, seul l'humain valide ; le cahier (C01) exige un audit décisionnel avant développement | À résoudre en M3 via la couche d'intégration |
| D6 | Stack du Studio et de l'API | Point ouvert du cahier ; décision par test réel après M1, pas par préférence | **Ouvert** |
| D7 | Conformité d'usage des abonnements | Documentation officielle relevée (`COMPLIANCE.md`) : aucun blocage avéré, mais le pilotage par interface web n'est pas couvert | **NOT_VERIFIED** (ne pas confondre avec interdit) |
| D9 | **Recentrage** : Mon-Dev-Z12 est la plateforme, Claudex Loop son moteur, Assistant Frontend une brique frontend utilisée telle quelle | L'objectif est de développer des applications, pas d'adapter Assistant Frontend. Pas de portabilité systématique de ses skills vers Codex ; indépendance de l'audit obligatoire, duplication des outils non. Pas d'assistant backend autonome ; adaptateurs seulement si une incompatibilité réelle bloque | **FIGÉ** (validée par le propriétaire le 25 novembre 2026). Toute modification ultérieure doit répondre à un problème constaté pendant l'exécution |
| D8 | Passage de Mon-Dev-Z12- en privé | Recommandé ; décision du propriétaire, aucun changement de visibilité sans son autorisation | **En attente** |
| D10 | Intégration du Plan directeur et SOP consolidés (version 2.0, fournis le 30 novembre 2026) : `PLAN_DIRECTEUR.md` et `SOP.md` ; numérotation historique M0–M8 conservée ; `CRITERES_ACCEPTATION.md` remplace l'addendum introuvable ; `EXIGENCES_TRANSVERSES.md` ajoute ce que l'audit a révélé | Ne pas renuméroter les lots historiques ; un seul jeu de documents actifs ; le plan intermédiaire `PLAN_DIRECTEUR_V2.md` écrit le même jour est retiré | **Acté** (30 novembre 2026) |
