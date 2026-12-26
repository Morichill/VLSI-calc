import csv
import io
import json
import math
from pathlib import Path
from science import studio

fixture = Path('examples/devices/piezoresistive-bridge.json')
spec = json.loads(fixture.read_bytes())
with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#devices')
    p.click('#piezoresistiveBridgeLab')
    p.set_input_files('#sheetFile', fixture)
    p.wait_for_selector('#piezoresistiveArms tbody tr')
    assert p.locator('#piezoresistiveArms tbody tr').count() == 4
    assert p.locator('#piezoresistiveOrientation rect').count() == 364
    with p.expect_download() as save:
        p.click('#sheetJSON')
    r = json.loads(save.value.path().read_bytes())
    assert r['conditions'] == spec and r['units']['signalV'] == 'V'
    assert r['frame']['armOrder'] == ['left-top', 'left-bottom', 'right-top', 'right-bottom']
    assert math.isclose(r['signalV'], -65/2007, rel_tol=1e-12)
    displayed = p.locator('#piezoresistiveSummary span', has_text='ΔV, V').locator('b').inner_text()
    assert math.isclose(float(displayed), r['signalV'], rel_tol=1e-5)
    with p.expect_download() as save:
        p.click('#sheetCSV')
    rows = csv.DictReader(io.StringIO(save.value.path().read_text(encoding='utf-8-sig')))
    for row, expected in zip(rows, r['rows'], strict=True):
        assert math.isclose(float(row['loadedOhm']), expected['loadedOhm'], rel_tol=1e-12)
    common = {**spec, 'arms': [{**arm, 'angleDeg': 0} for arm in spec['arms']]}
    p.fill('#piezoresistiveBridge_spec', json.dumps(common))
    assert p.locator('#piezoresistiveSummary').count() == 0 and p.is_disabled('#sheetJSON')
    p.click('#sheetRun')
    assert float(p.locator('#piezoresistiveSummary span', has_text='ΔV, V').locator('b').inner_text()) == 0
    broken = {key: value for key, value in spec.items() if key != 'response'}
    p.fill('#piezoresistiveBridge_spec', json.dumps(broken))
    p.click('#sheetRun')
    assert 'response' in p.inner_text('#sheetError')
    assert p.locator('#piezoresistiveSummary').count() == 0 and p.is_disabled('#sheetCSV')
print('Piezoresistive bridge map, coordinate metadata, exports and stale-data behavior passed')
