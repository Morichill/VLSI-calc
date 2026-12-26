import csv
import io
import json
import math
from pathlib import Path

from science import studio

fixture = Path('examples/devices/wafer-registration.json')
spec = json.loads(fixture.read_bytes())


def export(page, button):
    with page.expect_download() as save:
        page.click(button)
    return save.value.path().read_bytes()


with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#research')
    p.click('#waferRegistrationLab')
    summary = p.locator('#waferRegistrationSummary')
    table = p.locator('#waferRegistrationRows tbody tr')
    assert '6 / 7' in summary.inner_text()
    assert table.count() == 7 and 'Excluded' in table.last.inner_text()
    assert p.locator('#waferRegistrationResiduals svg').count() == 1
    p.set_input_files('#sheetFile', fixture)
    result = json.loads(export(p, '#sheetJSON'))
    assert result['conditions'] == spec and result['units']['coordinates'] == 'mm'
    assert math.isclose(result['transform']['rotationDeg'], 12)
    matrix, translation = (result['transform'][key] for key in ('matrix', 'translation'))
    for row, expected in zip(csv.DictReader(io.StringIO(export(p, '#sheetCSV').decode('utf-8-sig'))),
                             result['rows'], strict=True):
        x, y = float(row['sourceX']), float(row['sourceY'])
        assert row['id'] == expected['id']
        assert math.isclose(matrix[0][0]*x + matrix[0][1]*y + translation[0], float(row['alignedX']), abs_tol=1e-11)
        assert math.isclose(matrix[1][0]*x + matrix[1][1]*y + translation[1], float(row['alignedY']), abs_tol=1e-11)
        assert math.isclose(float(row['residual']), expected['residual'], abs_tol=1e-11)
    p.fill('#waferRegistration_spec', json.dumps({**spec, 'sourceAxes': 'x-right-y-up'}))
    assert not table.count() and p.is_disabled('#sheetJSON')
    p.click('#sheetRun')
    assert 'No consistent majority' in p.inner_text('#sheetError')
    assert p.is_disabled('#sheetCSV')
    p.fill('#waferRegistration_spec', json.dumps({k: v for k, v in spec.items() if k != 'tolerance'}))
    p.click('#sheetRun')
    assert 'tolerance' in p.inner_text('#sheetError')
print('Wafer registration UI, residuals, clean-profile example and independent transform export passed')
