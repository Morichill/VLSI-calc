"""Measure full and compact desktop modes under the same Windows Job Object budget."""
import argparse
import hashlib
import json
import platform
import subprocess
import sys
import tempfile
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
FIXTURE = ROOT / 'examples/training/low-resource-pc.json'
VALIDATE = """const fs=require('node:fs');
const result=require('./src/lowResource').readLowResource(fs.readFileSync(0,'utf8'));
process.stdout.write(JSON.stringify(result));"""


def validate(raw):
    return json.loads(subprocess.check_output(['node', '-e', VALIDATE], input=raw, cwd=ROOT))


def run(args):
    if sys.platform != 'win32':
        raise SystemExit('The restricted-process runner requires Windows.')
    import psutil
    from startup import trial
    sys.path.insert(0, str(ROOT / 'tools'))
    from desktop import cache, prepare

    p = validate(args.settings.read_bytes())['conditions']
    p.pop('measurements', None)
    target, budget = p['target'], p['budget']
    hardware_eligible = (sys.getwindowsversion().build < 22000 and platform.release() == '10'
                         and psutil.cpu_count(logical=False) == target['cores']
                         and 3072 <= psutil.virtual_memory().total // 2**20 <= target['ramMiB'])
    if args.hardware and not hardware_eligible:
        raise SystemExit('The requested Windows 10, dual-core, 4 GiB hardware profile is unavailable.')

    html = (ROOT / 'ICECREM.html').read_bytes()
    digest = hashlib.sha256(html).hexdigest()
    build = json.loads((ROOT / 'desktop/package.json').read_bytes())['version']
    origin = (f'Windows build {sys.getwindowsversion().build} · {platform.machine()} · Studio {build}'
              f' · HTML {digest[:16]} · {target["cores"]} logical CPUs in Job')
    p['measurements'] = {'kind': 'hardware' if args.hardware else 'restricted-process', 'origin': origin, 'runs': []}
    complete = []
    if args.resume:
        existing = validate(args.output.read_bytes())['conditions']
        saved = existing['measurements']
        complete = saved['runs']
        saved['runs'] = []
        if existing != p:
            raise SystemExit('Saved measurements belong to a different build, host profile or budget.')
        p['measurements']['runs'] = complete
    done = {(r['id'], r['mode']) for r in complete}
    report = validate(json.dumps(p).encode()) if complete else None
    args.output.parent.mkdir(exist_ok=True, parents=True)
    cache.mkdir(exist_ok=True, parents=True)
    with tempfile.TemporaryDirectory(dir=ROOT / '.analysis', ignore_cleanup_errors=True) as temp:
        stage = Path(temp) / 'stage'
        prepare(stage, 'win32-x64')
        assert (stage / 'resources/app/ICECREM.html').read_bytes() == html
        for scenario in p['scenarios']:
            for mode in ('full', 'compact'):
                if (scenario['id'], mode) in done:
                    continue
                data = trial(stage / 'electron.exe', mode, scenario['id'],
                             budget['jobMiB'], cores=target['cores'], audit_idle=True, timeout=args.timeout)
                idle = data['idle']
                assert not idle['exited'], idle
                action_ms, action = max((s.get(k) or 0, k) for s in data['samples']
                                        for k in ('clickMs', 'inputMs', 'cancelMs'))
                p['measurements']['runs'].append({
                    'id': scenario['id'], 'mode': mode,
                    'fingerprint': hashlib.sha256(json.dumps([data['numeric'], data.get('view')]).encode()).hexdigest(),
                    'peakWorkingSetMiB': data['peakMiB'], 'peakCommitMiB': data['commitMiB'],
                    'peakWorkingSetProcess': data['peakWorkingSetProcess'],
                    'maxActionMs': action_ms, 'maxActionKind': action,
                    'maxLagMs': max(s['lagMs'] for s in data['samples']), 'idleMs': idle['elapsedMs'],
                    'idleProcesses': [{'type': r['type'], 'percentOfCore': r['percent'],
                                       'privateMiB': r['privateMiB']} for r in idle['processes']],
                })
                encoded = json.dumps(p, ensure_ascii=False).encode()
                report = validate(encoded)
                row = report['rows'][-1]
                temporary = args.output.with_suffix('.tmp')
                temporary.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
                temporary.replace(args.output)
                print(scenario['id'], mode, row['peakWorkingSetMiB'], row['peakCommitMiB'],
                      round(row['idlePercentOfCore'], 3), row['passed'], flush=True)
    assert all(comparison['match'] for comparison in report['comparisons']), report['comparisons']
    assert all(row['passed'] for row in report['rows']), report['rows']


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    parser.add_argument('--settings', type=Path, default=FIXTURE)
    parser.add_argument('--hardware', action='store_true')
    parser.add_argument('--resume', action='store_true')
    parser.add_argument('--timeout', type=int, default=220, help='Maximum time per measurement in seconds')
    run(parser.parse_args())
