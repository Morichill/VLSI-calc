"""Recalculate the four transition-second CPU intervals in each lock_cpu trial."""
import argparse
import json
import math
from pathlib import Path
from statistics import median

MODES = ('control', 'window', 'lock')


def summarize(events):
    start, *trials, end = events
    assert start['event'] == 'start' and end['event'] == 'end'
    assert start['count'] == end['count'] == len(trials) and len(trials) % 3 == 0
    for i, t in enumerate(trials):
        assert t['event'] == 'trial' and t['index'] == i + 1
        assert t['mode'] == MODES[(i+i//3)%3]
        assert [r['second'] for r in t['intervals']] == list(range(1, 10))
        assert all(750 <= r['ms'] <= 1250 for r in t['intervals'])
        assert [e['name'] for e in t['observed']] == (
            ['lock-screen', 'unlock-screen'] if t['mode'] == 'lock' else [])
        assert all(e['injected'] for e in t['observed'])
        assert [r['locked'] for r in t['transitions']] == [True, False]
        hides = t['mode'] == 'window' or (t['mode'] == 'lock' and start['behavior'] == 'hide')
        assert [r['visible'] for r in t['transitions']] == [not hides, True]
    for mode in MODES:
        rows = [r for t in trials if t['mode'] == mode for r in t['intervals'] if 3 <= r['second'] <= 6]
        assert all(r.get('invalid') in (None, 'process-change', 'cpu-counter') for r in rows)
        valid = [r for r in rows if 'invalid' not in r]
        assert valid and all(math.isclose(sum(r['byType'].values()), r['cpu']) for r in valid)
        cpu = [r['cpu'] for r in valid]
        yield dict(version=start['version'], mode=mode, windows=len(valid),
                   excluded=len(rows)-len(valid), median=round(median(cpu), 3),
                   peak=round(max(cpu), 3), atLeastFive=sum(v>=5 for v in cpu))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('journals', type=Path, nargs='+')
    args = parser.parse_args()
    if not __debug__:
        parser.error('Run with assertions enabled')
    for journal in args.journals:
        events = [json.loads(line) for line in journal.read_text('utf8').splitlines()]
        for result in summarize(events):
            print(json.dumps(result, ensure_ascii=False))
