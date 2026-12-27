"""Règles du gel des tests indépendants, lues par le gel (qui refuse) et par le testeur (qui les annonce).

Une seule source : le modèle reçoit exactement ce que le gel vérifie (leçon du salon, 25 déc. 2026 :
un fichier de tests valable était refusé pour des règles jamais annoncées).
"""
import re

import spec_kit

ALLOWED = {
    'node:test', 'node:assert', 'node:assert/strict', 'node:child_process',
    'node:http', 'node:net', 'node:fs', 'node:fs/promises', 'node:path',
    'node:url', 'node:os', 'node:crypto', 'node:timers/promises',
    'node:readline', 'node:module',
    # SQLite est imposé aux projets Full stack : le juge doit pouvoir relire la base (bac isolé, sans réseau).
    'node:sqlite',
}
BLOCKED = (
    ('eval', r'\beval\s*\('), ('new Function', r'\bnew\s+Function\b'),
    ('fetch', r'\bfetch\s*\('), ('XMLHttpRequest', r'\bXMLHttpRequest\b'),
    ('WebSocket', r'\bWebSocket\b'), ('execSync', r'\bexecSync\b'),
    ('rmSync', r'\brmSync\b'), ('unlinkSync', r'\bunlinkSync\b'),
    # Un test abandonné compte comme un échec au banc : le juge n'en écrit pas (TaxiGo, 27 déc. 2026, 11 abandons).
    ('.skip() et .todo()', r'\.\s*(?:skip|todo)\s*\('),
    ('options skip et todo', r'\b(?:skip|todo)\s*:'),
    ('writeFileSync', r'\bwriteFileSync\b'), ('appendFileSync', r'\bappendFileSync\b'),
)


def plan_trace_ids(text, accepted):
    expected = {}
    fence = None
    section = 'exigence'
    for line in text.splitlines():
        fenced = re.match(r'^\s*(\x60{3,}|~~~+)', line)
        if fenced:
            char = fenced[1][0]
            if fence is None:
                fence = char
            elif fence == char:
                fence = None
            continue
        if fence:
            continue
        heading = re.match(r'^#{1,2}\s+(.+?)\s*#*$', line)
        if heading:
            title = heading[1].strip().casefold()
            section = ('demande' if title == 'demande' else
                       'reserve' if title.startswith('réserves acceptées') else 'exigence')
        found = re.match(r'^\s*(?:#{1,6}\s+|[-*+]\s+|\d+[.)]\s+)?(?:\*\*)?'
                         r'(?:\[([A-Z][A-Z0-9_]*-\d{1,4})\]|'
                         r'([A-Z][A-Z0-9_]*-\d{1,4})(?=(?:\*\*)?\s*(?:[:—–]|\s-\s|$)))', line)
        if found and section != 'demande':
            identifier = found[1] or found[2]
            if section == 'reserve' or identifier not in expected:
                expected[identifier] = section
    expected.update((identifier, 'reserve') for identifier in accepted)
    return expected


def attendus(plan, accepted=(), spec=None):
    """Identifiants que la traçabilité doit contenir, avec leur type exact."""
    expected = plan_trace_ids(plan, accepted)
    if spec is not None:
        for identifier, kind in spec_kit.identifiants(spec).items():
            expected.setdefault(identifier, kind)
    return expected


