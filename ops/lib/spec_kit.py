"""Format de spécification inspiré de Spec Kit (github/spec-kit), sans l'outil.

Un tour Full stack commence par SPEC.md à la racine du dépôt du projet :
récits utilisateur priorisés avec scénarios Étant donné / Quand / Alors,
exigences FR-xxx, critères de réussite SC-xxx. Le testeur indépendant et
les deux côtés (interface et serveur) lisent ce fichier.

Usage : python3 spec_kit.py check SPEC.md   (code 0 si conforme, 1 sinon)
"""
import hashlib
import os
import re
import stat
import sys
import unicodedata

NOM = 'SPEC.md'
LIMITE = 200000
MAX_A_CLARIFIER = 3
OBLIGATOIRES = (
    ('scenarios', 'scenarios utilisateur'),
    ('exigences', 'exigences'),
    ('criteres', 'criteres de reussite'),
)
ID_LIGNE = re.compile(r'^\s*(?:[-*+]\s+|\d+[.)]\s+)?(?:\*\*)?\[?((?:FR|SC)-\d{3})\]?'
                      r'(?=(?:\*\*)?\s*(?:[:—–]|\s-\s))')
RECIT = re.compile(r'^###\s+.+\(\s*priorit[eé]\s*:?\s*P\d\s*\)', re.IGNORECASE)
A_CLARIFIER = re.compile(r'\[\s*[AÀ]\s+CLARIFIER', re.IGNORECASE)

GABARIT = """# Spécification : <titre court>

**Statut** : Brouillon | **Créée le** : AAAA-MM-JJ
**Demande d'origine** : « <la Demande du plan, recopiée> »

## Scénarios utilisateur et tests *(obligatoire)*

### Récit 1 - <titre> (Priorité : P1)

<le parcours en langage simple>

**Pourquoi cette priorité** : <la valeur apportée>
**Test indépendant** : <comment vérifier ce récit seul>
**Scénarios d'acceptation** :
1. **Étant donné** <état initial>, **Quand** <action>, **Alors** <résultat attendu>

### Cas limites

- Que se passe-t-il quand <condition limite> ?

## Exigences *(obligatoire)*

### Exigences fonctionnelles

- **FR-001** : Le système DOIT <capacité précise et vérifiable>
- **FR-002** : Les utilisateurs DOIVENT pouvoir <action> [À CLARIFIER : <question>]

### Entités clés *(si des données sont en jeu)*

- **<Entité>** : <ce qu'elle représente, ses liens, sans détail d'implémentation>

## Critères de réussite *(obligatoire)*

### Résultats mesurables

- **SC-001** : <résultat mesurable, indépendant de la technologie>

## Hypothèses

- <utilisateurs visés, limites du périmètre, dépendances>
"""


ESPACES_RESERVES = tuple(sorted(set(re.findall(r'<[^<>\n]+>', GABARIT))))


def _plat(texte):
    texte = unicodedata.normalize('NFKD', texte)
    return ''.join(c for c in texte if not unicodedata.combining(c)).casefold()


def _section(titre):
    t = _plat(titre)
    for cle, debut in OBLIGATOIRES:
        if t.startswith(debut):
            return cle
    return None


def _lignes(texte):
    """Lignes hors blocs de code, avec la section de niveau 2 où elles se trouvent."""
    clos = None
    section = None
    for ligne in texte.splitlines():
        cloture = re.match(r'^\s*(\x60{3,}|~~~+)', ligne)
        if cloture:
            char = cloture[1][0]
            if clos is None:
                clos = char
            elif clos == char:
                clos = None
            continue
        if clos:
            continue
        titre = re.match(r'^##\s+(.+?)\s*#*$', ligne)
        if titre:
            section = _section(titre[1])
            yield ligne, section, True
            continue
        yield ligne, section, False


def identifiants(texte):
    """Identifiants FR-xxx et SC-xxx dans l'ordre, chacun classé « exigence »."""
    vus = {}
    for ligne, section, _titre in _lignes(texte):
        m = ID_LIGNE.match(ligne)
        if not m:
            continue
        ident = m[1]
        attendu = 'exigences' if ident.startswith('FR-') else 'criteres'
        if section == attendu and ident not in vus:
            vus[ident] = 'exigence'
    return vus


