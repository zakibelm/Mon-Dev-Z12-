import collections
import html.parser
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import socket
import sqlite3
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

P=Path('/proof/project')
DBIN=Path('/usr/lib/postgresql/16/bin')
METHODS='GET|POST|PATCH|PUT|DELETE'
FAILURES=[]

class ProofError(Exception):
    pass

def need(value, reason):
    if not value:
        raise ProofError(reason)

def run(argv, cwd=P, timeout=10, data=None, env=None):
    return subprocess.run(argv,cwd=cwd,timeout=timeout,input=data,env=env,
                          stdout=subprocess.PIPE,stderr=subprocess.PIPE)

def measured(name, fn):
    start = time.monotonic()
    status, reason = 'pass', ''
    try:
        value = fn()
        if isinstance(value, tuple):
            status, reason = value
        else:
            reason = value
    except ProofError as exc:
        status, reason = 'fail', str(exc)
    except subprocess.TimeoutExpired:
        status, reason = 'fail', 'delai depasse'
    except Exception as exc:
        status, reason = 'error', type(exc).__name__
    print(json.dumps({'name': name, 'status': status, 'reason': reason,
                      'seconds': round(time.monotonic()-start, 3)}), flush=True)
    if status in ('fail', 'error'):
        FAILURES.append(name)

