"""Verify the CVD channel UI, thickness export and reactant balance independently."""
import csv
import json
import math
from pathlib import Path
from science import studio

fixture = Path('examples/cvd/depleted-channel.json')
spec = json.loads(fixture.read_bytes())
with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#coatings')
    p.click('#cvdDepletionLab')
    assert p.get_attribute('#sheetFile','accept') == '.json'
    p.set_input_files('#sheetFile', fixture)
    p.wait_for_selector('#cvdDepletionBalance')
    assert p.locator('#sheetResult svg').count() == 2
    displayed = p.inner_text('#cvdDepletionBalance')
    assert '0.48' in displayed and '0.176582' in displayed
    with p.expect_download() as save:
        p.click('#sheetJSON')
    result = json.loads(save.value.path().read_bytes())
    assert result['conditions'] == spec and result['units']['balance'] == 'mol/s'
    balance = result['balance']
    assert math.isclose(balance['outletMolS'],2e-6/math.e,rel_tol=1e-12)
    assert math.isclose(balance['inletMolS'],balance['outletMolS']+balance['reactedMolS'],rel_tol=1e-12)
    dx = spec['channel']['lengthM']/(len(result['rows'])-1)
    area_flow = math.fsum((a['fluxMolM2S']+b['fluxMolM2S'])*dx*.05
                          for a,b in zip(result['rows'],result['rows'][1:]))
    assert math.isclose(area_flow,balance['reactedMolS'],rel_tol=4e-5)
    with p.expect_download() as save:
        p.click('#sheetCSV')
    with save.value.path().open(encoding='utf-8', newline='') as stream:
        rows = list(csv.DictReader(stream))
    assert len(rows) == 51 and float(rows[-1]['xM']) == .5
    assert math.isclose(float(rows[-1]['thicknessNm']),48/math.e,rel_tol=1e-12)

    spec['reaction']['surfaceRefMS'] = 0
    p.fill('#cvdDepletion_spec',json.dumps(spec))
    assert 'Run the calculation' in p.inner_text('#cvdDepletionPending')
    assert p.locator('#cvdDepletionBalance').count() == 0 and p.is_disabled('#sheetJSON')
    p.click('#sheetRun')
    assert '0.176582' not in p.inner_text('#cvdDepletionBalance')
    assert p.locator('#sheetResult tbody tr').last.locator('td').nth(1).inner_text() == '0.02'
    assert p.locator('#sheetResult tbody tr').last.locator('td').last.inner_text() == '0'
    del spec['flowM3S']
    p.fill('#cvdDepletion_spec',json.dumps(spec))
    p.click('#sheetRun')
    assert p.inner_text('#sheetError') == 'flowM3S' and p.is_disabled('#sheetJSON')
print('CVD channel UI, independent CSV/JSON checks and inert control passed')