# Portée du juge selon le mode. Mode Code (API seule) : HTTP et lecture de fichiers, comme avant.
PORTEE_CODE = '\n'.join((
    "- Un test ne doit échouer que sur un vrai écart. Quand tu lis du code ou du style, retire d'abord les commentaires, et accepte les écritures équivalentes (par exemple « overflow: hidden auto » vaut « overflow-y: auto »). Si toutes les écritures valides ne peuvent pas être reconnues par lecture de fichier, n'écris pas le test : statut partielle ou non_couverte, avec la raison.",
    "- Teste les réserves acceptées et les exigences vérifiables par HTTP ou par lecture seule des fichiers de PROJET avec node:fs. Si seule une partie d'une exigence peut être vérifiée, utilise partielle et explique le reste. Réserve non_couverte aux points qu'aucune de ces deux méthodes ne peut vérifier. Laisse leurs tests vides et donne la raison pour non_couvertes.",
    "- Pour les règles du contrat qui le demandent, lis index.html et vérifie un titre non vide avec un libellé français cohérent et un lien dont href vaut /sante. Recherche l'absence de la valeur de jeton de test réellement utilisée par le juge dans les fichiers de serveur/ (hors tests) et les scripts de démarrage du projet. N'affiche ni cette valeur ni le contenu de fichiers en cas d'échec. Dans serveur/tests, vérifie l'utilisation de node:test et compte les déclarations de test identifiables par lecture seule pour vérifier le minimum demandé. Si le nombre réel ne peut pas être établi statiquement, signale la limite. Reste dans PROJET, sans suivre de liens symboliques et sans écrire de fichier pour ces vérifications.",
))
# Full stack : boîte noire. Lire le code de la page donnait des fausses alertes qui bloquaient une solution
# correcte (salon, 25 déc. 2026 : « Aucun formulaire » alors que la page les crée par script). La preuve
# « interface » ouvre déjà la page dans un vrai navigateur.
PORTEE_FULLSTACK = '\n'.join((
    "- Tu juges le comportement du serveur, jamais l'écriture du code. Moyens permis : lancer le serveur, lui envoyer des requêtes HTTP, relire en lecture seule la base que tu lui as donnée, l'arrêter et le relancer (persistance, variables d'environnement prévues au contrat).",
    "- Ne lis aucun fichier de PROJET : ni index.html, ni variantes, ni code, ni styles, ni tests du projet, ni documents. Ne déduis rien de la structure du HTML, du CSS ou du JavaScript reçus par HTTP : une page construite par script n'y montre pas ses formulaires. Sur une page reçue, vérifie seulement le statut, les en-têtes et l'absence d'une valeur secrète ou interdite par le contrat.",
    "- L'écran (présence d'éléments, affichage, navigation, tailles, textes visibles) est vérifié ailleurs, dans un vrai navigateur. Une exigence d'écran, de code, de nommage, de tests du projet ou de documents est non_couverte, avec la raison « Vérifié par la preuve d'interface » ou « Hors comportement du serveur ». Beaucoup d'entrées non_couvertes est normal.",
    "- Priorités : règles métier, validation des entrées et codes d'erreur, accès refusé sans connexion ou avec un mauvais jeton, données personnelles absentes des réponses publiques, conflits et doublons, persistance après redémarrage, mode production sans donnée de démonstration si le contrat le prévoit.",
    "- Un test ne doit échouer que sur un vrai écart avec un comportement écrit dans le contrat. Si une exigence plus récente remplace une ancienne, seule la plus récente compte. Au moindre doute sur l'attente exacte, n'écris pas le test : partielle ou non_couverte, avec la raison.",
))


def portee(fullstack):
    return PORTEE_FULLSTACK if fullstack else PORTEE_CODE


def consignes(expected):
    """Texte ajouté aux consignes du testeur : les refus du gel, puis la liste exacte des identifiants."""
    lignes = [
        '- Contrôle automatique : ton fichier est refusé en entier s\'il ne respecte pas un seul de ces points.',
        '  - Modules permis, et aucun autre : ' + ', '.join(sorted(ALLOWED)) + '.',
        '  - Textes interdits partout, même dans un commentaire ou une chaîne : '
        + ', '.join(name for name, _ in BLOCKED) + '. Pour les requêtes, utilise node:http.',
        '  - N\'écris aucun fichier et n\'en supprime aucun : le bac est jetable, ne nettoie pas les dossiers temporaires. '
        'Un point qui demande d\'écrire un fichier est partielle ou non_couverte.',
        '  - Aucune adresse http(s) autre que 127.0.0.1 ou localhost.',
    ]
    if expected:
        lignes.append('  - La traçabilité contient chacun de ces identifiants, une seule fois, avec ce type exact '
                      '(tu peux en ajouter d\'autres) :')
        for kind in ('exigence', 'reserve'):
            ids = [i for i, k in expected.items() if k == kind]
            if ids:
                lignes.append('    type « ' + kind + ' » : ' + ', '.join(ids) + '.')
    lignes.append('  - Au moins une entrée de type « demande ». Chaque raison fait 240 caractères au plus, sur une ligne.')
    return '\n'.join(lignes)
