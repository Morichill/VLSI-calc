import csv
import io
import json
import math
from pathlib import Path

from science import studio

fixture = Path('examples/devices/multi-fidelity-oxidation.json')
spec = json.loads(fixture.read_bytes())
with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#research')
    p.click('#multiFidelityLab')
    summary = p.locator('#multiFidelitySummary')
    rows = p.locator('#multiFidelityRows tbody tr')
    assert '2 … 8 min' in summary.inner_text()
    assert '2 / 3' in summary.inner_text()
    assert p.locator('#multiFidelityDelta svg polyline').count() == 1
    p.set_input_files('#sheetFile', fixture)
    with p.expect_download() as save:
        p.click('#sheetJSON')
    result = json.loads(save.value.path().read_bytes())
    assert result['conditions'] == spec and result['units'] == {'axis': 'min', 'quantity': 'nm'}
    assert result['overlap'] == [2, 8] and result['validation']['compared'] == 2
    assert result['validation']['correctedRMSE'] < result['validation']['fastRMSE']
    assert rows.count() == len(result['rows'])
    with p.expect_download() as save:
        p.click('#sheetCSV')
    for row, expected in zip(csv.DictReader(io.StringIO(save.value.path().read_text(encoding='utf-8-sig'))),
                             result['rows'], strict=True):
        for key in ('x', 'fast', 'detailed', 'correction', 'corrected', 'check'):
            if expected[key] is None:
                assert row[key] == ''
            else:
                assert math.isclose(float(row[key]), expected[key], rel_tol=1e-12)
    changed = {**spec, 'fast': {**spec['fast'], 'samples': [[9, 9.2], [10, 9.9]]}}
    p.fill('#multiFidelity_spec', json.dumps(changed))
    assert rows.count() == 0 and p.is_disabled('#sheetJSON')
    p.click('#sheetRun')
    assert 'do not overlap' in p.inner_text('#multiFidelityDelta')
    assert '0 / 3' in summary.inner_text()
    changed['fast']['axisUnit'] = 's'
    p.fill('#multiFidelity_spec', json.dumps(changed))
    p.click('#sheetRun')
    assert 'fast.axisUnit' in p.inner_text('#sheetError')
    assert rows.count() == 0 and p.is_disabled('#sheetCSV')
print('Multi-fidelity default experiment, JSON and CSV, empty overlap and input validation passed')
