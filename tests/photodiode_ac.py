import csv
import io
import json
import math
from pathlib import Path
from science import studio

fixture = Path('examples/devices/photodiode-ac.json')
spec = json.loads(fixture.read_bytes())
with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#devices')
    p.click('#photodiodeACLab')
    p.set_input_files('#sheetFile', fixture)
    p.wait_for_selector('#photodiodeACBranches tbody tr')
    assert p.locator('#photodiodeACBranches tbody tr').count() == 3
    assert p.locator('#sheetResult svg').count() == 2
    with p.expect_download() as save:
        p.click('#sheetJSON')
    result = json.loads(save.value.path().read_bytes())
    assert result['conditions'] == spec and result['units']['realOhm'] == 'ohm'
    assert result['units']['phaseDeg'] == 'deg'
    assert result['point']['frequencyHz'] == 20000000
    seen = float(p.locator('#photodiodeACSummary span', has_text='φ, °').locator('b').inner_text())
    assert math.isclose(seen, result['point']['phaseDeg'], rel_tol=1e-6)
    with p.expect_download() as save:
        p.click('#sheetCSV')
    rows = csv.DictReader(io.StringIO(save.value.path().read_text(encoding='utf-8-sig')))
    for row, expected in zip(rows, result['rows'], strict=True):
        for key in ('frequencyHz', 'realOhm', 'imagOhm', 'phaseDeg', 'lossDb_package'):
            assert math.isclose(float(row[key]), expected[key], rel_tol=1e-12)
    p.fill('#photodiodeAC_spec', json.dumps({**spec, 'loadOhm': 3000}))
    assert p.locator('#photodiodeACSummary').count() == 0 and p.is_disabled('#sheetJSON')
    p.click('#sheetRun')
    with p.expect_download() as save:
        p.click('#sheetJSON')
    changed = json.loads(save.value.path().read_bytes())
    assert changed['conditions']['loadOhm'] == 3000
    assert changed['bandwidthHz'] < result['bandwidthHz']
    broken = {key: value for key, value in spec.items() if key != 'loadOhm'}
    p.fill('#photodiodeAC_spec', json.dumps(broken))
    p.click('#sheetRun')
    assert 'loadOhm' in p.inner_text('#sheetError')
    assert p.locator('#photodiodeACSummary').count() == 0 and p.is_disabled('#sheetCSV')
print('Photodiode frequency table, parasitic branches, changed load and stale-data behavior passed')
