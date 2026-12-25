import csv
import json
import math
from pathlib import Path
from science import studio

fixture = Path('examples/devices/sic-contact-iv.json')
spec = json.loads(fixture.read_bytes())
with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#devices')
    p.click('#sicContactFitLab')
    assert 'correlation' in p.inner_text('#sicContactFitSummary')
    p.set_input_files('#sheetFile', fixture)
    p.wait_for_selector('#sicContactFitRegions p')
    assert p.locator('#sicContactFitRegions p').count() == 2
    with p.expect_download() as save:
        p.click('#sheetJSON')
    result = json.loads(save.value.path().read_bytes())
    assert result['conditions'] == spec
    assert result['units']['resistanceOhm'] == 'ohm'
    assert math.isclose(result['barrierEv'], 1.27, abs_tol=.0002)
    assert math.isclose(result['resistanceOhm'], 18, abs_tol=.05)
    for label, key in [('ΦB, eV', 'barrierEv'), ('Rs, Ω', 'resistanceOhm'), ('ΦB–Rs correlation', 'correlation')]:
        displayed = float(p.locator('#sicContactFitSummary span', has_text=label).locator('b').inner_text())
        assert math.isclose(displayed, result[key], rel_tol=.001)
    assert result['confidence95']['resistanceOhm'][0] < 18 < result['confidence95']['resistanceOhm'][1]
    with p.expect_download() as save:
        p.click('#sheetCSV')
    with save.value.path().open(encoding='utf-8-sig', newline='') as stream:
        rows = list(csv.DictReader(stream))
    assert len(rows) == len(spec['points'])
    for row, expected in zip(rows, result['rows']):
        assert row['dominant'] == expected['dominant']
        assert math.isclose(float(row['fitV']), expected['fitV'], rel_tol=1e-6)
    p.fill('#sicContactFit_spec', json.dumps({**spec, 'temperatureK': 330}))
    assert p.locator('#sicContactFitSummary').count() == 0 and p.is_disabled('#sheetJSON')
    assert 'new inputs' in p.inner_text('#sicContactFitPending')
    p.click('#sheetRun')
    with p.expect_download() as save:
        p.click('#sheetJSON')
    updated = json.loads(save.value.path().read_bytes())
    assert updated['conditions']['temperatureK'] == 330
    assert abs(updated['barrierEv'] - result['barrierEv']) > .01
    broken = {key: value for key, value in spec.items() if key != 'areaCm2'}
    p.fill('#sicContactFit_spec', json.dumps(broken))
    p.click('#sheetRun')
    assert 'areaCm2' in p.inner_text('#sheetError')
    assert p.locator('#sicContactFitSummary').count() == 0 and p.is_disabled('#sheetCSV')
print('SiC contact input, result, exports and stale-data behavior passed')
