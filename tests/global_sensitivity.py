import csv
import io
import json
import math
from pathlib import Path
from science import studio

fixture = Path('examples/devices/global-sensitivity.json')
spec = json.loads(fixture.read_bytes())
with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#research')
    p.click('#globalSensitivityLab')
    p.set_input_files('#sheetFile', fixture)
    p.wait_for_selector('#globalSensitivityMain tbody tr')
    assert p.locator('#globalSensitivityMain tbody tr').count() == 3
    assert p.locator('#globalSensitivityPairs tbody tr').count() == 3
    with p.expect_download() as save:
        p.click('#sheetJSON')
    result = json.loads(save.value.path().read_bytes())
    assert result['conditions'] == spec and result['units']['output'] == 'mV'
    assert result['sampleLayout']['evaluations'] == 16384
    measured = p.locator('#globalSensitivityMain tbody tr').first.locator('td').nth(1).inner_text()
    assert math.isclose(float(measured), result['main'][0]['first']['estimate'], rel_tol=1e-5)
    assert all(abs(row['estimate']) < 1e-14 for row in result['interactions'])
    with p.expect_download() as save:
        p.click('#sheetCSV')
    rows = csv.DictReader(io.StringIO(save.value.path().read_text(encoding='utf-8-sig')))
    for row, expected in zip(rows, result['rows'], strict=True):
        assert int(row['sample']) == expected['sample']
        assert math.isclose(float(row['y_pair_1']), expected['y_pair_1'], rel_tol=1e-12)
    altered = {**spec, 'model': {**spec['model'], 'terms': [
        {'coefficient': 2, 'powers': [1, 1, 0]}, {'coefficient': 1, 'powers': [0, 0, 1]}]}}
    p.fill('#globalSensitivity_spec', json.dumps(altered))
    assert p.locator('#globalSensitivitySummary').count() == 0 and p.is_disabled('#sheetJSON')
    p.click('#sheetRun')
    assert float(p.locator('#globalSensitivityPairs tbody tr').first.locator('td').nth(1).inner_text()) > .5
    broken = {key: value for key, value in spec.items() if key != 'budget'}
    p.fill('#globalSensitivity_spec', json.dumps(broken))
    p.click('#sheetRun')
    assert 'budget' in p.inner_text('#sheetError')
    assert p.locator('#globalSensitivitySummary').count() == 0 and p.is_disabled('#sheetCSV')
print('Sobol charts and tables, sample and index export, interaction change and invalid budget passed')
