"""Verify the transport UI and integrate the exported interface flux independently."""
import csv
import json
import math
from pathlib import Path
from science import studio

fixture = Path('examples/segregation/moving-stack.json')
spec = json.loads(fixture.read_bytes())
with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#transport')
    p.click('#multiSegregationLab')
    p.set_input_files('#sheetFile', fixture)
    p.wait_for_selector('#multiSegBalance[data-interfaces="2"]')
    assert '175000000000000' in p.inner_text('#multiSegBalance')
    assert '0.24' in p.inner_text('#multiSegInterfaces')
    assert '0.61' in p.inner_text('#multiSegInterfaces')
    with p.expect_download() as save:
        p.click('#sheetJSON')
    result = json.loads(save.value.path().read_bytes())
    assert result['conditions'] == spec
    assert result['units']['flux'] == 'cm^-2 s^-1'
    assert result['finalBoundariesUm'] == [0, .24, .61, 1]
    dt = spec['seconds']/spec['steps']
    flux = [0] + [math.fsum(item['flux']*dt for item in result['history'] if item['interface'] == i)
                  for i in (1, 2)] + [0]
    for i, layer in enumerate(spec['layers']):
        cells = [c for c in result['cells'] if c['layer'] == i+1]
        initial = layer['thicknessUm']*layer['initialCm3']*1e-4
        final = math.fsum((c['rightUm']-c['leftUm'])*c['concentrationCm3']*1e-4 for c in cells)
        assert math.isclose(final,initial+flux[i]-flux[i+1],rel_tol=1e-12)
    assert [r['ratio'] for r in result['history'][-2:]] == [2, .5]
    with p.expect_download() as save:
        p.click('#sheetCSV')
    with save.value.path().open(encoding='utf-8', newline='') as stream:
        rows = list(csv.DictReader(stream))
    assert len(rows) == len(result['history'])
    assert [float(row['positionUm']) for row in rows[-2:]] == [.24, .61]
    assert float(rows[-1]['flux']) == result['history'][-1]['flux']

    spec['interfaces'][0]['ratio'] = 1
    p.fill('#multiSegregation_spec',json.dumps(spec))
    assert 'Run the calculation' in p.inner_text('#multiSegPending')
    assert p.locator('#multiSegInterfaces').count() == 0 and p.is_disabled('#sheetJSON')
    p.click('#sheetRun')
    assert p.locator('#multiSegInterfaces tbody tr').first.locator('td').nth(4).inner_text() == '0'
    del spec['interfaces'][0]['ratio']
    p.fill('#multiSegregation_spec',json.dumps(spec))
    p.click('#sheetRun')
    assert p.inner_text('#sheetError') == 'interfaces.0.ratio' and p.is_disabled('#sheetJSON')

print('Multi-interface transport UI, exported flux balance and changed partition passed')
