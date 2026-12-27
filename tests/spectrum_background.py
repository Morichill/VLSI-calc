import csv
import io
import json
import math
from pathlib import Path

from science import studio

fixture = Path('examples/devices/spectrum-background.json')
spec = json.loads(fixture.read_bytes())


def export(page, button):
    with page.expect_download() as save:
        page.click(button)
    return save.value.path().read_bytes()


with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#research')
    p.click('#spectrumBackgroundLab')
    summary = p.locator('#spectrumBackgroundSummary')
    assert '5 / 6' in summary.inner_text()
    assert p.locator('#sheetResult svg').count() == 3
    result = json.loads(export(p, '#sheetJSON'))
    assert result['conditions'] == spec and result['units']['sensitivity'] == 'A/W'
    assert math.isclose(result['rows'][2]['sensitivity'], .2)
    for row, expected in zip(csv.DictReader(io.StringIO(export(p, '#sheetCSV').decode('utf-8-sig'))),
                             result['rows'], strict=True):
        assert row['status'] == expected['status']
        for key in ('nm', 'workingRate', 'netWorking', 'netReference', 'sensitivity'):
            if expected[key] is None:
                assert row[key] == ''
            else:
                assert math.isclose(float(row[key]), expected[key], rel_tol=1e-12)
    p.fill('#spectrumBackground_spec', json.dumps({**spec, 'working': spec['dark']}))
    assert p.is_disabled('#sheetJSON') and not summary.count()
    p.click('#sheetRun')
    zero = json.loads(export(p, '#sheetJSON'))
    assert all(row['sensitivity'] == 0 for row in zero['rows'])
    p.fill('#spectrumBackground_spec', json.dumps({**spec, 'referenceFloor': 101}))
    p.click('#sheetRun')
    assert 'No points' in p.inner_text('#spectrumBackgroundCorrected')
    p.fill('#spectrumBackground_spec', json.dumps({**spec, 'dark': {'samples': spec['dark']['samples']}}))
    p.click('#sheetRun')
    assert 'dark.exposureSeconds' in p.inner_text('#sheetError')
    assert p.is_disabled('#sheetCSV') and not summary.count()
print('Spectral graphs, external JSON and CSV read, dark cancellation and invalid input passed')
