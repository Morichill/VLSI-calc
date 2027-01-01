"""Verify that the lock report keeps process changes out of its CPU totals."""
import unittest

from lock_cpu_report import summarize


def example():
    rows = [dict(second=i, ms=1000, cpu=1, byType={'Browser': 1}) for i in range(1, 10)]
    return [
        dict(event='start', version='test', count=3, behavior='keep'),
        dict(event='trial', index=1, mode='control', intervals=rows, observed=[],
             transitions=[dict(locked=True, visible=True), dict(locked=False, visible=True)]),
        dict(event='trial', index=2, mode='window', intervals=rows, observed=[],
             transitions=[dict(locked=True, visible=False), dict(locked=False, visible=True)]),
        dict(event='trial', index=3, mode='lock', intervals=[
            dict(second=r['second'], ms=1000, invalid='process-change') if r['second']==3 else r
            for r in rows], observed=[dict(name=k,injected=True) for k in ('lock-screen','unlock-screen')],
             transitions=[dict(locked=True, visible=True), dict(locked=False, visible=True)]),
        dict(event='end', count=3),
    ]


class LockReport(unittest.TestCase):
    def test_partial_counters(self):
        *_, lock = summarize(example())
        self.assertEqual((lock['windows'], lock['excluded'], lock['peak']), (3, 1, 1))

    def test_real_transition_invalidates_controlled_trial(self):
        events = example()
        events[3]['observed'][0]['injected'] = False
        with self.assertRaises(AssertionError):
            list(summarize(events))


if __name__ == '__main__':
    unittest.main()
