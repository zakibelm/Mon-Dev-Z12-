# EXIGENCES_TRANSVERSES — exigences issues de l'audit du 30 novembre 2026

Ce document **complète** `PLAN_DIRECTEUR.md` et `SOP.md` (fournis par le propriétaire le 30 novembre 2026, version 2.0) ; il ne les remplace pas. Il ne contient que ce que ces deux documents ne couvrent pas, tiré de l'audit « truth mode » et red team (`reports/AUDIT_TRUTH_REDTEAM_2026-11-30.md`). Les lots sont ceux du plan directeur (M0–M8). En cas de contradiction : décisions du propriétaire, puis cahier v1.1, puis plan directeur, puis ce document.

| # | Problème | Action | Bénéfice | Lot |
|---|---|---|---|---|
| E1 | Le moteur lance les CLI sans épurer l'environnement ; une clé API présente basculerait en facturation sans alerte | Exécuteur de CLI avec environnement minimal en liste blanche ; contrôle `claude auth status` et `codex login status` avant chaque tour ; test négatif avec une fausse clé (N1) | Zéro facturation involontaire, démontré | M1 (test), M2 (mise en œuvre) |
| E2 | Une injection de prompt peut viser les fichiers d'identifiants des CLI (l'env. 2 vit à côté de ses jetons) | Menace S11 ; test négatif N2 ; stockage par trousseau si le CLI le permet ; sortie réseau restreinte | Le vol de session par un projet piégé est testé avant d'exister | M1, M2, M6 |
| E3 | Le sous-module peut disparaître par `git add -A` | Garde automatique qui échoue si le gitlink `160000` manque | L'épinglage ne casse pas en silence | M0 |
| E4 | Statuts de conformité qui dépassent leurs sources ; limites des plans pensées pour un usage « ordinaire et individuel » ; suspension possible sans préavis | Statuts alignés (fait dans `COMPLIANCE.md`) ; confirmation écrite d'Anthropic ; décision explicite sur les crédits API du 7 octobre | Le risque est décidé, pas découvert | Avant M1 |
| E5 | Le dépôt public expose la structure interne d'Assistant Frontend | Passage en privé (autorisation du propriétaire) | Savoir-faire interne protégé | M0 |
| E6 | Quotas et limites inconnus | Suivi « inconnu » tant que les CLI ne l'exposent pas ; simulation des quotas | Aucun faux chiffre affiché | M1, M5 |
| E7 | Le SOP-03 prévoit 5 verdicts ; le moteur n'en connaît que 3 (`APPROVED`, `REVISE`, `BLOCKED`, vérifiés dans `runner.py`) | Dans la couche d'intégration : `APPROVED_WITH_RESERVATIONS` = `APPROVED` avec constats mineurs seulement (le moteur interdit `APPROVED` avec constat élevé ou moyen non résolu) ; `WAITING_USER` = état d'orchestration, pas un verdict de relecteur | Réutilisation du moteur natif sans le modifier | M2 |
| E8 | Le plan (§21) liste `RUNBOOK.md`, qui n'existe pas | Le produire en M8 à partir de l'exploitation réelle, pas avant | Un runbook fondé sur des faits | M8 |
| E9 | Le plan (§6.5) définit 9 contrats d'échange (Task, Proposal, Review, Revision, Decision, Execution, Evidence, Inspection, Checkpoint) | Les adopter tels quels ; ne pas en ajouter ; réutiliser les structures natives du moteur quand elles existent | Un seul vocabulaire | M2 |
