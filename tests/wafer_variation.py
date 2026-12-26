import csv
import io
import json
import math
from pathlib import Path
from science import studio

fixture = Path('examples/devices/wafer-variation.json')
spec = json.loads(fixture.read_bytes())
with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#devices')
    p.click('#waferVariationLab')
    p.set_input_files('#sheetFile', fixture)
    p.wait_for_selector('#waferVariationMaps rect')
    assert p.locator('#waferVariationMaps svg').count() == 4
    with p.expect_download() as save:
        p.click('#sheetJSON')
    r = json.loads(save.value.path().read_bytes())
    assert r['conditions'] == spec and r['units']['dopingCm3'] == 'cm^-3'
    assert p.locator('#waferVariationMaps rect').count() == 4*len(r['rows'])
    die = r['rows'][len(r['rows'])//2]
    p.select_option('#waferVariationDie', die['id'])
    assert p.locator('#waferVariationMaps rect[stroke-width="2"]').count() == 4
    displayed = p.locator('#waferVariationPoint span', has_text='Id, A').locator('b').inner_text()
    assert math.isclose(float(displayed), die['currentA'], rel_tol=1e-4)
    with p.expect_download() as save:
        p.click('#sheetCSV')
    rows = csv.DictReader(io.StringIO(save.value.path().read_text(encoding='utf-8-sig')))
    for row, expected in zip(rows, r['rows'], strict=True):
        assert row['id'] == expected['id']
        assert math.isclose(float(row['capacitanceF']), expected['capacitanceF'], rel_tol=1e-12)
    fixed = {**spec, 'process': {key: {**v, 'logSigma': 0} for key, v in spec['process'].items()}}
    p.fill('#waferVariation_spec', json.dumps(fixed))
    assert p.locator('#waferVariationSummary').count() == 0 and p.is_disabled('#sheetJSON')
    p.click('#sheetRun')
    assert float(p.locator('#waferVariationSummary span', has_text='σ I, A').locator('b').inner_text()) == 0
    broken = {key: value for key, value in spec.items() if key != 'process'}
    p.fill('#waferVariation_spec', json.dumps(broken))
    p.click('#sheetRun')
    assert 'process.oxideNm.nominal' in p.inner_text('#sheetError')
    assert p.locator('#waferVariationSummary').count() == 0 and p.is_disabled('#sheetCSV')
print('Wafer maps, linked die selection, exports and uniform limit passed')
