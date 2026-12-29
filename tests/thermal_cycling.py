"""Independent four-point range counting and profile exchange tests."""
from collections import Counter
import json
import math
from pathlib import Path
import subprocess
import sys
import tempfile


def four_point(samples):
    distinct = [t for i, t in enumerate(samples) if i == 0 or t != samples[i-1]]
    extrema = [t for i, t in enumerate(distinct)
               if i in (0, len(distinct)-1) or (distinct[i-1]-t)*(distinct[i+1]-t) > 0]
    counts = Counter()
    while len(extrema) >= 4:
        found = False
        for i in range(len(extrema)-3):
            a, b, c, d = extrema[i:i+4]
            if abs(b-c) <= min(abs(a-b), abs(c-d)):
                counts[abs(b-c)] += 1
                del extrema[i+1:i+3]
                found = True
                break
        if not found:
            break
    for a, b in zip(extrema, extrema[1:]):
        counts[abs(a-b)] += .5
    return counts


def verify(report):
    assert report['format'] == 'VLSI.thermal-cycle-result/1'
    assert report['method'] == 'three-point-rainflow'
    assert report['units'] == {'time':'s', 'temperature':'K', 'amplitude':'K', 'range':'K', 'count':'1'}
    p = report['profile']
    scale = {'s':1, 'min':60, 'h':3600}[p['units']['time']]
    offset = 273.15 if p['units']['temperature'] == 'degC' else 0
    segments, gaps, before = [], False, None
    for index, (time, temp) in enumerate(p['samples']):
        if temp is None:
            gaps = True
            continue
        if before is None or gaps or scale*(time-before) > p['maxGapSeconds']:
            segments.append({})
        segments[-1][index] = (time, temp)
        before, gaps = time, False
    expected = Counter()
    for observations in segments:
        expected.update(four_point([y for _, y in observations.values()]))
    counts = Counter()
    for cycle in report['rows']:
        assert cycle['sourceId'] == p['source']['id'] and cycle['sourceRevision'] == p['source']['revision']
        points = segments[cycle['segment']-1]
        a, t = points[cycle['firstIndex']]
        b, u = points[cycle['secondIndex']]
        assert math.isclose(cycle['firstS'], a*scale) and math.isclose(cycle['secondS'], b*scale)
        assert cycle['rangeK'] == abs(t-u)
        assert cycle['amplitudeK'] == abs(t-u)/2
        assert math.isclose(cycle['meanK'], (t+u)/2+offset)
        counts[cycle['rangeK']] += cycle['count']
    assert expected == counts, (expected, counts, p['samples'])
    total = sum(expected.values())
    assert report['counts']['totalCycles'] == total
    verified = 0
    for bin_ in report['histogram']:
        low, high = bin_['lowK'], bin_['highK']
        tally = sum(n for rng,n in expected.items() if rng/2 >= low and (high is None or rng/2 < high))
        assert tally == bin_['count']
        assert math.isclose(bin_['share'], tally/total if total else 0)
        verified += bin_['count']
    assert verified == total


def ui():
    from science import studio
    with studio() as p:
        p.select_option('#lang','en')
        p.click('#qualLab')
        p.click('#thermalCyclingLab')
        p.wait_for_selector('#thermalCycleHistogram')
        hist = p.locator('#thermalCycleHistogram tbody tr')
        assert [row.get_attribute('data-count') for row in hist.all()] == ['1','4','0','0']
        assert '80%' in hist.nth(1).inner_text()
        with p.expect_download() as save:
            p.click('#sheetJSON')
        raw = save.value.path().read_bytes()
        report = json.loads(raw)
        verify(report)
        with p.expect_download() as save:
            p.click('#thermalCycleProfileSave')
        assert json.loads(save.value.path().read_bytes()) == report['profile']
    with studio() as p:
        p.select_option('#lang','en')
        p.click('#qualLab')
        p.click('#thermalCyclingLab')
        selector = '#thermalCycling_spec'
        p.locator('#sheetFile').set_input_files({'name':'cycle.json','mimeType':'application/json','buffer':raw})
        p.wait_for_function("(saved)=>document.querySelector('#thermalCycling_spec').value===saved",arg=raw.decode())
        assert '80%' in p.inner_text('#thermalCycleHistogram')
        changed=report['profile']
        changed['samples']=[[0,20],[2,100],[4,20]]
        p.fill(selector,json.dumps(changed))
        assert not p.locator('#thermalCycleHistogram').count() and p.is_disabled('#sheetJSON')
        p.click('#sheetRun')
        assert p.locator('#thermalCycleHistogram tr[data-low="40"]').get_attribute('data-count') == '1'
        changed['samples']=[[0,20],[2,20]]
        p.fill(selector,json.dumps(changed))
        p.click('#sheetRun')
        assert 'No temperature swings' in p.inner_text('#sheetResult')
        assert p.is_disabled('#sheetCSV')
        changed['samples']=[[0,20],[0,80]]
        p.fill(selector,json.dumps(changed))
        p.click('#sheetRun')
        assert 'samples[1][0]' in p.inner_text('#sheetError')
        assert not p.locator('#thermalCycleHistogram').count() and p.is_disabled('#sheetJSON')


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as folder:
        result = Path(folder)/'cycles.json'
        subprocess.run(['node', 'tests/thermal_cycling.cjs', str(result)], check=True)
        for report in json.loads(result.read_bytes()):
            verify(report)
    if '--ui' in sys.argv:
        sys.argv.remove('--ui')
        ui()
    print('Independent four-point rainflow and profile archive checks passed')
