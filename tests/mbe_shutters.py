"""Verify layer composition and the time journal from the normal MBE sheet."""
import csv
import json
import math
from pathlib import Path
from science import studio

fixture = Path('examples/mbe/shutter-switch.json')
spec = json.loads(fixture.read_bytes())
with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#coatings')
    p.click('#mbeShuttersLab')
    assert p.get_attribute('#sheetFile','accept') == '.json'
    p.set_input_files('#sheetFile', fixture)
    p.wait_for_selector('#mbeShutterInterfaces tbody')
    assert '0.85' in p.inner_text('#mbeShutterLayers')
    assert p.locator('#mbeShutterInterfaces tbody tr').first.locator('td').all_inner_texts() == ['2','1','0']
    with p.expect_download() as save:
        p.click('#sheetJSON')
    result = json.loads(save.value.path().read_bytes())
    assert result['conditions'] == spec and result['units']['dose'] == 'ML'
    for row in result['layers']:
        steps = [v for v in result['history'] if v['layer'] == row['layer']]
        for specie in ('Si','Ge'):
            total = math.fsum(s['actual'+specie+'MlS']*(s['endS']-s['startS']) for s in steps)
            assert math.isclose(total,row['actual'+specie],rel_tol=1e-12)
    assert math.isclose(result['layers'][0]['actualSi'],1.8-.1*(1-math.exp(-18)),rel_tol=1e-12)
    with p.expect_download() as save:
        p.click('#sheetCSV')
    with save.value.path().open(encoding='utf-8', newline='') as stream:
        rows = list(csv.DictReader(stream))
    assert len(rows) == len(result['history'])
    assert float(rows[-1]['endS']) == 5

    for source in spec['sources'].values():
        source.update(delayS=0,responseS=0)
    p.fill('#mbeShutters_spec',json.dumps(spec))
    assert 'Run the calculation' in p.inner_text('#mbeShuttersPending')
    assert p.locator('#mbeShutterLayers').count() == 0 and p.is_disabled('#sheetJSON')
    p.click('#sheetRun')
    assert p.locator('#mbeShutterInterfaces tbody tr').first.locator('td').all_inner_texts() == ['2','1','1']
    assert '0.85' not in p.inner_text('#mbeShutterLayers')
    del spec['sources']['Ge']['delayS']
    p.fill('#mbeShutters_spec',json.dumps(spec))
    p.click('#sheetRun')
    assert p.inner_text('#sheetError') == 'sources.Ge.delayS' and p.is_disabled('#sheetJSON')

print('Shutter UI, nominal and delivered composition, exports and changed delay passed')
