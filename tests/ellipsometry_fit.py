import csv
import io
import json
import math
from pathlib import Path

from science import studio

spec = json.loads(Path('examples/devices/ellipsometry-fit.json').read_bytes())


def export(page, button):
    with page.expect_download() as save:
        page.click(button)
    return save.value.path().read_bytes()


with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#research')
    p.click('#ellipsometryFitLab')
    summary = p.locator('#ellipsometryFitSummary')
    assert p.locator('#ellipsometryFitResiduals svg').count() == 2
    result = json.loads(export(p, '#sheetJSON'))
    assert result['conditions'] == spec and result['units']['cauchyB'] == 'um^2'
    assert result['wavelengthRangeNm'] == [420, 740]
    assert math.isclose(result['fit']['thicknessNm'], 120, rel_tol=1e-7)
    rows = csv.DictReader(io.StringIO(export(p, '#sheetCSV').decode('utf-8-sig')))
    for row, expected in zip(rows, result['rows'], strict=True):
        assert math.isclose(float(row['predictedPsiDeg']), expected['predictedPsiDeg'])
        assert math.isclose(float(row['residualDeltaDeg']), expected['residualDeltaDeg'], abs_tol=1e-11)
    p.fill('#ellipsometryFit_spec', json.dumps({**spec, 'thicknessNm': [45, 100]}))
    assert not summary.count() and p.is_disabled('#sheetJSON')
    p.click('#sheetRun')
    assert 'Check alternatives' in p.inner_text('#sheetResult')
    p.fill('#ellipsometryFit_spec', json.dumps({**spec, 'samples': spec['samples'][:4]}))
    p.click('#sheetRun')
    assert 'samples.angles' in p.inner_text('#sheetError')
    assert not summary.count() and p.is_disabled('#sheetCSV')
print('Ellipsometry residuals, fit export, bounds warning and validation passed')
