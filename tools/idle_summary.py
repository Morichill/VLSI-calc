"""Verify windows_idle.py intervals, export a PID-free CSV and print phase statistics."""
import argparse
import csv
import json
import math
import sys
from collections import Counter
from datetime import datetime
from pathlib import Path
from statistics import median


PHASES = ('visible', 'minimized')
ROLES = ('browser', 'renderer', 'gpu-process', 'utility')
STEP = 5


def check(condition, message):
    if not condition:
        raise ValueError(message)


def check_timing(phase, index, anchor, previous, now, late_ms):
    """Reject interrupted runs even when only the wall clock advanced in sleep."""
    where = f'{phase} #{index}'
    for clock, first, before, current in zip(('monotonic', 'UTC'), anchor, previous, now):
        elapsed = current - before
        drift = current - (first + index * STEP)
        check(abs(elapsed - STEP) <= 1, f'{clock} interval {elapsed:.3f}s at {where}')
        check(abs(drift) <= 1, f'{clock} schedule drift {drift:.3f}s at {where}')
    actual_ms = (now[0] - (anchor[0] + index * STEP)) * 1000
    check(abs(late_ms) <= 1000 and math.isclose(actual_ms, late_ms, abs_tol=.00051),
          f'Invalid lateMs at {where}')


def verified_rows(events, exclude_process_changes=False, allow_hidden_prefix=False):
    start = events[0]
    check(start['event'] == 'start' and start['isolatedDesktop'] and start['compact']
          and len(set(start['cpus'])) == 2, 'Expected compact mode on two logical CPUs')
    step = start['windowSeconds']
    seconds = start['seconds']
    mode = start.get('windowMode','visible-minimized')
    check(mode in ('visible-minimized','hidden'), 'Unknown window mode')
    phases = ('hidden',) if mode=='hidden' else PHASES
    phase_step = len(phases) * STEP
    check(step == STEP and 30 <= seconds <= 1800 and seconds % phase_step == 0, 'Invalid duration')
    count = seconds // phase_step
    labels = [r['event'] for r in events if r['event'] not in ('loading', 'profile-pending')]
    group = ['baseline'] + ['sample'] * count
    expected = ['start', 'window', *group]
    if mode=='visible-minimized':
        expected.extend(['minimize', *group])
    expected.extend(['close', 'exit'])
    if allow_hidden_prefix and mode=='hidden' and labels[-1:]==['error']:
        observed=labels.count('sample')
        check(0 < observed < count and events[-1]['kind']=='RuntimeError',
              'Unexpected interruption in hidden run')
        expected=['start','window','baseline',*(['sample']*observed),'close','exit','error']
        count=observed
    check(labels == expected, 'Unexpected sequence or incomplete run')
    end = next(row for row in events if row['event'] == 'exit')
    check(end['posted'] and not end['forced'] and end['code'] == 0, 'Unclean exit')
    records = iter(e for e in events if e['event'] in ('baseline', 'sample'))
    rows = []
    for phase in phases:
        for i in range(count + 1):
            entry = next(records)
            where = f'{phase} #{i}'
            check(entry['phase'] == phase and entry.get('index', 0) == i, f'Invalid index at {where}')
            snap = entry['snapshot']
            procs = snap['rows']
            check(not snap['skipped'] and snap['active'] == len(procs), f'Incomplete snapshot at {where}')
            check({p['role'] for p in procs.values()} == set(ROLES), f'Unexpected roles at {where}')
            check(all(p['cpus'] == start['cpus'] for p in procs.values()), f'Affinity changed at {where}')
            check(sum(p['privateBytes'] for p in procs.values()) == snap['privateBytes'],
                  f'Inconsistent private memory at {where}')
            stamp = datetime.fromisoformat(entry['utc'])
            check(stamp.tzinfo is not None, f'Missing time zone at {where}')
            clocks = snap['at'], stamp.timestamp()
            if i == 0:
                anchor = previous_clocks = clocks
                previous = snap
                continue
            check_timing(phase, i, anchor, previous_clocks, clocks, entry['lateMs'])
            previous_clocks = clocks
            delta = entry['delta']
            elapsed = snap['at'] - previous['at']
            check(0 < elapsed and math.isclose(elapsed, delta['seconds']), f'Invalid interval at {where}')
            changed = procs.keys() != previous['rows'].keys()
            check(delta['incompleteRoles'] == changed, f'Inconsistent process list at {where}')
            if changed:
                check(exclude_process_changes, f'Process changed at {where}')
                previous = snap
                continue
            cpu = Counter()
            for key, proc in procs.items():
                old = previous['rows'][key]
                check(proc['role'] == old['role'], f'Role changed at {where}')
                for kind in ('user', 'system'):
                    change = proc[kind] - old[kind]
                    check(math.isfinite(change) and change >= 0, f'Invalid CPU time at {where}')
                    cpu[kind] += change
                    cpu[proc['role']] += change
            percent = 100 * (cpu['user'] + cpu['system']) / elapsed
            check(math.isclose(percent, delta['percentOfOneCpu']), f'Inconsistent CPU at {where}')
            rows.append(dict(phase=phase, index=i, seconds=elapsed, lateMs=entry['lateMs'],
                             privateBytes=snap['privateBytes'], processes=len(procs),
                             percentOfOneCpu=percent, **{k + 'Seconds': cpu[k] for k in ('user', 'system', *ROLES)}))
            previous = snap
    return rows


