import csv
import io
import json
import math
from pathlib import Path

from science import studio

spec = json.loads(Path('examples/devices/detection-limits.json').read_bytes())


def export(page, button):
    with page.expect_download() as save:
        page.click(button)
    return save.value.path().read_bytes()


with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#research')
    p.click('#detectionLimitsLab')
    summary = p.locator('#detectionLimitsSummary')
    assert summary.locator('svg').count() == 2 and 'Below detection' in summary.inner_text()
    result = json.loads(export(p, '#sheetJSON'))
    assert result['conditions'] == spec
    assert math.isclose(result['summary'][0]['mean'], 3)
    assert result['summary'][1]['mean'] is None
    csv_rows = list(csv.DictReader(io.StringIO(export(p, '#sheetCSV').decode('utf-8-sig'))))
    assert [(r['censor'], r['value'], r['lower'], r['upper']) for r in csv_rows[:4]] == [
        ('left', '', '', '1'), ('exact', '2', '2', '2'), ('exact', '4', '4', '4'), ('right', '', '5', '')]
    saved = export(p, '#detectionLimitsInput')
    p.locator('#sheetFile').set_input_files({'name': 'observations.json', 'mimeType': 'application/json', 'buffer': saved})
    p.wait_for_function("(saved) => document.querySelector('#detectionLimits_spec').value === saved", arg=saved.decode())
    imported = json.loads(export(p, '#sheetJSON'))
    assert imported['rows'] == result['rows']
    first = spec['channels'][0]
    changed = {**first, 'samples': [{'censor': 'left'}, {'censor': 'exact', 'value': 2}]}
    p.fill('#detectionLimits_spec', json.dumps({**spec, 'channels': [changed]}))
    assert not summary.count() and p.is_disabled('#sheetJSON')
    p.click('#sheetRun')
    mean = json.loads(export(p, '#sheetJSON'))['summary'][0]['mean']
    z = 1 - mean
    mills = math.exp(-z*z/2) / math.sqrt(2*math.pi) / (math.erfc(-z/math.sqrt(2))/2)
    assert abs(2-mean-mills) < 1e-5
    changed.pop('sigma')
    p.fill('#detectionLimits_spec', json.dumps({**spec, 'channels': [changed]}))
    p.click('#sheetRun')
    assert 'channels.0.sigma' in p.inner_text('#sheetError')
    assert not summary.count() and p.is_disabled('#sheetCSV')
print('Detection limits browser markers, independent likelihood and JSON/CSV round-trip passed')
