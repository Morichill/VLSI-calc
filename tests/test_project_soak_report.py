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
    def test_graphics_and_event_windows(self):
        events = journal()
        events[1]['features'] = dict(gpu_compositing='enabled', rasterization='enabled', webgl='enabled')
        for i, row in enumerate(events[2:-1], 1):
            row.update(idleFrom=i*24500, idleTo=i*24500+12001, idleStartTypes=['Browser'],
                       newProcesses=['GPU'], cpuByProcess=[['Browser', .9], ['GPU', .1]],
                       privateByProcess=[['GPU', .7], ['Browser', .3]], events=[])
        events[2].update(cpuPercentOfCore=6, cpuByProcess=[['Browser', 5.9], ['GPU', .1]],
                         events=[dict(event='on-ac', when=24499), dict(event='gpu-info-update', when=26500)])
        text = summarize(events)
        self.assertIn('GPU | 0.100 | 0.100', text)
        self.assertIn('Событий за весь прогон — 2, из них в окнах простоя — 1', text)
        self.assertIn('Совпадений с нагрузкой от 5% — 1', text)
        self.assertNotIn('on-ac', text)
        for key, value in [('idleTo', 0), ('newProcesses', []), ('idleStartTypes', ['Tab'])]:
            with self.subTest(key=key):
                original = events[2][key]
                events[2][key] = value
                with self.assertRaises(ValueError):
                    summarize(events)
                events[2][key] = original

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