def summarize(rows):
    for phase in dict.fromkeys(row['phase'] for row in rows):
        samples = [row for row in rows if row['phase'] == phase]
        cpu = sorted(row['percentOfOneCpu'] for row in samples)
        memory = [row['privateBytes'] / 2**20 for row in samples]
        elapsed = sum(row['seconds'] for row in samples)
        used = sum(row['userSeconds'] + row['systemSeconds'] for row in samples)
        print(f'{phase} n={len(cpu)} time={elapsed:.3f}s CPU={used:.3f}s '
              f'core % mean={100 * used / elapsed:.3f} median={median(cpu):.3f} '
              f'p95={cpu[math.ceil(.95 * len(cpu)) - 1]:.3f} max={max(cpu):.3f} '
              f'>=5%={sum(v >= 5 for v in cpu)} '
              f'private MiB first={memory[0]:.1f} last={memory[-1]:.1f} peak={max(memory):.1f}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('journal', type=Path)
    parser.add_argument('--csv', type=Path)
    parser.add_argument('--exclude-process-changes', action='store_true',
                        help='Exclude and count intervals whose process lifetime changed')
    parser.add_argument('--allow-hidden-prefix', action='store_true',
                        help='Validate the part of an interrupted single-phase hidden run')
    args = parser.parse_args()
    try:
        events = [json.loads(line) for line in args.journal.read_text('utf8').splitlines()]
        verified = verified_rows(events, args.exclude_process_changes, args.allow_hidden_prefix)
        check(bool(verified), 'No comparable intervals')
    except (ValueError, KeyError, TypeError, IndexError) as error:
        sys.exit(f'Invalid journal: {error}')
    if args.csv:
        with args.csv.open('x', encoding='utf8', newline='') as stream:
            writer = csv.DictWriter(stream, fieldnames=verified[0].keys(), lineterminator='\n')
            writer.writeheader()
            writer.writerows(verified)
    excluded = sum(row['event']=='sample' for row in events) - len(verified)
    if excluded:
        print(f'Excluded {excluded} intervals with process changes')
    if events[-1]['event']=='error':
        elapsed=sum(item['delta']['seconds'] for item in events if item['event']=='sample')
        print(f'Interrupted hidden run: validated prefix of {elapsed:.3f}s out of {events[0]["seconds"]}s')
    summarize(verified)
