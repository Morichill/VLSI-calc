import csv
import io
import json
import math
from pathlib import Path
from science import studio

fixture = Path('examples/devices/likelihood-profile.json')
spec = json.loads(fixture.read_bytes())
with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#research')
    p.click('#likelihoodProfileLab')
    p.set_input_files('#sheetFile', fixture)
    p.wait_for_selector('#likelihoodProfileInterval tbody tr')
    assert p.locator('#sheetResult svg').count() == 1
    with p.expect_download() as save:
        p.click('#sheetJSON')
    r = json.loads(save.value.path().read_bytes())
    assert r['conditions'] == spec and r['units']['targetValue'] == 'eV'
    assert math.isclose(r['best']['targetValue'], .82)
    assert all(v['status'] == 'threshold' for v in r['interval'].values())
    assert math.isclose((r['interval']['upper']['value']+r['interval']['lower']['value'])/2, .82)
    assert 'Threshold reached' in p.inner_text('#likelihoodProfileInterval')
    with p.expect_download() as save:
        p.click('#sheetCSV')
    rows = csv.DictReader(io.StringIO(save.value.path().read_text(encoding='utf-8-sig')))
    for row, expected in zip(rows, r['rows'], strict=True):
        assert row['converged'] == 'true'
        assert math.isclose(float(row['delta']), expected['delta'], rel_tol=1e-12)
        assert row['activeBounds'] == expected['activeBounds']
    cap = (.82+r['interval']['upper']['value'])/2
    limited = {**spec, 'activationEv': {**spec['activationEv'], 'max': cap}, 'grid': {**spec['grid'], 'max': cap}}
    p.fill('#likelihoodProfile_spec', json.dumps(limited))
    assert p.locator('#likelihoodProfileSummary').count() == 0 and p.is_disabled('#sheetJSON')
    p.click('#sheetRun')
    assert 'Parameter bound reached' in p.inner_text('#likelihoodProfileInterval')
    assert 'activationEv:max' in p.inner_text('#likelihoodProfileBounds')
    broken = {key: value for key, value in spec.items() if key != 'target'}
    p.fill('#likelihoodProfile_spec', json.dumps(broken))
    p.click('#sheetRun')
    assert 'target.kind' in p.inner_text('#sheetError')
    assert p.locator('#likelihoodProfileSummary').count() == 0 and p.is_disabled('#sheetCSV')
print('Likelihood plot, truncated interval, profile exports and stale-data behavior passed')
