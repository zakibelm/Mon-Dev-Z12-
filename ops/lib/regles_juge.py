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
