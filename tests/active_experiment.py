import csv
import io
import json
import math
from pathlib import Path
from science import studio

fixture = Path('examples/devices/active-experiment.json')
spec = json.loads(fixture.read_bytes())
with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#research')
    p.click('#activeExperimentLab')
    queue = p.locator('#activeExperimentQueue tbody tr')
    assert queue.count() == 4 and queue.first.locator('td').nth(1).inner_text() == 'cool'
    assert math.isclose(float(queue.first.locator('td').last.inner_text()), math.log(5)/2, rel_tol=1e-5)
    p.set_input_files('#sheetFile', fixture)
    with p.expect_download() as save:
        p.click('#sheetJSON')
    result = json.loads(save.value.path().read_bytes())
    assert result['conditions'] == spec
    assert result['units']['settings']['temperature'] == 'degC'
    assert result['units']['informationPerCost'] == 'nat/min'
    with p.expect_download() as save:
        p.click('#sheetCSV')
    rows = csv.DictReader(io.StringIO(save.value.path().read_text(encoding='utf-8-sig')))
    for row, expected in zip(rows, result['rows'], strict=True):
        assert row['id'] == expected['id']
        assert row['unit'] == expected['unit'] == 'ohm'
        for field in ('setting_temperature', 'expected', 'predictiveSigma', 'cost', 'informationPerCost'):
            assert math.isclose(float(row[field]), expected[field], rel_tol=1e-12)
    assert result['rows'][0]['expected'] == 98 and result['rows'][-1]['information'] == 0
    spec['candidates'][1]['cost'] = .25
    p.fill('#activeExperiment_spec', json.dumps(spec))
    assert queue.count() == 0 and p.is_disabled('#sheetJSON')
    p.click('#sheetRun')
    assert queue.first.locator('td').nth(1).inner_text() == 'hot'
    del spec['candidates'][1]['cost']
    p.fill('#activeExperiment_spec', json.dumps(spec))
    p.click('#sheetRun')
    assert 'candidates.1.cost' in p.inner_text('#sheetError')
    assert queue.count() == 0 and p.is_disabled('#sheetCSV')
print('Active experiment default example, UI, JSON and CSV exchange, rerank and invalid input passed')
