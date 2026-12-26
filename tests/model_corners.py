import csv
import io
import json
import math
from pathlib import Path
from science import studio

fixture = Path('examples/devices/model-corners.json')
spec = json.loads(fixture.read_bytes())
with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#devices')
    p.click('#modelCornersLab')
    p.set_input_files('#sheetFile', fixture)
    p.wait_for_selector('#modelCornersCoverage tbody tr')
    assert p.locator('#modelCornersCoverage tbody tr').count() == 6
    assert p.locator('#sheetResult svg').count() == 3
    with p.expect_download() as save:
        p.click('#sheetJSON')
    result = json.loads(save.value.path().read_bytes())
    assert result['conditions'] == spec and result['units']['betaAV2'] == 'A/V^2'
    assert result['covered'] == 6
    with p.expect_download() as save:
        p.click('#modelCornersSpice')
    assert save.value.suggested_filename == 'vlsi-corners-demo_v1.lib'
    assert save.value.path().read_text(encoding='ascii') == result['spice']
    with p.expect_download() as save:
        p.click('#sheetCSV')
    rows = csv.DictReader(io.StringIO(save.value.path().read_text(encoding='utf-8-sig')))
    for row, expected in zip(rows, result['rows'], strict=True):
        assert row['id'] == expected['id']
        assert math.isclose(float(row['energyJ']), expected['energyJ'], rel_tol=1e-12)
    p.fill('#modelCorners_spec', json.dumps({**spec, 'maxCorners': 1}))
    assert p.locator('#modelCornersSummary').count() == 0 and p.is_disabled('#sheetJSON')
    p.click('#sheetRun')
    assert p.locator('#modelCornersModels tbody tr').count() == 1
    assert 'Missed' in p.inner_text('#modelCornersCoverage')
    broken = {key: value for key, value in spec.items() if key != 'targets'}
    p.fill('#modelCorners_spec', json.dumps(broken))
    p.click('#sheetRun')
    assert 'targets' in p.inner_text('#sheetError')
    assert p.locator('#modelCornersSpice').count() == 0 and p.is_disabled('#sheetCSV')
print('Parametric corner coverage, missing targets and SPICE/JSON/CSV exports passed')
