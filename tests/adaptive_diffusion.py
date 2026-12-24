"""Use the ordinary transport sheet and integrate the exported grids independently."""
import json
import math
from pathlib import Path
from science import studio

fixture = Path('examples/diffusion/closed-boron.json')
with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#transport')
    p.click('#adaptiveDiffusionLab')
    p.set_input_files('#sheetFile', fixture)
    p.wait_for_selector('#adaptiveBalance[data-after="12"]')
    assert '176500000000000' in p.inner_text('#adaptiveBalance')
    assert p.locator('#sheetResult svg').count() == 2
    with p.expect_download() as save:
        p.click('#sheetJSON')
    report = json.loads(save.value.path().read_bytes())
    assert report['units']['dose'] == 'cm^-2'
    assert report['conditions']['layers'] == json.loads(fixture.read_bytes())['layers']
    exact = 1.765e14
    for key in ('before', 'after'):
        mesh = report[key]['cells']
        for field in ('initialCm3', 'finalCm3'):
            dose = math.fsum((c['rightUm']-c['leftUm'])*c[field]*1e-4 for c in mesh)
            assert math.isclose(dose, exact, rel_tol=1e-12)
    changed = json.loads(fixture.read_bytes())
    changed['tolerance'] = .01
    p.fill('#adaptiveDiffusion_spec',json.dumps(changed))
    assert 'Run the calculation' in p.inner_text('#adaptivePending')
    assert p.locator('#adaptiveBalance').count() == 0 and p.is_disabled('#sheetJSON')
    p.click('#sheetRun')
    assert int(p.get_attribute('#adaptiveBalance','data-after')) > 12
    assert '176500000000000' in p.inner_text('#adaptiveBalance')
    del changed['species']
    p.fill('#adaptiveDiffusion_spec',json.dumps(changed))
    p.click('#sheetRun')
    assert p.inner_text('#sheetError') == 'species' and p.is_disabled('#sheetJSON')

print('Adaptive diffusion sheet, stale results, tighter tolerance and independent export passed')