class Html(html.parser.HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.tags=collections.Counter()
        self.ends=collections.Counter()
        self.ids=set()
        self.refs=[]
        self.js=[]
        self.visible=[]
        self.fragment=[]
        self.active=None
        self.script_type=''
        self.doctypes=0
        self.svg=0
    def handle_decl(self, decl):
        self.doctypes+=decl.strip().lower()=='doctype html'
    def handle_starttag(self, name, attrs):
        if name=='svg':
            self.svg+=1
        # Le <title> d'un dessin SVG est son titre accessible, pas celui de la page (carte de TaxiGo, 25 déc. 2026).
        self.tags['svg:title' if name=='title' and self.svg else name]+=1
        attrs=dict(attrs)
        if attrs.get('id'):
            self.ids.add(attrs['id'])
        for attr in ('src','href','poster','action'):
            if attrs.get(attr):
                self.refs.append((name,attr,attrs[attr]))
        if attrs.get('srcset'):
            for item in attrs['srcset'].split(','):
                if item.split():
                    self.refs.append((name,'srcset',item.split()[0]))
        if name in ('script','style'):
            self.active=name
            self.fragment=[]
            self.script_type=attrs.get('type','') if name=='script' else ''
        if attrs.get('style'):
            self.css(attrs['style'])
    def handle_startendtag(self, name, attrs):
        self.handle_starttag(name,attrs)
        self.handle_endtag(name)
    def css(self, css):
        for value in re.findall(r"""url\(\s*['"]?([^)'"\s]+)""",css,re.I):
            self.refs.append(('style','url',value))
    def handle_endtag(self, name):
        self.ends['svg:title' if name=='title' and self.svg else name]+=1
        if name=='svg' and self.svg:
            self.svg-=1
        if name==self.active:
            text=''.join(self.fragment)
            if name=='script' and self.script_type in ('','module','text/javascript','application/javascript'):
                self.js.append(text)
            if name=='style':
                self.css(text)
            self.active=None
    def handle_data(self, data):
        if self.active:
            self.fragment.append(data)
        else:
            self.visible.append(data)

def html():
    page=Html()
    page.feed((P/'index.html').read_text(encoding='utf-8'))
    page.close()
    return page

def html_nonempty():
    path=P/'index.html'
    need(path.is_file() and bool(path.read_bytes().strip()),'index.html est absent ou vide')
    return f'{path.stat().st_size} octets'

def html_structure():
    page=html()
    need(page.doctypes==1 and page.active is None,'doctype absent ou script/style non ferme')
    need(all(page.tags[t]==page.ends[t]==1 for t in ('html','head','body','title')),
         'structure html/head/body/title invalide')
    for script in page.js:
        p=run(['node','--input-type=module','--check','-'],data=script.encode())
        need(p.returncode==0,'syntaxe JavaScript inline invalide')
    return f'structure HTML verifiee; scripts inline analyses={len(page.js)}'

def html_refs():
    page=html()
    missing=0
    external=0
    relevant=0
    for tag,attr,raw in page.refs:
        if raw.startswith(('#','data:','mailto:','tel:','javascript:')):
            continue
        url=urllib.parse.urlsplit(raw)
        if url.scheme or url.netloc:
            external+=1
            continue
        if not url.path:
            continue
        relevant+=1
        target=(P/urllib.parse.unquote(url.path).lstrip('/')).resolve()
        if not target.is_relative_to(P) or not target.exists():
            missing+=1
    need(not missing,f'references locales manquantes={missing}')
    need(not external,f'references externes sans autorisation hors ligne={external}')
    return f'references locales={relevant}; manquantes={missing}; externes={external}'

def filler():
    visible=' '.join(html().visible)
    hits=len(re.findall(r'\b(?:TODO|FIXME|Lorem\s+ipsum|texte\s+de\s+remplissage)\b',visible,re.I))
    need(hits==0,f'marqueurs dans le texte HTML={hits}')
    return 'aucun marqueur dans le texte HTML'

RULES={
 'cle_privee':r'-----BEGIN (?:[A-Z0-9]+ )?PRIVATE KEY-----',
 'cle_fournisseur':r'\b(?:sk-(?:ant-|proj-)?[A-Za-z0-9_-]{28,}|gh[pousr]_[A-Za-z0-9_]{30,}|github_pat_[A-Za-z0-9_]{40,}|AKIA[A-Z0-9]{16}|xox[baprs]-[A-Za-z0-9-]{20,}|rcp_[0-9a-f]{48})\b',
 'jwt':r'\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{15,}\b',
 'uri_avec_identifiants':r'\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|rediss?)://[^/\s:@]+:[^/\s@]+@',
 'secret_litteral':r"""(?i)\b(?:password|mot[_-]?de[_-]?passe|api[_-]?key|client[_-]?secret|access[_-]?token|[A-Z0-9_]+_API_KEY)\b\s*[:=]\s*["'][^"'\n]{8,}["']""",
}
# Texte d'interface, pas un secret : phrase qui commence par une majuscule suivie de minuscules, contient un espace
# et finit par une ponctuation (ex. « Indiquez le mot de passe. »). Même chose pour une consigne de longueur
# (« 12 caractères au moins. », TaxiGo, 25 déc. 2026). Un mot de passe réel reste signalé.
PHRASE = re.compile(r'''["']\s*(?:[A-ZÀ-Ý][a-zà-ÿ]+|\d{1,3}\scaractères)\s[^"'\n]*[.!?…:]\s*["']$''')


def est_phrase(kind, texte):
    return kind == 'secret_litteral' and bool(PHRASE.search(texte))


def echecs_tap(text, limite=10):
    """Titres des tests en échec (« not ok N - titre »), sans contenu de message, bornés."""
    # Node 20+ : un fichier n'apparaît en « not ok » que s'il échoue hors de ses tests (erreur au chargement,
    # exception asynchrone, sortie anormale). Ce n'est pas un doublon : c'est un échec compté, à nommer
    # (constat du 22 déc. 2026 : « troisième échec » sans nom dans le rapport).
    vus, bloques = [], fichiers_bloques(text)
    # Titres longs acceptés (plus de 20 tests du salon dépassaient 120 caractères et échouaient sans nom),
    # coupés à 200 caractères pour borner le rapport.
    for t in re.findall(r'^\s*not ok \d+ - (.{1,400})$', text, re.M):
        t = t.strip()
        if len(t) > 200:
            t = t[:199].rstrip() + '…'
        t = _titre_fichier(t, bloques)
        if t and t not in vus:
            vus.append(t)
    return vus[:limite]


def fichiers_bloques(text):
    """Fichiers de tests arrêtés par le délai par fichier : un test sans fin ou un serveur jamais fermé."""
    return {m[1].strip() for m in re.finditer(
        r'^\s*not ok \d+ - ([^\n]{1,400})\n\s*---\n(?:(?!\s*\.\.\.\s*$)[^\n]*\n){0,12}?\s*failureType: .testTimeoutFailure.',
        text, re.M)}


def _titre_fichier(t, bloques=()):
    if not re.search(r'\.(?:c|m)?js$', t):
        return t
    nom = 'fichier ' + t.rsplit('/', 1)[-1]
    if t in bloques:
        return nom + ' : ne se termine pas (test sans fin, ou serveur, minuterie ou navigateur jamais fermé)'
    return nom + ' : erreur hors des tests (chargement ou erreur asynchrone)'


def _titre_tap(t, bloques=()):
    t = t.strip()
    if len(t) > 200:
        t = t[:199].rstrip() + '…'
    return _titre_fichier(t, bloques)


def _message_yaml(bloc):
    """Message d'échec du bloc YAML TAP de node:test : error, expected, actual ; texte imprimable, 300 au plus."""
    parts = []
    for cle in ('error', 'expected', 'actual'):
        for j, ligne in enumerate(bloc):
            m = re.match(r'^(\s*)' + cle + r':\s*(.*)$', ligne)
            if not m:
                continue
            v = m[2].strip()
            if v in ('|', '|-', '>', '>-'):
                base, suite = len(m[1]), []
                for l2 in bloc[j + 1:]:
                    if l2.strip() and len(l2) - len(l2.lstrip()) <= base:
                        break
                    suite.append(l2.strip())
                v = ' '.join(x for x in suite if x)
            v = v.strip().strip("'\"")
            if v:
                parts.append(v if cle == 'error' else cle + ' : ' + v)
            break
    t = ' '.join(''.join(c if c.isprintable() else ' ' for c in ' | '.join(parts)).split())
    return (t[:299].rstrip() + '…') if len(t) > 300 else t


def messages_tap(text, limite=8):
    """Message exact de chaque test en échec (23 déc. 2026 : le constructeur ne recevait que les titres et corrigeait
    à l'aveugle pendant trois tours)."""
    lignes, out, vus, i, bloques = text.splitlines(), [], set(), 0, fichiers_bloques(text)
    while i < len(lignes) and len(out) < limite:
        m = re.match(r'^\s*not ok \d+ - (.{1,400})$', lignes[i])
        i += 1
        if not m:
            continue
        bloc = []
        if i < len(lignes) and lignes[i].strip() == '---':
            i += 1
            while i < len(lignes) and lignes[i].strip() != '...':
                bloc.append(lignes[i]); i += 1
        titre, msg = _titre_tap(m[1], bloques), _message_yaml(bloc)
        if titre and msg and titre not in vus:
            vus.add(titre); out.append({'titre': titre, 'message': msg})
    return out


def scan():
    hits=collections.Counter()
    file_count=0
    for root, dirs, files in os.walk(P,followlinks=False):
        dirs[:]=[d for d in dirs if d not in ('.git','node_modules')]
        for name in files:
            path=Path(root)/name
            if path.is_symlink() or not path.is_file():
                continue
            raw=path.read_bytes()
            if b'\0' in raw:
                continue
            try:
                text=raw.decode('utf-8')
            except UnicodeError:
                continue
            file_count+=1
            for kind, pattern in RULES.items():
                n=sum(1 for m in re.finditer(pattern,text) if not est_phrase(kind,m.group(0)))
                if n:
                    rel=path.relative_to(P)
                    scope='tests' if {'test','tests','__tests__'}.intersection(rel.parts[:-1]) else 'autres'
                    hits[(kind,scope)]+=n
    summary='; '.join(f'{kind}/{scope}={n}' for (kind,scope),n in sorted(hits.items()))
    need(not any(scope != 'tests' for _,scope in hits),
         f'{file_count} fichiers texte; alertes sans valeurs: {summary}')
    if hits:
        return ('warning', f'{file_count} fichiers texte; alertes sans valeurs: {summary}')
    return f'{file_count} fichiers texte; zero alerte'

# Un fichier de tests qui ne se termine pas est arrêté et nommé, au lieu de bloquer toute la suite jusqu'au délai
# global (TaxiGo, 26 déc. 2026 : trois constructions perdues sur « delai depasse », sans un seul test nommé, alors
# que le blocage cachait de vrais échecs). Le délai global reste le filet : ce qui est déjà sorti est rapporté.
TEST_SUITE_SECONDS = 240
TEST_FILE_SECONDS = 200  # les tests navigateur de TaxiGo prennent 90 s seuls


def lancer_node(files, env):
    """Suite node:test ; rend (code, sortie TAP, compteurs). Code 124 : délai global dépassé, sortie partielle."""
    try:
        p = run(['node', '--test', '--test-reporter=tap', '--test-timeout=%d' % (TEST_FILE_SECONDS * 1000), *files],
                cwd=P, timeout=TEST_SUITE_SECONDS, env=env)
        code, text = p.returncode, p.stdout.decode('utf-8', 'replace')
    except subprocess.TimeoutExpired as exc:
        code, text = 124, (exc.output or b'').decode('utf-8', 'replace')
    nums = {key: int(n) for key, n in re.findall(r'^# (tests|pass|fail|skipped|cancelled) (\d+)$', text, re.M)}
    if code == 124:
        ok, ko = (len(re.findall(m, text, re.M)) for m in (r'^ok \d+ - ', r'^not ok \d+ - '))
        nums = {'tests': ok + ko, 'pass': ok, 'fail': ko}
    return code, text, nums


def raison_echec(code, text, nums):
    echecs, messages = echecs_tap(text), messages_tap(text)
    if code == 124:
        titre = 'suite de tests : délai de %d s dépassé, résultats partiels' % TEST_SUITE_SECONDS
        echecs.insert(0, titre)
        messages.insert(0, {'titre': titre, 'message': 'un fichier après ceux déjà comptés ne se termine pas'})
    return (f'code={code}; compteurs={nums}; echecs={json.dumps(echecs, ensure_ascii=False)}; '
            f'messages={json.dumps(messages, ensure_ascii=False)}')


def node_tests():
    # Full stack : tests du back-end dans serveur/. Mode Code : le projet n'a pas toujours de
    # dossier serveur/, les tests sont alors lancés à la racine du dépôt (avant : FileNotFoundError).
    # Les tests peuvent aussi être rangés hors de serveur/ (ex. tests/serveur/) : le banc les cherche dans tout
    # le projet (avant : 0 test trouvé, construction en échec sans que les tests aient tourné).
    folder=P/'serveur' if (P/'serveur').is_dir() and not (P/'serveur').is_symlink() else P
    files=test_files()
    env=dict(os.environ)
    modules=[str(d/'node_modules') for d in (P/'serveur', P) if (d/'node_modules').is_dir()]
    if modules:
        env['NODE_PATH']=':'.join(modules+([env['NODE_PATH']] if env.get('NODE_PATH') else []))
    if files:
        code,text,nums=lancer_node(files,env)
    else:
        p=run(['node','--test','--test-reporter=tap'],cwd=folder,timeout=40,env=env)
        code,text=p.returncode,p.stdout.decode('utf-8','replace')
        nums={key:int(n) for key,n in re.findall(r'^# (tests|pass|fail|skipped|cancelled) (\d+)$',text,re.M)}
    need(code==124 or nums.get('tests',0)>0,f'aucun test trouvé (dossiers test, tests ou __tests__, ou fichiers *.test.*); compteurs={nums}')
    need(code==0 and nums.get('pass',0)>0 and nums.get('fail')==0 and nums.get('cancelled')==0,
         raison_echec(code,text,nums))
    return ('warning', str(nums)) if nums.get('skipped') else str(nums)

TEST_EXT = ('.js', '.cjs', '.mjs')
# outils-front : outils posés par Mon Dev pendant la construction, pas des tests du projet (19 faux échecs, 26 déc. 2026).
TEST_SKIP = {'node_modules', '.git', 'sorties', 'bac-a-sable', 'lib', '.claude', 'outils-front'}


def test_files(limit=200):
    """Fichiers de test du projet : dossiers test, tests ou __tests__, ou noms *.test.*, *-test.*, *_test.*."""
    found = []
    for path in sorted(P.rglob('*')):
        rel = path.relative_to(P)
        if TEST_SKIP.intersection(rel.parts[:-1]) or path.is_symlink() or not path.is_file() or path.suffix not in TEST_EXT:
            continue
        stem = path.name[:-len(path.suffix)]
        if ({'test', 'tests', '__tests__'}.intersection(rel.parts[:-1])
                or stem.endswith(('.test', '-test', '_test')) or stem.startswith('test-')):
            found.append(str(rel))
            if len(found) >= limit:
                break
    return found


def front_tests():
    # Projet Front-end : le banc lance lui-même les tests écrits par le constructeur (avant : aucun
    # test lancé, « tests refusés dans cette session »). Sans fichier de test : avertissement à 0 test.
    files = test_files()
    if not files:
        return ('warning', "{'tests': 0, 'pass': 0}")
    code, text, nums = lancer_node(files, dict(os.environ))
    need(code == 0 and nums.get('pass', 0) > 0 and nums.get('fail') == 0 and nums.get('cancelled') == 0,
         raison_echec(code, text, nums))
    # Un test ignoré cache des vérifications jamais faites : avertissement, pas un succès.
    return ('warning', str(nums)) if nums.get('skipped') else str(nums)

FROZEN_WORDS = frozenset("""
reçoit refuse renvoie répond retourne accepte exige avant après quand sur de du des dans le la
les un une au aux sans avec et ou si est reste absent absente vide valide invalides incorrect
incorrecte présent présente json http octets tâche tâches corps code identifiant identifiants
entier tableau tableaux compteur compteurs ouverts ouvertes fermées terminées démarre
dossier serveur route routes réassigner réassigne clôture champ champs lecture lancement
requête réponse réponses maximum dépasse limite délai dépassement succès échec masque test
tests idempotent valeur vérifie vérifient version minimale langue titre lien index html source
sources script scripts connexion correcte décompte public publique santé sante authentification
initial initiale données fermeture rejeté rédaction chaque complet complète mutation création
liste ordre aucun aucune description temporaire analyse contient non syntaxe arrêté arrêt
configurable en tête authorization protégées schéma autre bearer jeton longueur différente
mal préfixé accès accordé bon taches jeton statut ok contrôle passe recherche compare crypto
timingsafeequal porte www authenticate prévu projet textuelle get post patch delete crée
conformes id trie applique trim caractères rejette manquants supplémentaires invalide objet
puis renvoyé reçu compte en place enfant parent imbrication volontaire annulation bornée
api v1 bord
""".split())
FROZEN_HTTP = (200, 201, 400, 401, 404, 405, 408, 413)
FROZEN_COUNT_KEYS = ('tests','pass','fail','cancelled','skipped','todo')


LABEL_ID = r'[A-Z][A-Z0-9_]{0,15}-[0-9]{1,4}'


def frozen_label(event):
    label = event.get('title')
    if not isinstance(label, str) or len(label) > 160 or not label:
        return {'nom': f'Test ligne {event["line"]}', 'ligne': event['line'], 'exigence': None}
    # Identifiants en tête du titre (REV-29, FR-001, EXIGENCE-08...) : ils viennent du plan, que le constructeur
    # connaît. Masqués, il corrigeait à l'aveugle. Le reste du titre reste filtré.
    prefix = re.match(r'^' + LABEL_ID + r'(?:[ ,]+' + LABEL_ID + r'){0,7}(?=\s|:|$)', label)
    suffix = label[prefix.end():] if prefix else label
    # Les libellés ne sont jamais une source de valeurs, d'arguments ou de chemins locaux.
    def safe_word(m):
        word = m[0]
        if (word.casefold() in FROZEN_WORDS or word in tuple(map(str, FROZEN_HTTP)) or
                word == 'TACHES_JETON'):
            return word
        return '<valeur masquée>'
    allowed_paths = ('/sante', '/api/v1/taches', '/api/v1/tableau-de-bord')
    suffix = re.sub(r'/[^\s,;:!?()]+', lambda m:m[0] if m[0] in allowed_paths
                   else '<valeur masquée>', suffix)
    parts = re.split(r'(<valeur masquée>)', suffix)
    for i in range(0, len(parts), 2):
        parts[i] = re.sub(r'''(["'\x60])(?:(?!\1).)*\1''', '<valeur masquée>', parts[i])
        chunks = re.split(r'(<valeur masquée>)', parts[i])
        for j in range(0, len(chunks), 2):
            chunks[j] = re.sub(r'[\w]+', safe_word, chunks[j])
            chunks[j] = re.sub(r'[^-\w\s:(),.!?/_<>]', ' ', chunks[j])
        parts[i] = ''.join(chunks)
    safe = re.sub(r'(?:<valeur masquée>[ ,]+)+<valeur masquée>', '<valeur masquée>', ''.join(parts))
    safe = ((prefix[0] if prefix else '') + safe).strip()
    return {'nom': safe[:180], 'ligne': event['line'],
            'exigence': re.match(LABEL_ID, prefix[0])[0] if prefix else None}


def frozen_events(output, timed_out=False):
    output = output or b''
    running, failures = {}, []
    terminal = dict.fromkeys(FROZEN_COUNT_KEYS, 0)
    summary = None
    saw_test = False
    truncated = len(output) > 524288 or bool(output and not output.endswith(b'\n'))
    for line in output[:524288].splitlines():
        try:
            e = json.loads(line)
        except (ValueError, UnicodeError):
            continue
        if not isinstance(e, dict):
            continue
        event = e.get('event')
        if event == 'truncated':
            truncated = True
            continue
        if event == 'summary':
            c = e.get('counts')
            if isinstance(c, dict) and all(type(c.get(k)) is int and 0 <= c[k] <= 100000 for k in FROZEN_COUNT_KEYS):
                summary = {k:c[k] for k in FROZEN_COUNT_KEYS}
            continue
        if (event not in ('test:dequeue','test:pass','test:fail') or
                type(e.get('line')) is not int or not 1 <= e['line'] <= 300000 or
                type(e.get('column')) is not int or type(e.get('nesting')) is not int or
                not isinstance(e.get('title'), str)):
            continue
        saw_test = True
        key = (e['line'], e['column'], e['nesting'], e['title'])
        if event == 'test:dequeue':
            running[key] = frozen_label(e)
            continue
        running.pop(key, None)
        terminal['tests'] += 1
        status = ('skipped' if e.get('skipped') is True else 'todo' if e.get('todo') is True else
                  'cancelled' if e.get('cancelled') is True else
                  'pass' if event == 'test:pass' else 'fail')
        terminal[status] += 1
        # Un test ignoré n'est pas une réussite : le banc le refuse déjà. Il doit donc être nommé, sinon le
        # constructeur cherche à l'aveugle (TaxiGo, 26 déc. 2026 : deux constructions perdues).
        if status in ('fail','cancelled','skipped','todo') and len(failures) < 20:
            item = frozen_label(e)
            item['nature'] = ('delai_demarrage' if e.get('startup') is True else
                'annulation' if status == 'cancelled' else 'ignore' if status in ('skipped','todo') else 'assertion' if e.get('assertion') is True else
                'juge' if e.get('juge') is True else 'execution')
            for name in ('attendu','obtenu'):
                value = e.get(name)
                item[name] = (value if type(value) is bool or
                              type(value) is int and value in FROZEN_HTTP else None)
            if item['nature'] == 'delai_demarrage':
                item.update(attendu='GET /sante joignable', obtenu='serveur injoignable après 10 s')
            failures.append(item)
    complete = summary is not None and saw_test and not timed_out and not truncated
    counters = summary if complete else terminal
    motif = ('delai' if timed_out else 'sortie_tronquee' if truncated else
             'demarrage_sans_evenement' if not saw_test else 'resultats' if complete else 'sortie_incomplete')
    details={'motif':motif,'compteurs_partiels':not complete,'compteurs':counters,
             'echecs':[x['nom'] for x in failures],'diagnostics':failures,
             'en_cours':list(running.values())[:3] if timed_out and not truncated else []}
    if timed_out and truncated:
        details['identite_incertaine'] = True
    return details


FROZEN_JUDGE = '/tmp/frozen/conformite.test.js'
FROZEN_REPORTER = '/proof/frozen-reporter.cjs'
FROZEN_WORK = Path('/tmp/juge-projet')
DEFAULT_ENTRY = 'src/index.js'


def frozen_tests():
    # Le juge ne connaît pas le code : le banc lui donne le point de démarrage réel du projet.
    try:
        entry = server_entry()
    except ProofError:
        entry = DEFAULT_ENTRY
    # Copie inscriptible : le serveur testé doit pouvoir créer sa base SQLite ; le projet reste intact.
    work = writable_copy(FROZEN_WORK)
    env = dict(os.environ, PROJET=str(work), SERVEUR_ENTREE=entry)
    try:
        p = run(['node', '--test', '--test-reporter=' + FROZEN_REPORTER, FROZEN_JUDGE],
                cwd=work/'serveur', timeout=140, env=env)
    except subprocess.TimeoutExpired as error:
        return 'fail', json.dumps(frozen_events(error.output, True), ensure_ascii=False)
    value = frozen_events(p.stdout)
    counts = value['compteurs']
    ok = (p.returncode == 0 and not value['compteurs_partiels'] and counts['tests'] > 0 and
          counts['tests'] == counts['pass'] and not any(counts[k] for k in
              ('fail', 'cancelled', 'skipped', 'todo')))
    return 'pass' if ok else 'fail', json.dumps(value, ensure_ascii=False)


ENDPOINT=re.compile(r'^#{3,4}[ \t]+(?:\d+[.)][ \t]*)?\x60('+METHODS+r')[ \t]+(/[^\x60\s?]*)[^\x60]*\x60',re.M)
SERVER_SUFFIXES=('.js','.cjs','.mjs')
TEST_DIRS=('test','tests','__tests__')

def server_sources():
    root=P/'serveur'
    need(root.is_dir(),'dossier serveur/ absent')
    texts=[]
    for path in sorted(root.rglob('*')):
        parts=path.relative_to(root).parts
        if 'node_modules' in parts or any(part in TEST_DIRS for part in parts[:-1]):
            continue
        if (path.suffix in SERVER_SUFFIXES and path.is_file() and not path.is_symlink()
                and not re.search(r'\.(?:test|spec)\.[cm]?js$',path.name)):
            texts.append(path.read_text(encoding='utf-8',errors='replace'))
    need(texts,'aucun fichier JavaScript serveur hors tests dans serveur/')
    return '\n'.join(texts)

def declared_endpoints():
    path=P/'CONTRAT.md'
    need(path.is_file(),'CONTRAT.md absent')
    doc=path.read_text(encoding='utf-8',errors='replace')
    parts=re.split(r'^## Endpoints[ \t]*$',doc,maxsplit=1,flags=re.M)
    need(len(parts)==2,'section ## Endpoints absente de CONTRAT.md')
    block=re.split(r'^## ',parts[1],maxsplit=1,flags=re.M)[0]
    return {(method,url.rstrip('/') or '/') for method,url in ENDPOINT.findall(block)}

def route_present(method,url,src):
    static=re.split(r'/[:{]',url,maxsplit=1)[0].rstrip('/') or '/'
    if not re.search('[\'"\x60]'+method+'[\'"\x60]|\\.'+method.lower()+r'\s*\(',src):
        return False
    if static in src:
        return True
    cuts=[i for i,c in enumerate(static) if c=='/' and i>0]
    return any(static[:i] in src and static[i:] in src for i in cuts)

def contract_routes():
    declared=declared_endpoints()
    need(declared,'aucun endpoint au format ### \x60METHODE /chemin\x60 dans ## Endpoints de CONTRAT.md')
    src=server_sources()
    missing=sorted(f'{m} {u}' for m,u in declared if not route_present(m,u,src))
    need(not missing,f'declarees={len(declared)}; absentes={len(missing)} : '+', '.join(missing[:5]))
    return f'declarees={len(declared)}; presentes={len(declared)}'

def local_scripts(page):
    # Fichiers .js locaux charges par index.html (<script src="app.js">), sans sortir du projet.
    racine=P.resolve()
    out=[]
    for tag,attr,raw in page.refs:
        if tag!='script' or attr!='src':
            continue
        url=urllib.parse.urlsplit(raw)
        if url.scheme or url.netloc or raw.startswith('/'):
            continue
        f=(P/urllib.parse.unquote(url.path)).resolve()
        if f.suffix in ('.js','.mjs') and f.is_file() and (f==racine or racine in f.parents) and f.stat().st_size<2_000_000:
            out.append(f.read_text(encoding='utf-8',errors='replace'))
    return out

def relative_api():
    page=html()
    scripts='\0'.join(page.js+local_scripts(page))
    p=run(['node','--expose-internals','/proof/api-proof.cjs'],data=scripts.encode())
    need(p.returncode==0,p.stdout.decode().strip() or 'audit AST impossible')
    return p.stdout.decode().strip()

def smoke_reception():
    clock=time.monotonic
    base=Path('/tmp/pg-proof')
    base.mkdir()
    data=base/'data'
    sock=base/'socket'
    sock.mkdir(mode=0o700)
    pg_env=dict(os.environ,LC_ALL='C',LANG='C')
    def pg(tool,*args):
        return run([str(DBIN/tool),*args], cwd=base,timeout=15,env=pg_env)
    def sql(database, query, user='proof_admin'):
        r=pg('psql','-X','-qAt','-v','ON_ERROR_STOP=1','-h',str(sock),
             '-U',user,'-d',database,'-c',query)
        need(r.returncode==0,'SQL de preuve en echec')
        return r.stdout.decode().strip()
    counts="SELECT (SELECT count(*) FROM documents), (SELECT count(*) FROM cles_uniques), (SELECT count(*) FROM compteurs)"
    server=None
    postgres=False
    try:
        t=clock()
        r=pg('initdb','-D',str(data),'-U','proof_admin','--auth=trust','--no-locale','-E','UTF8')
        need(r.returncode==0,'initdb de la preuve en echec')
        r=pg('pg_ctl','-D',str(data),'-l',str(base/'pg.log'),'-o',
             "-c listen_addresses='' -c unix_socket_directories="+str(sock),'-w','start')
        need(r.returncode==0,'PostgreSQL prive ne demarre pas')
        postgres=True
        sql('postgres','CREATE ROLE proof_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE')
        sql('postgres','CREATE DATABASE z12_test OWNER proof_app')
        need(sql('z12_test','SELECT current_database()','proof_app')=='z12_test','mauvaise base')
        pg_time=clock()-t
        pwd=secrets.token_hex(24)
        email='proof17@example.test'
        env=dict(os.environ,PORT='8091',HOTE='127.0.0.1',RECEPTION_MODE='demo',
            DATABASE_URL='postgresql:///z12_test?user=proof_app&host='+urllib.parse.quote(str(sock),safe=''),
            PROPRIETAIRE_COURRIEL=email,PROPRIETAIRE_MOT_DE_PASSE=pwd,
            SECRET_Z12_VOICE=secrets.token_hex(24),SECRET_SIGNUDOC=secrets.token_hex(24),
            SECRET_CAL_DIY=secrets.token_hex(24))
        t=clock()
        server=subprocess.Popen(['node','src/index.js'],cwd=P/'serveur',env=env,
                            stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        def http(path, payload=None):
            req=urllib.request.Request('http://127.0.0.1:8091'+path,
                data=json.dumps(payload).encode() if payload is not None else None,
                headers={'Content-Type':'application/json'} if payload is not None else {})
            try:
                with urllib.request.urlopen(req,timeout=1) as res:
                    return res.status,res.read()
            except urllib.error.HTTPError as e:
                return e.code,e.read()
        limit=clock()+12
        while True:
            try:
                health,body=http('/api/v1/sante')
                break
            except (OSError,urllib.error.URLError):
                need(server.poll() is None and clock()<limit,'serveur non joignable au demarrage')
                time.sleep(.08)
        app_time=clock()-t
        need(health==200 and isinstance(json.loads(body),dict),f'sante HTTP {health}')
        root,_=http('/')
        auth,_=http('/api/v1/moi')
        need(root==200 and auth==401,f'page HTTP {root}; moi HTTP {auth}')
        login,_=http('/api/v1/auth/connexion',{'courriel':email,'motDePasse':pwd})
        need(login==200,f'connexion de preuve HTTP {login}')
        prior=sql('z12_test',counts,'proof_app')
        need(prior=='2|2|0','comptes inattendus apres connexion')
        t=clock()
        server.terminate()
        try:
            code=server.wait(timeout=5)
        except subprocess.TimeoutExpired:
            raise ProofError('SIGTERM depasse 5 s')
        need(code in (0,-15),'sortie serveur inattendue')
        with socket.socket() as sock_test:
            sock_test.settimeout(.3)
            need(sock_test.connect_ex(('127.0.0.1',8091))!=0,'port toujours en ecoute')
        stop_time=clock()-t
        t=clock()
        sql('z12_test',"""BEGIN;
DELETE FROM documents WHERE collection='jetons' AND donnees->>'utilisateurId' IN
 (SELECT id FROM documents WHERE collection='utilisateurs' AND donnees->>'courriel'='proof17@example.test');
DELETE FROM documents WHERE collection='utilisateurs' AND donnees->>'courriel'='proof17@example.test';
COMMIT;""",'proof_app')
        after=sql('z12_test',counts,'proof_app')
        need(after=='0|0|0','nettoyage SQL incomplet')
        cleanup_time=clock()-t
        r=pg('pg_ctl','-D',str(data),'-m','fast','-w','stop')
        need(r.returncode==0,'PostgreSQL prive ne s arrete pas')
        postgres=False
        return (f'page={root}; sante={health}; sans session={auth}; connexion={login}; '
                f'comptes docs/cles/compteurs {prior.replace("|","/")} -> {after.replace("|","/")}; '
                f'port libere; postgres={pg_time:.3f}s; app={app_time:.3f}s; '
                f'arret app={stop_time:.3f}s; nettoyage SQL={cleanup_time:.3f}s')
    finally:
        if server and server.poll() is None:
            server.kill()
            server.wait()
        if postgres:
            pg('pg_ctl','-D',str(data),'-m','immediate','-w','stop')

RECEPTION_ENTRY='src/index.js'
ENTRY_CANDIDATES=('index.js','server.js','serveur.js','src/index.js','src/server.js','app.js')

def reception_layout():
    entry=P/'serveur'/RECEPTION_ENTRY
    app=P/'serveur/src/app.js'
    if not (entry.is_file() and app.is_file()):
        return False
    text=entry.read_text(encoding='utf-8',errors='replace')+app.read_text(encoding='utf-8',errors='replace')
    return 'DATABASE_URL' in text

def server_entry():
    root=P/'serveur'
    package=root/'package.json'
    if package.is_file():
        try:
            start=json.loads(package.read_text(encoding='utf-8')).get('scripts',{}).get('start','')
        except (ValueError,AttributeError):
            start=''
        found=re.fullmatch(r'\s*node\s+([\w./-]+\.[cm]?js)\s*',start if isinstance(start,str) else '')
        if found and '..' not in found.group(1) and (root/found.group(1)).is_file():
            return found.group(1)
    for name in ENTRY_CANDIDATES:
        if (root/name).is_file():
            return name
    raise ProofError('point d entree serveur introuvable (scripts.start ou index.js)')

def health_path():
    try:
        declared=declared_endpoints()
    except ProofError:
        declared=set()
    for method,url in sorted(declared):
        if method=='GET' and ':' not in url and '{' not in url and re.search(r'sante|health',url):
            return url,True
    return '/',False

def writable_copy(base=Path('/tmp/smoke-run')):
    # Le projet est monte en lecture seule : on lance le serveur sur une copie dans /tmp,
    # pour qu'il puisse creer ses fichiers de donnees (ex. serveur/donnees/app.db).
    if base.exists():
        shutil.rmtree(base)
    shutil.copytree(P,base,symlinks=True,ignore=shutil.ignore_patterns('.git'))
    for root,dirs,files in os.walk(base):
        for name in dirs+files:
            target=os.path.join(root,name)
            if not os.path.islink(target):
                os.chmod(target,os.stat(target).st_mode|0o200)
    os.chmod(base,0o700)
    return base

def app_env(work, port):
    # La base SQLite du projet est creee dans la copie temporaire, jamais dans le projet.
    data=work/'donnees-banc'
    data.mkdir(mode=0o700,exist_ok=True)
    return {'PATH':os.environ.get('PATH','/usr/bin:/bin'),'HOME':'/tmp','LANG':'C.UTF-8','PORT':str(port),
            'HOTE':'127.0.0.1','HOST':'127.0.0.1','NODE_ENV':'test',
            'DATABASE_PATH':str(data/'app.db'),'DATA_DIR':str(data)}

def smoke_generic():
    clock=time.monotonic
    entry=server_entry()
    path,strict=health_path()
    work=writable_copy()
    env=app_env(work,8091)
    t=clock()
    server=subprocess.Popen(['node',entry],cwd=work/'serveur',env=env,
                            stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        limit=clock()+12
        while True:
            try:
                with urllib.request.urlopen('http://127.0.0.1:8091'+path,timeout=1) as res:
                    status=res.status
                break
            except urllib.error.HTTPError as e:
                status=e.code
                break
            except (OSError,urllib.error.URLError):
                need(server.poll() is None and clock()<limit,'serveur non joignable au demarrage ('+entry+')')
                time.sleep(.08)
        app_time=clock()-t
        need(status==200 if strict else status<500,f'{path} HTTP {status}')
        t=clock()
        server.terminate()
        try:
            code=server.wait(timeout=5)
        except subprocess.TimeoutExpired:
            raise ProofError('SIGTERM depasse 5 s')
        need(code in (0,-15,143),'sortie serveur inattendue')
        with socket.socket() as probe:
            probe.settimeout(.3)
            need(probe.connect_ex(('127.0.0.1',8091))!=0,'port toujours en ecoute')
        return f'entree={entry}; {path} HTTP {status}; app={app_time:.3f}s; arret={clock()-t:.3f}s; port libere'
    finally:
        if server.poll() is None:
            server.kill()
            server.wait()

def smoke():
    return smoke_reception() if reception_layout() else smoke_generic()

BROWSER_DIR=Path(os.environ.get('MONDEV_BROWSER_DIR','/opt/mondev-browser'))
UI_PROOF=Path(__file__).resolve().parent/'ui-proof.cjs'
UI_PORT=8092
BROWSER_MISSING='navigateur du banc absent (installer /opt/mondev-browser)'

def _quote(name):
    return '"'+str(name).replace('"','""')+'"'

def sqlite_tables(db):
    # Base du projet apres demarrage : SQLite, des tables, une date d'enregistrement automatique
    # (created_at avec valeur par defaut) dans chaque table, et des donnees de demonstration.
    need(db.is_file(),'base SQLite absente apres le demarrage : le serveur doit utiliser DATABASE_PATH')
    with open(db,'rb') as f:
        need(f.read(16)==b'SQLite format 3\x00','DATABASE_PATH ne contient pas une base SQLite')
    con=sqlite3.connect('file:%s?mode=ro' % db,uri=True,timeout=5)
    try:
        tables=[r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")]
        need(tables,'base SQLite sans aucune table')
        sans_date=[]
        for t in tables:
            cols={c[1]:c[4] for c in con.execute('PRAGMA table_info(%s)' % _quote(t))}
            if 'created_at' not in cols or not cols['created_at']:
                sans_date.append(t)
        need(not sans_date,'date d enregistrement automatique absente (colonne created_at avec DEFAULT CURRENT_TIMESTAMP) : '+', '.join(sans_date[:5]))
        lignes={t:con.execute('SELECT count(*) FROM %s' % _quote(t)).fetchone()[0] for t in tables}
        need(max(lignes.values())>0,'base SQLite vide au demarrage : aucune donnee de demonstration')
        return lignes
    finally:
        con.close()

def sqlite_row_dated(db, marque):
    # La ligne creee par l'interface est dans la base, avec sa date d'enregistrement remplie.
    con=sqlite3.connect('file:%s?mode=ro' % db,uri=True,timeout=5)
    try:
        for (t,) in con.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"):
            cols=[c[1] for c in con.execute('PRAGMA table_info(%s)' % _quote(t))]
            texte=[c for c in cols if c!='created_at']
            if not texte or 'created_at' not in cols:
                continue
            cond=' OR '.join('CAST(%s AS TEXT) LIKE ?' % _quote(c) for c in texte)
            row=con.execute('SELECT created_at FROM %s WHERE %s LIMIT 1' % (_quote(t),cond),['%'+marque+'%']*len(texte)).fetchone()
            if row is not None:
                need(row[0] not in (None,''),'ligne creee par l interface sans date d enregistrement (table '+t+')')
                return t
    finally:
        con.close()
    raise ProofError('la donnee creee par l interface n est pas dans la base SQLite')

def interface():
    # Interface vivante : vrai navigateur sur le front servi par le back-end du projet.
    if not (BROWSER_DIR/'node_modules'/'playwright-core'/'package.json').is_file():
        return 'error', BROWSER_MISSING
    entry=server_entry()
    work=writable_copy(Path('/tmp/ui-run'))
    env=app_env(work,UI_PORT)
    base='http://127.0.0.1:%d/' % UI_PORT
    server=subprocess.Popen(['node',entry],cwd=work/'serveur',env=env,
                            stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        limit=time.monotonic()+12
        while True:
            try:
                with urllib.request.urlopen(base,timeout=1) as res:
                    status=res.status
                break
            except urllib.error.HTTPError as e:
                status=e.code
                break
            except (OSError,urllib.error.URLError):
                need(server.poll() is None and time.monotonic()<limit,'serveur non joignable au demarrage ('+entry+')')
                time.sleep(.08)
        need(status==200,f'GET / HTTP {status} : le serveur doit servir index.html')
        db=Path(env['DATABASE_PATH'])
        lignes=sqlite_tables(db)
        ui_env={'PATH':os.environ.get('PATH','/usr/bin:/bin'),'HOME':'/tmp','LANG':'C.UTF-8',
                'NODE_PATH':str(BROWSER_DIR/'node_modules'),
                'PLAYWRIGHT_BROWSERS_PATH':os.environ.get('PLAYWRIGHT_BROWSERS_PATH',str(BROWSER_DIR/'browsers'))}
        p=run(['node',str(UI_PROOF),base],cwd=work,timeout=75,env=ui_env)
        lines=[l for l in p.stdout.decode('utf-8','replace').splitlines() if l.strip()]
        try:
            out=json.loads(lines[-1])
            status,reason=out['status'],str(out['reason'])[:300]
        except (IndexError,ValueError,KeyError,TypeError):
            return 'error','sortie de la preuve d interface illisible'
        if status=='pass':
            marque=str((out.get('details') or {}).get('marque') or '')
            need(len(marque)>=8,'marque de l ecriture absente de la preuve d interface')
            table=sqlite_row_dated(db,marque)
            return reason+'; base SQLite : %d table(s), demo=%d ligne(s), ajout date dans %s' % (len(lignes),sum(lignes.values()),table)
        if status=='error':
            return 'error',reason
        raise ProofError(reason)
    finally:
        if server.poll() is None:
            server.kill()
            server.wait()

checks={'nonempty':html_nonempty,'html':html_structure,'refs':html_refs,'filler':filler,
        'secrets':scan,'tests':node_tests,'tests_front':front_tests,'frozen':frozen_tests,'contract':contract_routes,'api':relative_api,'smoke':smoke,
        'interface':interface}
if __name__ == '__main__':
    names = sys.argv[1:]
    if not names or any(name not in checks for name in names):
        print('Un nom de preuve valide est requis.', file=sys.stderr)
        sys.exit(2)
    for test in names:
        measured(test,checks[test])
    sys.exit(bool(FAILURES))