def verifier(texte):
    """Liste des écarts au format (vide si la spécification est conforme)."""
    erreurs = []
    if not texte.strip():
        return ['SPEC.md est vide.']
    if len(texte.encode('utf-8')) > LIMITE:
        return ['SPEC.md est trop volumineux.']
    sections = set()
    recits = scenarios = 0
    ids = {'FR': [], 'SC': []}
    hors_place = []
    for ligne, section, titre in _lignes(texte):
        if titre:
            if section:
                sections.add(section)
            continue
        if section == 'scenarios' and RECIT.match(ligne):
            recits += 1
        plat = _plat(ligne)
        if section == 'scenarios' and 'etant donne' in plat and 'quand' in plat and 'alors' in plat:
            scenarios += 1
        m = ID_LIGNE.match(ligne)
        if m:
            ident = m[1]
            attendu = 'exigences' if ident.startswith('FR-') else 'criteres'
            if section != attendu:
                hors_place.append(ident)
            ids[ident[:2]].append(ident)
    for cle, debut in OBLIGATOIRES:
        if cle not in sections:
            erreurs.append('Section obligatoire absente : %s.' % debut.capitalize())
    if not recits:
        erreurs.append('Aucun récit utilisateur avec priorité (Priorité : P1).')
    if not scenarios:
        erreurs.append("Aucun scénario d'acceptation Étant donné / Quand / Alors.")
    if not ids['FR']:
        erreurs.append('Aucune exigence fonctionnelle FR-001.')
    if not ids['SC']:
        erreurs.append('Aucun critère de réussite SC-001.')
    doubles = sorted({i for liste in ids.values() for i in liste if liste.count(i) > 1})
    if doubles:
        erreurs.append('Identifiants en double : %s.' % ', '.join(doubles))
    if hors_place:
        erreurs.append('Identifiants hors de leur section : %s.' % ', '.join(sorted(set(hors_place))))
    oublies = [e for e in ESPACES_RESERVES if e in texte]
    if oublies:
        erreurs.append('Gabarit non rempli : %s.' % ', '.join(oublies[:3]))
    restants = len(A_CLARIFIER.findall(texte))
    if restants > MAX_A_CLARIFIER:
        erreurs.append('Trop de points [À CLARIFIER] : %d (maximum %d).' % (restants, MAX_A_CLARIFIER))
    return erreurs


def applicable(projet):
    """La spécification fait partie du contrat des projets Full stack."""
    return isinstance(projet, dict) and projet.get('mode_eff') == 'fullstack'


def lire(dossier):
    """Octets de SPEC.md (fichier régulier, sans lien symbolique), ou None s'il est absent."""
    chemin = os.path.join(dossier, NOM)
    try:
        fd = os.open(chemin, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    except FileNotFoundError:
        return None
    with os.fdopen(fd, 'rb') as f:
        if not stat.S_ISREG(os.fstat(f.fileno()).st_mode):
            raise ValueError('SPEC.md doit être un fichier régulier.')
        data = f.read(LIMITE + 1)
    if len(data) > LIMITE:
        raise ValueError('SPEC.md est trop volumineux.')
    data.decode('utf-8', errors='strict')
    return data


def empreinte(data):
    return hashlib.sha256(data).hexdigest()


def main(argv):
    if len(argv) != 3 or argv[1] != 'check':
        print('usage : spec_kit.py check SPEC.md', file=sys.stderr)
        return 2
    try:
        with open(argv[2], 'rb') as f:
            texte = f.read(LIMITE + 1).decode('utf-8', errors='strict')
    except (OSError, UnicodeError):
        print('SPEC.md illisible ou absent.', file=sys.stderr)
        return 1
    erreurs = verifier(texte)
    for e in erreurs:
        print(e, file=sys.stderr)
    if erreurs:
        return 1
    ids = identifiants(texte)
    print('SPEC.md conforme : %d identifiant(s).' % len(ids))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
