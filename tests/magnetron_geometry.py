import csv
import json
import math
from pathlib import Path
from science import studio

fixture = Path('examples/pvd/magnetron-trench.json')
spec = json.loads(fixture.read_bytes())
with studio() as p:
    p.select_option('#lang','en')
    p.click('#coatings')
    p.click('#magnetronGeometryLab')
    p.set_input_files('#sheetFile',fixture)
    assert p.locator('#magnetronMaps svg').count() == 3
    with p.expect_download() as save:
        p.click('#sheetJSON')
    report = json.loads(save.value.path().read_bytes())
    assert report['conditions'] == spec and report['units']['thicknessNm'] == 'nm'
    assert math.isclose(report['referenceNm'],60000/(math.pi*544),rel_tol=.001)
    p.select_option('#magnetronSurface','left')
    with p.expect_download() as save:
        p.click('#sheetCSV')
    with save.value.path().open(encoding='utf-8',newline='') as stream:
        rows = list(csv.DictReader(stream))
    assert len(rows) == 289 and all(row['surface'] == 'left' for row in rows)
    assert math.isclose(float(rows[-1]['coverage']),float(rows[-1]['thicknessNm'])/report['referenceNm'])
    assert float(rows[-1]['thicknessNm']) == report['surfaces']['left'][-1]['thicknessNm']
    spec['target']['xMm'] = 4
    p.fill('#magnetronGeometry_spec',json.dumps(spec))
    assert 'Run the calculation' in p.inner_text('#magnetronPending')
    assert p.locator('#magnetronMaps').count() == 0 and p.is_disabled('#sheetCSV')
    p.click('#sheetRun')
    with p.expect_download() as save:
        p.click('#sheetJSON')
    shifted = json.loads(save.value.path().read_bytes())['surfaces']
    assert abs(shifted['left'][-1]['thicknessNm']-shifted['right'][-1]['thicknessNm']) > 1
    del spec['target']['radiusMm']
    p.fill('#magnetronGeometry_spec',json.dumps(spec))
    p.click('#sheetRun')
    assert p.inner_text('#sheetError') == 'target.radiusMm' and p.is_disabled('#sheetCSV')
print('Magnetron maps, selected-surface CSV, changed geometry and empty results passed')
