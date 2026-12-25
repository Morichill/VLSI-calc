import csv
import io
import json
import math
from pathlib import Path
from science import studio

fixture = Path('examples/devices/diode-feedback.json')
spec = json.loads(fixture.read_bytes())
with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#devices')
    p.click('#diodeFeedbackLab')
    assert p.is_visible('#diodeFeedbackSummary')
    p.set_input_files('#sheetFile', fixture)
    p.wait_for_selector('#diodeFeedbackPoints tbody tr')
    with p.expect_download() as save:
        p.click('#sheetJSON')
    result = json.loads(save.value.path().read_bytes())
    assert result['conditions'] == spec and result['units']['thermalResistanceKW'] == 'K/W'
    assert int(p.locator('#diodeFeedbackSummary span', has_text='Unstable').locator('b').inner_text()) > 0
    assert p.locator('#sheetResult svg circle').count() == len(result['rows'])+3
    selected = [row for row in result['rows'] if row['supplyV'] == 2]
    assert [row['state'] for row in selected] == ['stable', 'unstable', 'stable']
    assert all(abs(row['balanceK']) < 1e-8 for row in selected)
    with p.expect_download() as save:
        p.click('#sheetCSV')
    rows = csv.DictReader(io.StringIO(save.value.path().read_text(encoding='utf-8-sig')))
    for row, expected in zip(rows, result['rows'], strict=True):
        assert row['state'] == expected['state']
        assert math.isclose(float(row['temperatureK']), expected['temperatureK'], rel_tol=1e-12)
    p.fill('#diodeFeedback_spec', json.dumps({**spec, 'thermalResistanceKW': 0}))
    assert p.locator('#diodeFeedbackSummary').count() == 0 and p.is_disabled('#sheetJSON')
    assert 'new inputs' in p.inner_text('#diodeFeedbackPending')
    p.click('#sheetRun')
    assert int(p.locator('#diodeFeedbackSummary span', has_text='Unstable').locator('b').inner_text()) == 0
    assert p.locator('#diodeFeedbackPoints tbody tr').count() == spec['supplySweep']['points']
    p.fill('#diodeFeedback_spec', json.dumps({**spec, 'thermalResistanceKW': 5000}))
    p.click('#sheetRun')
    assert 'no equilibrium' in p.locator('#sheetResult [role=status]').inner_text()
    broken = {key: value for key, value in spec.items() if key != 'loadResistanceOhm'}
    p.fill('#diodeFeedback_spec', json.dumps(broken))
    p.click('#sheetRun')
    assert 'loadResistanceOhm' in p.inner_text('#sheetError')
    assert p.locator('#diodeFeedbackSummary').count() == 0 and p.is_disabled('#sheetCSV')
print('Power diode operating points, missing equilibria, exports and stale-data behavior passed')
