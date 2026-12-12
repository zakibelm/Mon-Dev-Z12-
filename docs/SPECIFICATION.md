# Spécification des tours Full stack (format Spec Kit)

Mon Dev reprend le format de spécification de [Spec Kit](https://github.com/github/spec-kit) (gabarit `templates/spec-template.md`), sans installer l'outil.

## Déroulé

1. **Étape Contrat** : l'architecte écrit d'abord `SPEC.md` à la racine du dépôt du projet, à partir de la Demande et du plan seulement, puis `CONTRAT.md`, dont chaque endpoint cite les exigences `FR-xxx` qu'il sert. La preuve de l'étape lance `spec_kit.py check SPEC.md`. Le fichier est enregistré dans Git avec le reste de l'étape.
2. **Interface et serveur** : les deux côtés respectent `SPEC.md` et `CONTRAT.md`, sans modifier `SPEC.md`.
3. **Testeur indépendant** : il reçoit le plan approuvé puis `SPEC.md`, jamais le code. Il écrit ses tests à partir des scénarios Étant donné / Quand / Alors, des `FR-xxx`, des `SC-xxx` et de la Demande.
4. **Gel des tests** : chaque `FR-xxx` et chaque `SC-xxx` doit avoir son entrée de traçabilité (couverte, partielle ou non couverte avec raison). Le manifeste garde l'empreinte `sha256_spec`.
5. **Construction** : un tour Full stack ne démarre pas sans `SPEC.md` conforme. Si `SPEC.md` change après le gel, la construction s'arrête.

## Format

- Récits utilisateur classés par priorité, `### Récit 1 - … (Priorité : P1)`, chacun testable seul, avec au moins un scénario **Étant donné** / **Quand** / **Alors**.
- `## Exigences` : `- **FR-001** : Le système DOIT …`.
- `## Critères de réussite` : `- **SC-001** : …`, mesurable.
- Cas limites, entités clés et hypothèses quand ils servent.
- Au plus trois `[À CLARIFIER : question]` ; le testeur n'écrit pas de test sur ces points flous.

Le gabarit complet est dans `ops/lib/spec_kit.py` (`GABARIT`). Les modes Code et Front ne changent pas.
