import csv
import io
import json
import math
from pathlib import Path

from science import studio

spec = json.loads(Path('examples/devices/method-reproducibility.json').read_bytes())


def export(page, button):
    with page.expect_download() as save:
        page.click(button)
    return save.value.path().read_bytes()


with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#research')
    p.click('#methodReproducibilityLab')
    table = p.locator('#methodReproducibilityTable')
    assert table.locator('tbody tr').count() == 8 and 'nm²' in table.inner_text()
    result = json.loads(export(p, '#sheetJSON'))
    assert result['conditions'] == spec and result['totalVariance'] == 12
    data = csv.DictReader(io.StringIO(export(p, '#sheetCSV').decode('utf-8-sig')))
    for row, expected in zip(data, result['rows'], strict=True):
        assert row['component'] == expected['component'] and row['unit'] == 'nm^2'
        assert math.isclose(float(row['variance']), expected['variance'])
    changed = [{**c, 'readings': [v+2 if c['operator'] == 'B' else v for v in c['readings']]} for c in spec['cells']]
    p.fill('#methodReproducibility_spec', json.dumps({**spec, 'cells': changed}))
    assert not table.count() and p.is_disabled('#sheetJSON')
    p.click('#sheetRun')
    updated = json.loads(export(p, '#sheetJSON'))
    assert next(row for row in updated['rows'] if row['component'] == 'operator')['variance'] == 2
    p.fill('#methodReproducibility_spec', json.dumps({**spec, 'cells': changed[:-1]}))
    p.click('#sheetRun')
    assert 'All combinations' in p.inner_text('#sheetError')
    assert not table.count() and p.is_disabled('#sheetCSV')
print('Method reproducibility browser table, changed operator, independent report readers and invalid design passed')
