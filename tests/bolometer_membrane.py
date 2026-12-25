import csv
import json
import math
from pathlib import Path
from science import studio

fixture = Path('examples/devices/bolometer-membrane.json')
spec = json.loads(fixture.read_bytes())
with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#devices')
    p.click('#bolometerMembraneLab')
    assert p.is_visible('#bolometerSummary')
    p.set_input_files('#sheetFile', fixture)
    p.wait_for_selector('#bolometerLosses tbody tr')
    assert p.locator('#bolometerLosses tbody tr').count() == 3
    assert p.locator('#sheetResult svg').count() == 3
    with p.expect_download() as save:
        p.click('#sheetJSON')
    result = json.loads(save.value.path().read_bytes())
    assert result['conditions'] == spec
    assert result['units']['heatCapacityJK'] == 'J/K'
    assert result['units']['sensorDcKPerW'] == 'K/W'
    assert math.isclose(result['network']['ambientConductanceWK']['sensor'], 1.04e-7)
    assert len(result['calibration']) == 61 and result['calibration'][-1]['frequencyHz'] == 10000
    assert result['calibration'][0]['sensorAmplitudeK'] < result['sensorRiseK']
    for label, value in [('Pabs, W', result['absorbedW']), ('τ1, ms', 1000*result['modes'][0]['timeS'])]:
        metric = p.locator('#bolometerSummary span', has_text=label).locator('b').inner_text()
        assert math.isclose(float(metric), value, rel_tol=1e-4)
    with p.expect_download() as save:
        p.click('#sheetCSV')
    with save.value.path().open(encoding='utf-8-sig', newline='') as stream:
        rows = list(csv.DictReader(stream))
    for row, expected in zip(rows, result['rows'], strict=True):
        assert math.isclose(float(row['sensorDcKPerW']), expected['sensorDcKPerW'], rel_tol=1e-12)
    clear = {**spec, 'layers': [{**layer, 'k': 0} for layer in spec['layers']]}
    p.fill('#bolometerMembrane_spec', json.dumps(clear))
    assert p.locator('#bolometerSummary').count() == 0 and p.is_disabled('#sheetJSON')
    assert 'new inputs' in p.inner_text('#bolometerPending')
    p.click('#sheetRun')
    zero = p.locator('#bolometerSummary span', has_text='Pabs, W').locator('b')
    assert float(zero.inner_text()) == 0
    broken = {key: value for key, value in spec.items() if key != 'supports'}
    p.fill('#bolometerMembrane_spec', json.dumps(broken))
    p.click('#sheetRun')
    assert 'supports' in p.inner_text('#sheetError')
    assert p.locator('#bolometerSummary').count() == 0 and p.is_disabled('#sheetCSV')
print('Bolometer clean-profile example, losses, calibration and export passed')
