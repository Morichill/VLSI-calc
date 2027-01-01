"""Check Windows idle telemetry on any OS without launching a desktop."""
from datetime import datetime, timedelta, timezone
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
from idle_summary import PHASES, ROLES, check_timing, verified_rows


def example(hidden=False):
    start = datetime(2026, 1, 1, tzinfo=timezone.utc)
    events = [dict(event='start', isolatedDesktop=True, compact=True, cpus=[2, 3],
                   windowSeconds=5, seconds=30), dict(event='window')]
    if hidden:
        events[0]['windowMode']='hidden'
    for phase in (('hidden',) if hidden else PHASES):
        if phase == 'minimized':
            events.append(dict(event='minimize'))
        for i in range(7 if hidden else 4):
            processes = {str(n): dict(role=role, user=0, system=i / 64, privateBytes=100, cpus=[2, 3])
                         for n, role in enumerate(ROLES)}
            snapshot = dict(at=5 * i, rows=processes, active=4, skipped=[], privateBytes=400)
            utc = start + timedelta(seconds=5 * i + (25 if phase == 'minimized' else 0))
            events.append(dict(event='sample' if i else 'baseline', index=i, phase=phase, snapshot=snapshot, utc=utc.isoformat(),
                               lateMs=0, delta=dict(seconds=5, incompleteRoles=False, percentOfOneCpu=1.25)))
    return events + [dict(event='close'), dict(event='exit', posted=True, forced=False, code=0)]


class IdleSummary(unittest.TestCase):
    def test_hidden_window_uses_one_continuous_phase(self):
        events=example(hidden=True)
        rows=verified_rows(events)
        self.assertEqual([(r['phase'],r['index']) for r in rows],[('hidden',i) for i in range(1,7)])
        events[6]['phase']='visible'
        with self.assertRaisesRegex(ValueError,'Invalid index'):
            verified_rows(events)

    def test_explicitly_excludes_process_changes_from_hidden_run(self):
        events=example(hidden=True)
        snapshot=events[4]['snapshot']
        snapshot['rows']['temporary']={**snapshot['rows']['2']}
        snapshot.update(active=5,privateBytes=500)
        events[4]['delta']['incompleteRoles']=True
        events[5]['delta']['incompleteRoles']=True
        with self.assertRaisesRegex(ValueError,'Process changed'):
            verified_rows(events)
        rows=verified_rows(events,exclude_process_changes=True)
        self.assertEqual([r['index'] for r in rows],[1,4,5,6])

    def test_interrupted_hidden_prefix_is_opt_in(self):
        complete=example(hidden=True)
        interrupted=complete[:-4]+complete[-2:]+[dict(event='error',kind='RuntimeError')]
        with self.assertRaisesRegex(ValueError,'incomplete run'):
            verified_rows(interrupted)
        self.assertEqual(len(verified_rows(interrupted,allow_hidden_prefix=True)),4)
        interrupted[-1]['kind']='TimeoutError'
        with self.assertRaisesRegex(ValueError,'Unexpected interruption'):
            verified_rows(interrupted,allow_hidden_prefix=True)

    def test_recomputes_each_role_and_excludes_transition(self):
        rows = verified_rows(example())
        self.assertEqual(len(rows), 6)
        self.assertEqual([r['index'] for r in rows], [1, 2, 3, 1, 2, 3])
        for row in rows:
            self.assertEqual(row['percentOfOneCpu'], 1.25)
            self.assertEqual(row['rendererSeconds'], 1 / 64)
            self.assertEqual(row['systemSeconds'], 1 / 16)
            self.assertNotIn('pid', row)

    def test_suspend_or_catchup_is_rejected_on_either_clock(self):
        for clock in range(2):
            for gap in (0.01, 3.999, 6.001, 3217.586):
                now = [5, 5]
                now[clock] = gap
                with self.subTest(clock=clock, gap=gap), self.assertRaisesRegex(ValueError, 'interval'):
                    check_timing('visible', 1, (0, 0), (0, 0), now, (now[0] - 5) * 1000)
            for offset in (-1.1, 1.1):
                before, now = [5, 5], [10, 10]
                before[clock] += offset / 2
                now[clock] += offset
                with self.subTest(clock=clock, offset=offset), self.assertRaisesRegex(ValueError, 'drift'):
                    check_timing('visible', 2, (0, 0), before, now, (now[0] - 10) * 1000)

    def test_timing_boundaries_are_inclusive(self):
        for gap in (4, 6):
            check_timing('visible', 1, (0, 0), (0, 0), (gap, gap), (gap - 5) * 1000)

    def test_rejects_clock_jumps_even_with_consistent_cpu_counters(self):
        events = example()
        events[3]['utc'] = '2026-01-01T00:53:40+00:00'
        with self.assertRaisesRegex(ValueError, 'UTC interval .*visible #1'):
            verified_rows(events)
        events = example()
        events[8]['snapshot']['at'] = 3205
        events[8].update(lateMs=3200000)
        events[8]['delta'].update(seconds=3205, percentOfOneCpu=6.25 / 3205)
        with self.assertRaisesRegex(ValueError, 'monotonic interval .*minimized #1'):
            verified_rows(events)

    def test_rejects_partial_or_mislabeled_data(self):
        for mutate in [
            lambda e: e.pop(),
            lambda e: e.pop(5),
            lambda e: e[-1].update(forced=True),
            lambda e: e[3].update(index=2),
            lambda e: e[4].update(lateMs=-1200),
            lambda e: e[4].update(lateMs=250),
            lambda e: e[4].update(utc='2026-01-01T00:00:10'),
            lambda e: e[4]['delta'].update(incompleteRoles=True),
            lambda e: e[4]['delta'].update(percentOfOneCpu=0),
            lambda e: e[4]['snapshot'].update(privateBytes=0),
            lambda e: e[4]['snapshot']['rows']['2'].update(cpus=[1, 2]),
            lambda e: e[4]['snapshot']['rows']['2'].update(system=0),
            lambda e: e[4]['snapshot']['rows']['2'].update(role='other'),
        ]:
            events = example()
            mutate(events)
            with self.subTest(mutate=mutate), self.assertRaises(ValueError):
                verified_rows(events)


if __name__ == '__main__':
    unittest.main()
