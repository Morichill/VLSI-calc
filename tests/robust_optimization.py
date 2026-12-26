import csv
import io
import json
import math
from pathlib import Path
from science import studio

fixture = Path('examples/devices/robust-optimization.json')
spec = json.loads(fixture.read_bytes())
with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#research')
    p.click('#robustOptimizationLab')
    p.set_input_files('#sheetFile', fixture)
    p.wait_for_selector('#robustOptimizationFronts tbody tr')
    assert p.locator('#sheetResult svg').count() == 1
    with p.expect_download() as save:
        p.click('#sheetJSON')
    result = json.loads(save.value.path().read_bytes())
    assert result['conditions'] == spec and result['units']['objectives']['resistance'] == 'ohm'
    assert 'C012' in result['robustFront'] and 'C012' not in result['nominalFront']
    assert p.locator('#robustOptimizationFronts tbody tr').count() == len(set(result['robustFront']+result['nominalFront']))
    value = p.locator('#robustOptimizationSummary span', has_text='Robust front').locator('b').inner_text()
    assert int(value) == len(result['robustFront'])
    with p.expect_download() as save:
        p.click('#sheetCSV')
    rows = csv.DictReader(io.StringIO(save.value.path().read_text(encoding='utf-8-sig')))
    for row, expected in zip(rows, result['rows'], strict=True):
        assert row['id'] == expected['id']
        assert math.isclose(float(row['robust_resistance']), expected['robust_resistance'], rel_tol=1e-12)
    fixed = {**spec, 'inputs': [{**entry, 'tolerance': 0} for entry in spec['inputs']]}
    p.fill('#robustOptimization_spec', json.dumps(fixed))
    assert p.locator('#robustOptimizationSummary').count() == 0 and p.is_disabled('#sheetJSON')
    p.click('#sheetRun')
    with p.expect_download() as save:
        p.click('#sheetJSON')
    same = json.loads(save.value.path().read_bytes())
    assert same['nominalFront'] == same['robustFront']
    large = {**spec, 'inputs': [{**entry, 'levels': 13} for entry in spec['inputs']]}
    p.fill('#robustOptimization_spec', json.dumps(large))
    p.click('#sheetRun')
    p.wait_for_selector('#robustOptimizationSummary')
    assert int(p.locator('#robustOptimizationSummary span', has_text='Candidates').locator('b').inner_text()) == 169
    broken = {key: value for key, value in spec.items() if key != 'maxViolationRate'}
    p.fill('#robustOptimization_spec', json.dumps(broken))
    p.click('#sheetRun')
    assert 'maxViolationRate' in p.inner_text('#sheetError')
    assert p.locator('#robustOptimizationSummary').count() == 0 and p.is_disabled('#sheetCSV')
print('Nominal and robust front plots, exports, worker and tolerance change passed')
