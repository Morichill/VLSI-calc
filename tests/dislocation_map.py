import csv
import io
import json
import math
from pathlib import Path

from science import studio

spec = json.loads(Path('examples/devices/dislocation-map.json').read_bytes())


def export(page, button):
    with page.expect_download() as save:
        page.click(button)
    return save.value.path().read_bytes()


with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#research')
    p.click('#dislocationMapLab')
    summary = p.locator('#dislocationMapSummary')
    assert p.locator('#dislocationContours [data-object]').count() == 3
    result = json.loads(export(p, '#sheetJSON'))
    assert result['units']['density'] == 'cm^-2'
    assert sum(row.count('1') for row in result['observedMask']) == 49
    assert math.isclose(result['densityPerCm2'], 3e8/196)
    rows = csv.DictReader(io.StringIO(export(p, '#sheetCSV').decode('utf-8-sig')))
    for row, expected in zip(rows, result['rows'], strict=True):
        assert int(row['pixels']) == expected['pixels']
        assert math.isclose(float(row['xUm']), expected['xUm'])
    p.fill('#dislocationMap_spec', json.dumps({**spec, 'threshold': 255}))
    assert not summary.count() and p.is_disabled('#sheetJSON')
    p.click('#sheetRun')
    assert not p.locator('#dislocationContours [data-object]').count() and p.is_disabled('#sheetCSV')
    spec['tiles'][0].pop('mask')
    p.fill('#dislocationMap_spec', json.dumps(spec))
    p.click('#sheetRun')
    assert 'tiles.0.mask' in p.inner_text('#sheetError')
    assert not summary.count()
print('Dislocation map contours, heat display, independent CSV/JSON checks and input changes passed')
