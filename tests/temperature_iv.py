import csv
import io
import json
import math
from pathlib import Path

from science import studio

spec = json.loads(Path('examples/devices/temperature-iv.json').read_bytes())


def export(page, button):
    with page.expect_download() as save:
        page.click(button)
    return save.value.path().read_bytes()


with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#research')
    p.click('#temperatureIVLab')
    summary = p.locator('#temperatureIVSummary')
    assert summary.locator('svg').count() == 4
    result = json.loads(export(p, '#sheetJSON'))
    assert result['conditions'] == spec and result['units']['current'] == 'A'
    assert result['summary'][0]['eligible'] == 2
    assert 'Warmup' in summary.inner_text()
    rows = csv.DictReader(io.StringIO(export(p, '#sheetCSV').decode('utf-8-sig')))
    for row, expected in zip(rows, result['rows'], strict=True):
        assert row['seriesId'] == expected['seriesId'] and row['exclusion'] == expected['exclusion']
        assert math.isclose(float(row['hysteresisA']), expected['hysteresisA'], abs_tol=1e-12)
    p.fill('#temperatureIV_spec', json.dumps({**spec, 'warmupSeconds': 100}))
    assert not summary.count() and p.is_disabled('#sheetJSON')
    p.click('#sheetRun')
    assert 'No points eligible for fitting.' in summary.inner_text()
    spec['series'][0].pop('ambientK')
    p.fill('#temperatureIV_spec', json.dumps(spec))
    p.click('#sheetRun')
    assert 'series.0.ambientK' in p.inner_text('#sheetError')
    assert not summary.count() and p.is_disabled('#sheetCSV')
print('Temperature I–V browser plots, exclusions and independent JSON/CSV readers passed')
