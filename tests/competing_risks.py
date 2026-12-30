"""Independent risk redistribution with exact rational weights and archive checks."""
from collections import Counter
import csv
from fractions import Fraction
from itertools import groupby
import json
from math import isclose
from pathlib import Path
import subprocess
import sys
import tempfile


def close(actual, expected):
    assert isclose(actual, expected, rel_tol=1e-13, abs_tol=1e-15), (actual, expected)


def verify(report):
    assert report['format'] == 'VLSI.competing-risks-result/1'
    assert report['method'] == 'aalen-johansen'
    conditions = report['conditions']
    assert conditions['format'] == 'VLSI.competing-risks/1'
    assert report['units'] == {'time': conditions['timeUnit'], 'probability': '1'}
    observations = conditions['observations']
    weight = {o['id']: Fraction(1, len(observations)) for o in observations}
    causes = [c['id'] for c in conditions['causes']] + ['unknown']
    incidences = dict.fromkeys(causes, Fraction(0))
    at_horizon = incidences.copy()
    counts = Counter()
    censors = 0
    times = groupby(sorted(observations, key=lambda a: a['time']), key=lambda a: a['time'])
    source = conditions['source']
    for (time, events), row in zip(times, report['rows'], strict=True):
        assert (row['sourceId'], row['sourceRevision'], row['timeUnit']) == (
            source['id'], source['revision'], conditions['timeUnit'])
        assert row['time'] == time and row['atRisk'] == len(weight)
        tally = Counter()
        dropped = []
        for o in events:
            if o['status'] == 'censored':
                dropped.append(o['id'])
                continue
            cause = o['cause'] or 'unknown'
            incidences[cause] += weight.pop(o['id'])
            tally[cause] += 1
        mass = sum(weight.pop(device) for device in dropped)
        if weight:
            for device in weight:
                weight[device] += mass / len(weight)
        counts.update(tally)
        censors += len(dropped)
        assert row['failures'] == sum(tally.values())
        assert row['censored'] == len(dropped) and row['remaining'] == len(weight)
        close(row['survival'], 1 - sum(incidences.values()))
        for cause in causes:
            assert row['event_' + cause] == tally[cause]
            close(row['cif_' + cause], incidences[cause])
        if time <= conditions['horizon']:
            at_horizon = incidences.copy()
    assert report['through'] == max(o['time'] for o in observations)
    assert report['counts'] == {'observations': len(observations), 'failed': sum(counts.values()),
                                'censored': censors, 'unknown': counts['unknown']}
    failure_probability = sum(at_horizon.values())
    close(report['horizonSurvival'], 1 - failure_probability)
    for result, cause in zip(report['summary'], causes, strict=True):
        assert result['id'] == cause and result['observed'] == counts[cause]
        close(result['cif'], at_horizon[cause])
        if cause == 'unknown':
            assert result['upper'] is None
        else:
            close(result['upper'], at_horizon[cause] + at_horizon['unknown'])
        if failure_probability:
            close(result['share'], at_horizon[cause] / failure_probability)
        else:
            assert result['share'] is None


def ui():
    from science import studio
    with studio() as p:
        p.select_option('#lang', 'en')
        p.click('#qualLab')
        p.click('#competingRisksLab')
        summary = p.locator('#competingRiskSummary')
        close(float(summary.get_attribute('data-survival')), Fraction(7, 18))
        assert 'Bond fatigue' in p.inner_text('#competingRiskShares')
        assert '52.2727%' in p.inner_text('#competingRiskShares')
        assert p.locator('#competingRiskSurvival polyline').count() == 1
        assert p.locator('#competingRiskCurve polyline').count() == 2
        p.select_option('#competingRiskCause', 'unknown')
        assert p.locator('#competingRiskCurve polyline').count() == 1
        with p.expect_download() as save:
            p.click('#sheetJSON')
        raw = save.value.path().read_bytes()
        report = json.loads(raw)
        verify(report)
        with p.expect_download() as save:
            p.click('#sheetCSV')
        with save.value.path().open(encoding='utf-8-sig', newline='') as exported:
            sheet = list(csv.DictReader(exported))
        for row, expected in zip(sheet, report['rows'], strict=True):
            for key, value in expected.items():
                if isinstance(value, str):
                    assert row[key] == value
                else:
                    close(float(row[key]), value)
        with p.expect_download() as save:
            p.click('#competingRiskInputSave')
        assert json.loads(save.value.path().read_bytes()) == report['conditions']
    with studio() as p:
        p.select_option('#lang', 'en')
        p.click('#qualLab')
        p.click('#competingRisksLab')
        selector = '#competingRisks_spec'
        summary = p.locator('#competingRiskSummary')
        p.locator('#sheetFile').set_input_files({'name': 'risks.json', 'mimeType': 'application/json', 'buffer': raw})
        p.wait_for_function("(saved)=>document.querySelector('#competingRisks_spec').value===saved", arg=raw.decode())
        close(float(summary.get_attribute('data-survival')), Fraction(7, 18))
        changed = report['conditions']
        changed['horizon'] = 2
        p.fill(selector, json.dumps(changed))
        assert not summary.count() and p.is_disabled('#sheetJSON')
        p.click('#sheetRun')
        close(float(summary.get_attribute('data-survival')), Fraction(7, 8))
        changed['horizon'] = 1
        p.fill(selector, json.dumps(changed))
        p.click('#sheetRun')
        assert 'No failures by the selected time.' in p.inner_text('#sheetResult')
        del changed['observations'][1]['cause']
        p.fill(selector, json.dumps(changed))
        p.click('#sheetRun')
        assert 'observations[1].cause' in p.inner_text('#sheetError')
        assert not summary.count() and p.is_disabled('#sheetCSV') and p.is_disabled('#sheetJSON')


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as folder:
        result = Path(folder) / 'risks.json'
        subprocess.run(['node', 'tests/competing_risks.cjs', str(result)], check=True)
        for report in json.loads(result.read_bytes()):
            verify(report)
    if '--ui' in sys.argv:
        sys.argv.remove('--ui')
        ui()
    print('Independent rational risk redistribution and report checks passed')
