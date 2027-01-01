"""Check Windows idle telemetry on any OS without launching a desktop."""
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
from idle_summary import PHASES, ROLES, verified_rows


def example():
    events = [dict(event='start', isolatedDesktop=True, compact=True, cpus=[2, 3],
                   windowSeconds=5, seconds=30), dict(event='window')]
    for phase in PHASES:
        if phase == 'minimized':
            events.append(dict(event='minimize'))
        for i in range(4):
            processes = {str(n): dict(role=role, user=0, system=i / 64, privateBytes=100, cpus=[2, 3])
                         for n, role in enumerate(ROLES)}
            snapshot = dict(at=5 * i, rows=processes, active=4, skipped=[], privateBytes=400)
            events.append(dict(event='sample' if i else 'baseline', index=i, phase=phase, snapshot=snapshot,
                               lateMs=0, delta=dict(seconds=5, incompleteRoles=False, percentOfOneCpu=1.25)))
    return events + [dict(event='close'), dict(event='exit', posted=True, forced=False, code=0)]


class IdleSummary(unittest.TestCase):
    def test_recomputes_each_role_and_excludes_transition(self):
        rows = verified_rows(example())
        self.assertEqual(len(rows), 6)
        self.assertEqual([r['index'] for r in rows], [1, 2, 3, 1, 2, 3])
        for row in rows:
            self.assertEqual(row['percentOfOneCpu'], 1.25)
            self.assertEqual(row['rendererSeconds'], 1 / 64)
            self.assertEqual(row['systemSeconds'], 1 / 16)
            self.assertNotIn('pid', row)

    def test_rejects_partial_or_mislabeled_data(self):
        for mutate in [
            lambda e: e.pop(),
            lambda e: e.pop(5),
            lambda e: e[-1].update(forced=True),
            lambda e: e[3].update(index=2),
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
