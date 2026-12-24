"""Verify the wafer maps and independent JSON/CSV readback."""
import csv
import json
import math
from pathlib import Path
from science import studio

fixture = Path('examples/anneal/radial-budget.json')
spec = json.loads(fixture.read_bytes())
with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#transport')
    p.click('#radialAnnealLab')
    p.set_input_files('#sheetFile', fixture)
    p.wait_for_selector('#radialAnnealMaps')
    assert p.locator('#radialAnnealMaps svg').count() == 2
    assert '120' in p.inner_text('#radialAnnealMaps')
    assert '33.8366' in p.inner_text('#radialAnnealMaps')
    with p.expect_download() as save:
        p.click('#sheetJSON')
    result = json.loads(save.value.path().read_bytes())
    assert result['conditions'] == spec
    assert result['units']['radiusMm'] == 'mm' and result['units']['equivalentS'] == 's'
    assert len(result['radiusMm']) == 21
    for row, radius, temperature in zip(result['rows'], result['radiusMm'], result['temperatureMaps'][-1]['temperatureK']):
        assert row['radiusMm'] == radius
        assert row['temperatureK'] == temperature == 1100-100*(radius/100)**2
        expected = 120*math.exp(1.2/8.617333262e-5*(1/1100-1/temperature))
        assert math.isclose(row['equivalentS'], expected, rel_tol=1e-13)
    with p.expect_download() as save:
        p.click('#sheetCSV')
    with save.value.path().open(encoding='utf-8', newline='') as stream:
        rows = list(csv.DictReader(stream))
    assert float(rows[-1]['equivalentS']) == result['rows'][-1]['equivalentS']

    for row in spec['profile']:
        row['edgeK'] = row['centerK']
    p.fill('#radialAnneal_spec', json.dumps(spec))
    assert 'Run the calculation' in p.inner_text('#radialAnnealPending')
    assert p.locator('#radialAnnealMaps').count() == 0 and p.is_disabled('#sheetJSON')
    p.click('#sheetRun')
    assert '33.8366' not in p.inner_text('#radialAnnealMaps')
    assert p.locator('#sheetResult tbody tr').last.locator('td').last.inner_text() == '120'
    del spec['profile'][0]['edgeK']
    p.fill('#radialAnneal_spec', json.dumps(spec))
    p.click('#sheetRun')
    assert p.inner_text('#sheetError') == 'profile.0.edgeK' and p.is_disabled('#sheetJSON')

print('Anneal maps, analytical budget, independent exports and changed heating passed')
