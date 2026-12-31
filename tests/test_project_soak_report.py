import unittest

from project_soak_report import METRICS, summarize


def journal():
    rows = [dict(event='loaded'), dict(event='start', compact=True, routes=1000,
                                      seconds=120, version='test', architecture='x64')]
    for i, index in enumerate([91, 264, 437, 610, 783], 1):
        row = dict.fromkeys(METRICS, 1)
        row.update(event='cycle', cycle=i, index=index, bytes=12345, digest=f'{i:064x}',
                   workers=0, exited=0, elapsedMs=i * 24500, idleMs=12001)
        rows.append(row)
    rows.append(dict(event='end', cycles=5, elapsedMs=122501))
    return rows


class ProjectReport(unittest.TestCase):
    def test_includes_warmup_spike(self):
        events = journal()
        events[2]['cpuPercentOfCore'] = 5
        self.assertIn('Номера циклов — 1.', summarize(events))

    def test_incomplete(self):
        events = journal()
        with self.assertRaises(ValueError):
            summarize(events[:-1])
        events[1]['seconds'] = 180
        with self.assertRaises(ValueError):
            summarize(events)

    def test_bad_samples(self):
        for key, value in [('event', 'failed'), ('index', 91), ('cycle', 4), ('elapsedMs', 10),
                           ('heap', float('nan')), ('idleMs', 11000), ('exited', 1), ('workers', 2),
                           ('cpuByProcess', [['Browser', 2]]), ('privateByProcess', [['Tab', -1], ['GPU', 2]]),
                           ('digest', 'invalid'), ('digest', f'{1:064x}')]:
            with self.subTest(key=key, value=value):
                events = journal()
                events[3][key] = value
                with self.assertRaises(ValueError):
                    summarize(events)


if __name__ == '__main__':
    unittest.main()
