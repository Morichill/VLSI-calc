import csv
import json
import math
from pathlib import Path
from science import studio

fixture = Path('examples/films/grain-texture.json')
spec = json.loads(fixture.read_bytes())
with studio() as p:
    p.select_option('#lang','en')
    p.click('#coatings')
    p.click('#grainTextureLab')
    p.set_input_files('#sheetFile',fixture)
    assert '0.668305' in p.inner_text('#grainTextureSummary')
    assert p.locator('#grainTextureMap rect').count() > 0
    with p.expect_download() as save:
        p.click('#sheetJSON')
    report = json.loads(save.value.path().read_bytes())
    assert report['conditions'] == spec and report['units']['boundaryDensityNmInv'] == 'nm^-1'
    d0,d1 = math.sqrt(1400),math.sqrt(1150)
    expected = .6*d0**3/(.6*d0**3+.4*d1**3)
    assert math.isclose(report['rows'][-1]['o100'],expected,rel_tol=1e-12)
    assert all(math.isclose(point['o100']+point['o111'],1) for point in report['rows'])
    assert math.isclose(sum(row['areaFraction'] for row in report['boundary']['pairs']),1)
    with p.expect_download() as save:
        p.click('#sheetCSV')
    with save.value.path().open(encoding='utf-8',newline='') as stream:
        rows = list(csv.DictReader(stream))
    assert math.isclose(float(rows[-1]['o100']),expected,rel_tol=1e-12)
    for row in spec['orientations']:
        row['growthNm2S'] = 0
    p.fill('#grainTexture_spec',json.dumps(spec))
    assert 'Run the calculation' in p.inner_text('#grainTexturePending')
    assert p.locator('#grainTextureSummary').count() == 0 and p.is_disabled('#sheetCSV')
    p.click('#sheetRun')
    assert '0.307692' in p.inner_text('#grainTextureSummary')
    del spec['profile'][0]['temperatureK']
    p.fill('#grainTexture_spec',json.dumps(spec))
    p.click('#sheetRun')
    assert p.inner_text('#sheetError') == 'profile.0.temperatureK' and p.is_disabled('#sheetJSON')
print('Grain size map, independent texture and boundary checks, exports and changed anneal passed')
