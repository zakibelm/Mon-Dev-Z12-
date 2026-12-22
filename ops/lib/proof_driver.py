#!/usr/bin/python3
import argparse
import collections
import datetime
import json
import os
from pathlib import Path
import shutil
import signal
import stat
import subprocess
import tempfile
import time

CHECKS = {
    'checkpoint': ('secrets',),
    'tests-figes': ('frozen',),
    'front': ('nonempty', 'html', 'refs', 'filler', 'secrets', 'tests_front'),
    'code': ('tests', 'secrets'),
    'fullstack': ('nonempty', 'html', 'refs', 'filler', 'secrets',
                  'tests', 'contract', 'api', 'smoke', 'interface'),
}
LIMIT = {'nonempty': 5, 'html': 10, 'refs': 10, 'filler': 5, 'secrets': 15,
         'tests': 260, 'tests_front': 260, 'contract': 10, 'api': 10, 'smoke': 45, 'frozen': 150,
         'interface': 100}
BANK = Path(__file__).resolve().parent
# Navigateur du banc (playwright-core + chromium-headless-shell), monte en lecture seule
# pour la preuve « interface » seulement.
BROWSER_DIR = Path(os.environ.get('MONDEV_BROWSER_DIR', '/opt/mondev-browser'))
BWRAP = ('/usr/bin/bwrap', '--unshare-all', '--uid', '65534', '--gid', '65534',
         '--die-with-parent', '--new-session', '--clearenv',
         '--setenv', 'PATH', '/usr/bin:/bin', '--setenv', 'HOME', '/tmp',
         '--setenv', 'LANG', 'C.UTF-8', '--setenv', 'TZ', 'America/Toronto',
         '--ro-bind', '/usr', '/usr', '--symlink', 'usr/bin', '/bin',
         '--symlink', 'usr/lib', '/lib', '--symlink', 'usr/lib64', '/lib64',
         '--proc', '/proc', '--dev', '/dev', '--tmpfs', '/tmp')

def run_check(project, name, frozen=None):
    cmd = (*BWRAP, '--ro-bind', str(BANK / 'etc'), '/etc',
           '--ro-bind', str(BANK), '/proof',
           '--ro-bind', str(project), '/proof/project', '--chdir', '/proof/project')
    if name in ('interface', 'tests_front', 'tests') and BROWSER_DIR.is_dir() and not BROWSER_DIR.is_symlink():
        cmd += ('--ro-bind', str(BROWSER_DIR), str(BROWSER_DIR),
                '--setenv', 'MONDEV_BROWSER_DIR', str(BROWSER_DIR),
                '--setenv', 'PLAYWRIGHT_BROWSERS_PATH', str(BROWSER_DIR / 'browsers'))
        if name in ('tests_front', 'tests'):
            # Tests navigateur du projet : require('playwright-core') se résout dans le navigateur du banc.
            cmd += ('--setenv', 'NODE_PATH', str(BROWSER_DIR / 'node_modules'))
    if name == 'frozen':
        cmd += ('--ro-bind', str(frozen), '/tmp/frozen/conformite.test.js',
                '/usr/bin/prlimit', '--as=2147483648', '--nproc=256',
                '--fsize=52428800', '--')
    cmd += ('/usr/bin/python3', '-B', '/proof/prove.py', name)
    # bwrap owns the PID namespace; killing its outer process ends the namespace.
    started = time.monotonic()
    with subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                          start_new_session=True) as p:
        try:
            stdout, _ = p.communicate(timeout=LIMIT[name])
        except subprocess.TimeoutExpired:
            os.killpg(p.pid, signal.SIGKILL)
            p.communicate(timeout=5)
            reason = ('{"motif":"delai_superviseur","compteurs_partiels":true,'
                      '"compteurs":{},"diagnostics":[],"en_cours":[]}'
                      if name == 'frozen' else 'delai depasse')
            return {'name': name, 'status': 'fail', 'reason': reason,
                    'seconds': round(time.monotonic() - started, 3)}
    try:
        item = json.loads(stdout)
        if (item['name'] != name or item['status'] not in ('pass','warning','fail','error')
                or p.returncode != (0 if item['status'] in ('pass','warning') else 1)):
            raise ValueError('bad proof envelope')
        return item
    except (KeyError, TypeError, ValueError):
        return {'name': name, 'status': 'error', 'reason': 'sortie de preuve indisponible',
                'seconds': round(time.monotonic() - started, 3)}

def report_root(path):
    path.mkdir(mode=0o700, exist_ok=True)
    info = path.lstat()
    if not stat.S_ISDIR(info.st_mode) or info.st_uid != os.geteuid() or info.st_mode & 0o077:
        raise PermissionError('unsafe report parent')
    stamp = datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ')
    return Path(tempfile.mkdtemp(prefix=stamp + '-', dir=path))

def main():
    arg = argparse.ArgumentParser()
    arg.add_argument('project', type=Path)
    arg.add_argument('reports', type=Path)
    arg.add_argument('mode', choices=CHECKS)
    arg.add_argument('--frozen', type=Path)
    args = arg.parse_args()
    if args.mode == 'tests-figes' and args.frozen is None:
        arg.error('le mode tests-figes exige --frozen')
    if args.frozen is not None:
        args.frozen = args.frozen.absolute()
        try:
            info = args.frozen.lstat()
        except OSError:
            arg.error('fichier de tests figes inaccessible')
        if not stat.S_ISREG(info.st_mode) or info.st_size > 300000:
            arg.error('fichier de tests figes invalide')
    checks = CHECKS[args.mode]
    if args.frozen is not None and args.mode != 'checkpoint' and 'frozen' not in checks:
        checks += ('frozen',)
    os.umask(0o077)
    out = report_root(args.reports)
    entries = []
    try:
        with tempfile.TemporaryDirectory(prefix='mondev-proof-run-', dir='/tmp') as tmp:
            copy = Path(tmp) / 'project'
            shutil.copytree(args.project, copy, symlinks=True,
                            ignore=shutil.ignore_patterns('.git', '__pycache__'))
            for name in checks:
                item = run_check(copy, name, args.frozen)
                entries.append(item)
                if item['status'] == 'error':
                    break
    except (OSError, subprocess.SubprocessError):
        entries.append({'name':'bank','status':'error','reason':'isolation ou copie indisponible'})
    status = ('unavailable' if any(x['status']=='error' for x in entries) else
              'failed' if any(x['status']=='fail' for x in entries) else 'passed')
    report = out / 'report.json'
    temp = out / '.report.json'
    temp.write_text(json.dumps({'mode':args.mode,'status':status,'checks':entries},
                               ensure_ascii=False,indent=2)+'\n')
    temp.replace(report)
    print(json.dumps({'status':status,'report':str(report),
                      'failed':[x['name'] for x in entries if x['status']=='fail']}))
if __name__ == '__main__':
    main()

