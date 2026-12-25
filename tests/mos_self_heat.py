import csv
import io
import json
import math
from pathlib import Path
from science import studio

fixture = Path('examples/devices/mos-self-heat.json')
spec = json.loads(fixture.read_bytes())
with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#devices')
    p.click('#mosSelfHeatLab')
    assert p.is_visible('#mosSelfHeatSummary')
    p.set_input_files('#sheetFile', fixture)
    p.wait_for_selector('#mosSelfHeatMap rect[data-status="limit"]')
    with p.expect_download() as save:
        p.click('#sheetJSON')
    result = json.loads(save.value.path().read_bytes())
    assert result['conditions'] == spec and result['units']['impedanceKW'] == 'K/W'
    assert p.locator('#mosSelfHeatMap rect').count() == spec['gate']['points']*spec['drain']['points']
    over = sum(row['status'] == 'limit' for line in result['grid'] for row in line)
    assert over == p.locator('#mosSelfHeatMap rect[data-status="limit"]').count()
    assert int(p.locator('#mosSelfHeatSummary span', has_text='Above limit').locator('b').inner_text()) == over
    with p.expect_download() as save:
        p.click('#mosSelfHeatSpice')
    assert save.value.suggested_filename == 'vlsi-mos-heat.cir'
    assert save.value.path().read_text(encoding='ascii') == result['spice']
    with p.expect_download() as save:
        p.click('#sheetCSV')
    rows = csv.DictReader(io.StringIO(save.value.path().read_text(encoding='utf-8-sig')))
    for row, expected in zip(rows, result['rows'], strict=True):
        assert row['status'] == expected['status']
        assert math.isclose(float(row['coldA']), expected['coldA'], rel_tol=1e-12)
    p.fill('#mosSelfHeat_spec', json.dumps({**spec, 'heatingEnabled': False}))
    assert p.locator('#mosSelfHeatMap').count() == 0 and p.is_disabled('#sheetJSON')
    assert p.locator('#mosSelfHeatSpice').count() == 0
    p.click('#sheetRun')
    assert p.locator('#mosSelfHeatMap rect[data-status="limit"]').count() == 0
    assert float(p.locator('#mosSelfHeatSummary span', has_text='Tj, K').locator('b').inner_text()) == 300
    broken = {key: value for key, value in spec.items() if key != 'mobilityExponent'}
    p.fill('#mosSelfHeat_spec', json.dumps(broken))
    p.click('#sheetRun')
    assert 'mobilityExponent' in p.inner_text('#sheetError')
    assert p.locator('#mosSelfHeatSummary').count() == 0 and p.is_disabled('#sheetCSV')
print('MOS self-heating applicability map, cold limit and SPICE/JSON/CSV exports passed')
