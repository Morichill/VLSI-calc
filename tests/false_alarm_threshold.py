"""Independent threshold sweep, file exchange and UI checks."""
import csv
import json
from math import isclose
from pathlib import Path
import subprocess
import sys
import tempfile


FIXTURE = Path('examples/exchange/false-alarm-threshold.json')


def verify(report):
    source = json.loads(FIXTURE.read_bytes())
    assert report['conditions'] == source and report['comparison'] == '>='
    expected = {}
    for split in ('calibration', 'validation'):
        selected = [lot for lot in source['lots'] if lot['split'] == split]
        samples = [row for lot in selected for row in lot['observations']]
        classes = {label: [row['value'] for row in samples if row['reference'] == label]
                   for label in ('good', 'failed')}
        assert report['partitions'][split] == dict(
            lots=[lot['id'] for lot in selected], good=len(classes['good']), failed=len(classes['failed']))
        expected[split] = classes
    values = sorted(set(expected['calibration']['good'] + expected['calibration']['failed']))
    scores = []
    for index, (item, cutoff) in enumerate(zip(report['curve'], [-float('inf'), *values, float('inf')], strict=True)):
        assert item['index'] == index
        if 0 < index <= len(values):
            assert item['rule'] == 'threshold' and item['threshold'] == cutoff
        else:
            assert item['rule'] == ('all' if index == 0 else 'none') and item['threshold'] is None
        for split, classes in expected.items():
            good, failed = classes['good'], classes['failed']
            fa = sum(x >= cutoff for x in good)
            miss = sum(x < cutoff for x in failed)
            total = fa * source['costs']['falseAlarm'] + miss * source['costs']['miss']
            assert item[split] == dict(falseAlarms=fa, misses=miss, trueNegative=len(good)-fa,
                truePositive=len(failed)-miss, falseAlarmRate=fa/len(good), missRate=miss/len(failed),
                totalCost=total, meanCost=total/(len(good)+len(failed)))
        scores.append((item['calibration']['totalCost'], item['calibration']['misses'], -index))
    assert report['selection'] == report['curve'][-min(scores)[2]]
    assert [row['threshold'] for row in report['rows'] if row['selected']] == [.4]


def open_sheet(page, language='en'):
    page.select_option('#lang', language)
    page.click('#sortLab')
    page.click('#falseAlarmThresholdLab')


def browser():
    from science import studio
    with studio() as page:
        open_sheet(page)
        summary = page.locator('#falseAlarmSummary')
        assert summary.get_attribute('data-threshold') == '0.4'
        assert summary.get_attribute('data-validation-fa') == '2'
        chart = page.locator('#falseAlarmChart')
        assert chart.get_attribute('data-split') == 'calibration'
        assert chart.locator('[data-metric="missRate"]').get_attribute('data-rate') == '0'
        page.select_option('#falseAlarmSplit', 'validation')
        assert chart.get_attribute('data-split') == 'validation'
        assert chart.locator('[data-metric="falseAlarmRate"]').get_attribute('data-rate') == '0.5'
        assert chart.locator('[data-metric="missRate"]').get_attribute('data-rate') == '0.25'
        with page.expect_download() as save:
            page.click('#sheetJSON')
        raw = save.value.path().read_bytes()
        report = json.loads(raw)
        verify(report)
        with page.expect_download() as save:
            page.click('#sheetCSV')
        with save.value.path().open(encoding='utf-8-sig', newline='') as exported:
            for entry, row in zip(csv.DictReader(exported), report['rows'], strict=True):
                for key, value in row.items():
                    if value is None:
                        assert entry[key] == ''
                    elif isinstance(value, bool):
                        assert entry[key] == str(value).lower()
                    elif isinstance(value, str):
                        assert entry[key] == value
                    else:
                        assert isclose(float(entry[key]), value)
        with page.expect_download() as save:
            page.click('#falseAlarmConfig')
        config = save.value.path().read_bytes()
        exported = json.loads(config)
        assert exported['conditions'] == report['conditions']
        assert exported['selection'] == report['selection']

    with studio() as page:
        open_sheet(page)
        field = '#falseAlarmThreshold_spec'
        summary = page.locator('#falseAlarmSummary')
        for data in (raw, config):
            page.set_input_files('#sheetFile', {'name': 'threshold.json', 'mimeType': 'application/json', 'buffer': data})
            page.wait_for_function("(data)=>document.querySelector('#falseAlarmThreshold_spec').value===data",
                                   arg=data.decode())
            assert summary.get_attribute('data-threshold') == '0.4'
        changed = report['conditions']
        changed['costs']['miss'] = .2
        page.fill(field, json.dumps(changed))
        assert not summary.count() and page.is_disabled('#sheetJSON')
        page.click('#sheetRun')
        assert summary.get_attribute('data-threshold') == '0.8'
        assert summary.get_attribute('data-validation-misses') == '3'
        changed['lots'][2]['observations'] = [row for row in changed['lots'][2]['observations'] if row['reference']=='good']
        page.fill(field, json.dumps(changed))
        page.click('#sheetRun')
        assert 'lots.validation.classes' in page.inner_text('#sheetError')
        assert not summary.count() and page.is_disabled('#sheetJSON') and page.is_disabled('#sheetCSV')


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as folder:
        output = Path(folder) / 'threshold.json'
        subprocess.run(['node', 'tests/false_alarm_threshold.cjs', str(output)], check=True)
        verify(json.loads(output.read_bytes()))
    if '--ui' in sys.argv:
        sys.argv.remove('--ui')
        browser()
    print('Independent threshold calibration, holdout metrics, costs and exchange passed')
