import csv
import json
import math
from pathlib import Path
from science import studio

fixture = Path('examples/devices/mos-interface.json')
spec = json.loads(fixture.read_bytes())
with studio() as p:
    p.select_option('#lang','en')
    p.click('#devices')
    p.click('#mosInterfaceLab')
    p.set_input_files('#sheetFile',fixture)
    assert '300' in p.inner_text('#mosInterfaceSummary')
    assert p.locator('#mosInterfaceResiduals tbody tr').count() == 2
    with p.expect_download() as save:
        p.click('#sheetJSON')
    result = json.loads(save.value.path().read_bytes())
    assert result['conditions'] == spec and result['units']['capacitanceFcm2'] == 'F/cm^2'
    assert math.isclose(result['oxideCapacitanceFcm2'],3.9*8.8541878128e-14/1e-6,rel_tol=1e-12)
    at_zero = [r for r in result['rows'] if r['voltageV'] == 0]
    assert at_zero[0]['capacitanceFcm2'] > at_zero[-1]['capacitanceFcm2']
    assert math.isclose(result['residuals'][-1]['residualFcm2'],1.2e-7-at_zero[0]['capacitanceFcm2'])
    with p.expect_download() as save:
        p.click('#sheetCSV')
    with save.value.path().open(encoding='utf-8',newline='') as stream:
        rows = list(csv.DictReader(stream))
    assert len(rows) == 303 and all(int(row['temperatureK']) == 300 for row in rows)
    assert math.isclose(float(rows[150]['capacitanceFcm2']),at_zero[0]['capacitanceFcm2'])
    spec['trapDensityCm2Ev'] = 0
    p.fill('#mosInterface_spec',json.dumps(spec))
    assert 'Run the calculation' in p.inner_text('#mosInterfacePending')
    assert p.locator('#mosInterfaceSummary').count() == 0 and p.is_disabled('#sheetCSV')
    p.click('#sheetRun')
    with p.expect_download() as save:
        p.click('#sheetJSON')
    no = json.loads(save.value.path().read_bytes())
    assert all(r['capacitanceFcm2'] == r['baselineFcm2'] and r['conductanceScm2'] == 0 for r in no['rows'])
    del spec['oxideNm']
    p.fill('#mosInterface_spec',json.dumps(spec))
    p.click('#sheetRun')
    assert p.inner_text('#sheetError') == 'oxideNm' and p.is_disabled('#sheetJSON')
print('MOS interface C–V, synthetic residuals, exports and changed trap density passed')
