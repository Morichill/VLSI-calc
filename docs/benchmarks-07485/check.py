"""Recalculate the published resource summaries offline with Python and Node.js."""
import csv
import json
from math import ceil, isclose
from pathlib import Path
from statistics import median
import subprocess
import sys


HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(ROOT / 'tests'))
from project_soak_report import summarize


def projects():
    for path in sorted(HERE.glob('*.jsonl')):
        events = [json.loads(line) for line in path.read_text('utf8').splitlines()]
        if path.name == 'interrupted-07485.jsonl':
            assert events[-1]['event'] == 'failed' and len(events[2:-1]) == 47
            print(path.name, 'excluded from continuous runs')
        else:
            print(path.name, summarize(events).splitlines()[0])
        cycles = events[2:-1]
        for i, cycle in enumerate(cycles):
            if any(e['event'] == 'lock-screen' for e in cycle['events']):
                width = min(i, len(cycles) - i)
                before = cycles[i-width:i]
                after = cycles[i:i+width]
                for label, rows in [('before', before), ('after', after)]:
                    value = median(r['cpuPercentOfCore'] for r in rows)
                    print(f'  {label} lock, {len(rows)} intervals, median {value:.3f}%')
                break


def idle(path, count):
    with path.open(encoding='utf8', newline='') as stream:
        samples = list(csv.DictReader(stream))
    assert len(samples) == count * 2
    for phase, rows in [('visible', samples[:count]), ('minimized', samples[count:])]:
        elapsed = used = 0.0
        rates = []
        for i, row in enumerate(rows, 1):
            assert row['phase'] == phase and int(row['index']) == i and int(row['processes']) == 4
            seconds = float(row['seconds'])
            elapsed += seconds
            assert 4 <= seconds <= 6 and abs(float(row['lateMs'])) <= 1000
            assert abs(1000 * (elapsed - 5 * i) - float(row['lateMs'])) <= .001
            cpu = float(row['userSeconds']) + float(row['systemSeconds'])
            roles = ('browser', 'renderer', 'gpu-process', 'utility')
            assert cpu >= 0 and isclose(cpu, sum(float(row[key + 'Seconds']) for key in roles))
            assert isclose(100 * cpu / seconds, float(row['percentOfOneCpu']))
            used += cpu
            rates.append(100 * cpu / seconds)
        p95 = sorted(rates)[ceil(.95 * count) - 1]
        print(f'{path.name} {phase} mean={100 * used / elapsed:.3f} median={median(rates):.3f} '
              f'p95={p95:.3f} max={max(rates):.3f} intervals >=5%={sum(v >= 5 for v in rates)}')


def restricted():
    verify = """const input=require('node:fs').readFileSync(0,'utf8');
    const report=require('./src/lowResource').readLowResource(input);
    require('node:assert/strict').deepEqual(report,JSON.parse(input));"""
    reference = None
    for name in ['low-07485-before.json', 'low-07485.json', 'low-07487.json']:
        data = (HERE / name).read_bytes()
        subprocess.run(['node', '-e', verify], input=data, cwd=ROOT, check=True)
        report = json.loads(data)
        runs = report['conditions']['measurements']['runs']
        signatures = {(r['id'], r['mode']): r['fingerprint'] for r in runs}
        assert len(signatures) == 6 and all(item['match'] for item in report['comparisons'])
        if reference is None:
            reference = signatures
        assert reference == signatures
        print(name, sum(r['passed'] for r in report['rows']), 'of 6 within budget')


if __name__ == '__main__':
    if not __debug__:
        sys.exit('Run without -O to enable validation.')
    projects()
    idle(HERE / 'idle-07486.csv', 60)
    idle(HERE / 'idle-07487.csv', 30)
    restricted()
