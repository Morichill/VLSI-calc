import csv
import io
import json
import math
from pathlib import Path

from science import studio

spec = json.loads(Path('examples/devices/afm-roughness.json').read_bytes())


def export(page, button):
    with page.expect_download() as save:
        page.click(button)
    return save.value.path().read_bytes()


with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#research')
    p.click('#afmRoughnessLab')
    summary = p.locator('#afmRoughnessSummary')
    assert p.locator('#afmCorrectedMap').is_visible()
    result = json.loads(export(p, '#sheetJSON'))
    assert result['conditions'] == spec and result['units']['frequency'] == 'um^-1'
    assert math.isclose(result['rmsNm'], 1) and math.isclose(result['dominantPeriodUm'], 1)
    p.fill('#afmRoughness_spec', json.dumps({**spec, 'mask': ['01111111', *spec['mask'][1:]]}))
    assert not summary.count() and p.is_disabled('#sheetJSON')
    p.click('#sheetRun')
    updated = json.loads(export(p, '#sheetJSON'))
    assert updated['validPixels'] == 31 and updated['observedMask'][0] == '01111111'
    rows = list(csv.DictReader(io.StringIO(export(p, '#sheetCSV').decode('utf-8-sig'))))
    assert rows[0]['correctedNm'] == ''
    for row, expected in zip(rows[1:], updated['rows'][1:], strict=True):
        assert math.isclose(float(row['correctedNm']), expected['correctedNm'], abs_tol=1e-10)
    p.fill('#afmRoughness_spec', json.dumps({**spec, 'mask': ['10000000']*4}))
    p.click('#sheetRun')
    assert 'non-collinear' in p.inner_text('#sheetError')
    assert not summary.count() and p.is_disabled('#sheetCSV')
print('AFM browser map, metrics, mask change and independent JSON/CSV readers passed')
