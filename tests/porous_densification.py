import csv
import json
import math
from pathlib import Path
from science import studio

fixture = Path('examples/films/porous-anneal.json')
spec = json.loads(fixture.read_bytes())
with studio() as p:
    p.select_option('#lang','en')
    p.click('#coatings')
    p.click('#porousDensificationLab')
    p.set_input_files('#sheetFile',fixture)
    assert 'h, nm 75' in p.inner_text('#densificationSummary')
    assert p.locator('#sheetResult svg').count() == 2
    with p.expect_download() as save:
        p.click('#densificationLayer')
    report = json.loads(save.value.path().read_bytes())
    assert report['conditions'] == spec and report['units']['thicknessNm'] == 'nm'
    assert report['calibration'] == {'minK':900,'maxK':1100,'extrapolated':False}
    phi = .4*math.exp(-spec['kinetics']['rateRefS']*60)
    assert math.isclose(report['layer']['porosity'],phi)
    assert math.isclose(report['layer']['thicknessNm'],60/(1-phi))
    with p.expect_download() as save:
        p.click('#sheetCSV')
    with save.value.path().open(encoding='utf-8',newline='') as stream:
        rows = list(csv.DictReader(stream))
    assert all(math.isclose(float(row['massPerInitialAreaGcm2']),2.2*60e-7) for row in rows)
    spec['initialPorosity'] = 0
    p.fill('#porousDensification_spec', json.dumps(spec))
    assert 'Run the calculation' in p.inner_text('#densificationPending')
    assert p.locator('#densificationSummary').count() == 0 and p.is_disabled('#sheetCSV')
    p.click('#sheetRun')
    assert 'h, nm 100' in p.inner_text('#densificationSummary')
    del spec['boundary']
    p.fill('#porousDensification_spec', json.dumps(spec))
    p.click('#sheetRun')
    assert p.inner_text('#sheetError') == 'boundary' and p.is_disabled('#sheetCSV')
print('Densification charts, independent exports, changed porosity and invalidation passed')
