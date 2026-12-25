import csv
import io
import json
import math
from pathlib import Path
from science import studio

fixture = Path('examples/devices/contact-noise.json')
spec = json.loads(fixture.read_bytes())
with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#devices')
    p.click('#contactNoiseLab')
    p.set_input_files('#sheetFile', fixture)
    p.wait_for_selector('#contactNoiseSummary')
    assert p.locator('#sheetResult svg').count() == 3
    with p.expect_download() as save:
        p.click('#sheetJSON')
    passport = json.loads(save.value.path().read_bytes())
    assert passport['conditions'] == spec and passport['units']['totalA2'] == 'A^2'
    assert passport['format'] == 'VLSI.contact-noise-passport/1'
    expected = 2e-24*998+8e-23*math.log(500)+5e-24*60*(math.atan(1000/60)-math.atan(2/60))
    assert math.isclose(passport['integrated']['totalA2'], expected, rel_tol=1e-10)
    assert math.isclose(float(p.locator('#contactNoiseSummary span', has_text='Irms, A').locator('b').inner_text()),
                        math.sqrt(expected), rel_tol=1e-4)
    with p.expect_download() as save:
        p.click('#sheetCSV')
    rows = csv.DictReader(io.StringIO(save.value.path().read_text(encoding='utf-8-sig')))
    for row, reference in zip(rows, passport['rows'], strict=True):
        assert math.isclose(float(row['fitA2PerHz']), reference['fitA2PerHz'], rel_tol=1e-12)
    p.fill('#contactNoise_spec', json.dumps({**spec, 'band': {'minHz': 2, 'maxHz': 100}}))
    assert p.locator('#contactNoiseSummary').count() == 0 and p.is_disabled('#sheetJSON')
    p.click('#sheetRun')
    with p.expect_download() as save:
        p.click('#sheetJSON')
    narrow = json.loads(save.value.path().read_bytes())
    assert narrow['conditions']['band']['maxHz'] == 100
    assert narrow['rmsA'] < passport['rmsA']
    broken = {key: value for key, value in spec.items() if key != 'biasV'}
    p.fill('#contactNoise_spec', json.dumps(broken))
    p.click('#sheetRun')
    assert 'biasV' in p.inner_text('#sheetError')
    assert p.locator('#contactNoiseSummary').count() == 0 and p.is_disabled('#sheetCSV')
print('Contact noise plots, passport, band change and invalid input handling passed')
