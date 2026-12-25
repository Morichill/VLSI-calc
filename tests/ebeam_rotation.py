import csv
import json
import math
from pathlib import Path
from science import studio

fixture = Path('examples/pvd/ebeam-rotation.json')
spec = json.loads(fixture.read_bytes())
with studio() as p:
    p.select_option('#lang','en')
    p.click('#coatings')
    p.click('#ebeamRotationLab')
    p.set_input_files('#sheetFile',fixture)
    assert 'Turns 2' in p.inner_text('#ebeamRotationSummary')
    assert p.locator('#sheetResult svg').count() == 1
    with p.expect_download() as save:
        p.click('#sheetJSON')
    result = json.loads(save.value.path().read_bytes())
    assert result['conditions'] == spec and result['units']['rotatingNm'] == 'nm'
    assert math.isclose(result['rows'][20]['rotatingNm'],3*60000*30**3/(2*math.pi*964**2.5))
    with p.expect_download() as save:
        p.click('#ebeamTurnsCSV')
    with save.value.path().open(encoding='utf-8',newline='') as stream:
        history = list(csv.DictReader(stream))
    assert float(history[-1]['turns']) == 2 and float(history[-1]['toS']) == 60
    expected = 0
    for row in history:
        a = math.radians(float(row['angleDeg']))
        x,y = 20*math.cos(a),20*math.sin(a)
        if math.hypot((2*x+8)/3-3,2*y/3) <= 14:
            expected += 3000*30**3/(2*math.pi*((x-8)**2+y*y+900)**2.5)*(
                float(row['toS'])-float(row['fromS']))
    assert math.isclose(expected,result['rows'][-1]['rotatingNm'],rel_tol=1e-12)
    spec['holder']['rpm'] = 0
    p.fill('#ebeamRotation_spec',json.dumps(spec))
    assert 'Run the calculation' in p.inner_text('#ebeamRotationPending')
    assert p.locator('#ebeamRotationSummary').count() == 0 and p.is_disabled('#sheetCSV')
    p.click('#sheetRun')
    assert 'max |Δh|, nm 0' in p.inner_text('#ebeamRotationSummary')
    del spec['mask']['shape']
    p.fill('#ebeamRotation_spec',json.dumps(spec))
    p.click('#sheetRun')
    assert p.inner_text('#sheetError') == 'mask.shape' and p.is_disabled('#sheetCSV')
print('E-beam comparison, independent trajectory integral and change of rotation passed')
