import csv
import io
import json
import math
from pathlib import Path
from science import studio

fixture = Path('examples/devices/sensitivity-spectrum.json')
spec = json.loads(fixture.read_bytes())
with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#research')
    p.click('#sensitivitySpectrumLab')
    p.set_input_files('#sheetFile', fixture)
    p.wait_for_selector('#sensitivitySpectrumModes tbody tr')
    assert p.locator('#sensitivitySpectrumModes tbody tr').count() == 3
    assert 'offset_A' in p.inner_text('#sensitivitySpectrumModes')
    assert 'Rank loss' in p.inner_text('#sensitivitySpectrumModes')
    with p.expect_download() as save:
        p.click('#sheetJSON')
    r = json.loads(save.value.path().read_bytes())
    assert r['conditions'] == spec and r['axes']['scaledUnit'] == '1'
    assert r['axes']['parameters'][0] == {'id': 'offset_A', 'unit': 'mV', 'scale': 2}
    assert math.isclose(r['spectrum'][0]['singularValue'], 8*math.sqrt(2))
    with p.expect_download() as save:
        p.click('#sheetCSV')
    rows = csv.DictReader(io.StringIO(save.value.path().read_text(encoding='utf-8-sig')))
    for row, expected in zip(rows, r['rows'], strict=True):
        assert row['derivativeUnit'] == expected['derivativeUnit']
        assert math.isclose(float(row['scaled']), expected['scaled'], rel_tol=1e-12)
    noisy = {**spec, 'observations': [{**obs, 'sigma': 8} for obs in spec['observations']]}
    p.fill('#sensitivitySpectrum_spec', json.dumps(noisy))
    assert p.locator('#sensitivitySpectrumSummary').count() == 0 and p.is_disabled('#sheetJSON')
    p.click('#sheetRun')
    assert int(p.locator('#sensitivitySpectrumSummary span', has_text='Numerical rank').locator('b').inner_text()) == 2
    assert int(p.locator('#sensitivitySpectrumSummary span', has_text='Effective rank').locator('b').inner_text()) == 0
    assert 'below the noise' in p.inner_text('#sensitivitySpectrumWarnings')
    broken = {key: value for key, value in spec.items() if key != 'parameters'}
    p.fill('#sensitivitySpectrum_spec', json.dumps(broken))
    p.click('#sheetRun')
    assert 'parameters' in p.inner_text('#sheetError')
    assert p.locator('#sensitivitySpectrumSummary').count() == 0 and p.is_disabled('#sheetCSV')
print('Identifiability modes, warnings, dimensioned matrix export and changed noise passed')
