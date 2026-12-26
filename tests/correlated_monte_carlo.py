import csv
import io
import json
import math
from pathlib import Path
from science import studio

fixture = Path('examples/devices/correlated-monte-carlo.json')
spec = json.loads(fixture.read_bytes())
with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#research')
    p.click('#correlatedMonteCarloLab')
    p.set_input_files('#sheetFile', fixture)
    p.wait_for_selector('#correlatedMonteCarloAchieved tbody tr')
    assert p.locator('#correlatedMonteCarloAchieved tbody tr').count() == 3
    with p.expect_download() as save:
        p.click('#sheetJSON')
    r = json.loads(save.value.path().read_bytes())
    assert r['conditions'] == spec and r['generator']['seed'] == 2026
    assert r['generator']['id'] == 'VLSI-LCG32-BoxMuller-normal-lognormal/1'
    assert r['axes'][1]['unit'] == 'ohm'
    cells = p.locator('#correlatedMonteCarloAchieved tbody tr').first.locator('td')
    assert math.isclose(float(cells.nth(2).inner_text()), r['achievedCorrelation'][0][1], rel_tol=1e-6)
    with p.expect_download() as save:
        p.click('#sheetCSV')
    rows = csv.DictReader(io.StringIO(save.value.path().read_text(encoding='utf-8-sig')))
    for row, expected in zip(rows, r['rows'], strict=True):
        assert int(row['sample']) == expected['sample']
        assert math.isclose(float(row['value_resistance']), expected['value_resistance'], rel_tol=1e-12)
    p.fill('#correlatedMonteCarlo_spec', json.dumps({**spec, 'seed': 17}))
    assert p.locator('#correlatedMonteCarloSummary').count() == 0 and p.is_disabled('#sheetJSON')
    p.click('#sheetRun')
    with p.expect_download() as save:
        p.click('#sheetJSON')
    reseeded = json.loads(save.value.path().read_bytes())
    assert reseeded['generator']['seed'] == 17 and reseeded['rows'][0] != r['rows'][0]
    invalid = {**spec, 'covariance': [[1, .8, .8], [.8, 1, -.8], [.8, -.8, 1]]}
    p.fill('#correlatedMonteCarlo_spec', json.dumps(invalid))
    p.click('#sheetRun')
    assert 'positive semidefinite' in p.inner_text('#sheetError')
    assert p.locator('#correlatedMonteCarloSummary').count() == 0 and p.is_disabled('#sheetCSV')
print('Correlation tables, sampled export, changed seed, and covariance error handling passed')
