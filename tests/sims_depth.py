import csv
import io
import json
import math
from pathlib import Path

from science import studio

spec = json.loads(Path('examples/devices/sims-depth.json').read_bytes())


def export(page, button):
    with page.expect_download() as save:
        page.click(button)
    return save.value.path().read_bytes()


with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#research')
    p.click('#simsDepthLab')
    summary = p.locator('#simsDepthSummary')
    assert p.locator('#simsDepthPlot polyline').count() == 2
    result = json.loads(export(p, '#sheetJSON'))
    assert result['conditions'] == spec and result['units']['depth'] == 'nm'
    assert result['rows'][20]['truePerCm3'] == 1e18
    norm = sum(math.exp(-i*i/8) for i in range(-8, 9))
    assert math.isclose(result['rows'][20]['expectedPerCm3'], 1e18/norm)
    rows = csv.DictReader(io.StringIO(export(p, '#sheetCSV').decode('utf-8-sig')))
    for row, expected in zip(rows, result['rows'], strict=True):
        for key in ('depthNm', 'timeSeconds', 'truePerCm3', 'expectedPerCm3'):
            assert math.isclose(float(row[key]), expected[key], rel_tol=1e-12)
    p.fill('#simsDepth_spec', json.dumps({**spec, 'sigmaNm': 0}))
    assert not summary.count() and p.is_disabled('#sheetJSON')
    p.click('#sheetRun')
    changed = json.loads(export(p, '#sheetJSON'))
    assert all(row['truePerCm3'] == row['expectedPerCm3'] for row in changed['rows'])
    p.fill('#simsDepth_spec', json.dumps({**spec, 'anchors': [[1, 0], [40, 40]]}))
    p.click('#sheetRun')
    assert 'profile.coverage' in p.inner_text('#sheetError')
    assert p.is_disabled('#sheetCSV') and not summary.count()
print('SIMS depth graph, independent JSON and CSV readers, resolution change and validation passed')
