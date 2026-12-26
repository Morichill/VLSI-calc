import csv
import io
import json
import math
from pathlib import Path

from science import studio

fixture = Path('examples/devices/calibration-transfer.json')
spec = json.loads(fixture.read_bytes())


def export(page, button):
    with page.expect_download() as save:
        page.click(button)
    return save.value.path().read_bytes()


with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#research')
    p.click('#calibrationTransferLab')
    summary = p.locator('#calibrationTransferSummary')
    folds = p.locator('#calibrationTransferFolds tbody tr')
    assert folds.count() == 3 and folds.first.locator('td').first.inner_text() == 'A'
    assert summary.locator('span', has_text='External RMSE').locator('b').inner_text() == '3'
    p.set_input_files('#sheetFile', fixture)
    result = json.loads(export(p, '#sheetJSON'))
    assert result['conditions'] == spec and result['units']['rmse'] == 'nm'
    assert not set(result['trainingSamples']) & set(result['externalSamples'])
    assert math.isclose(result['summaries'][0]['rmse'], math.sqrt(2/3))
    for row, expected in zip(csv.DictReader(io.StringIO(export(p, '#sheetCSV').decode('utf-8-sig'))),
                             result['rows'], strict=True):
        assert row['sample'] == expected['sample'] and row['split'] == expected['split']
        assert row['source'] == expected['source'] and row['mode'] == expected['mode']
        assert math.isclose(float(row['predicted']), expected['predicted'], rel_tol=1e-12)
        assert math.isclose(float(row['residual']), expected['residual'], abs_tol=1e-12)
    assert p.locator('#calibrationTransferStrata').get_by_text('Exceeded').count() == 3
    change = {**spec, 'groupBy': 'source', 'maxRmse': 4}
    p.fill('#calibrationTransfer_spec', json.dumps(change))
    assert not summary.count() and p.is_disabled('#sheetJSON')
    p.click('#sheetRun')
    assert folds.first.locator('td').first.inner_text() == 'Line_A'
    assert p.locator('#calibrationTransferStrata').get_by_text('Exceeded').count() == 0
    change['external'][0]['sample'] = 'A1'
    p.fill('#calibrationTransfer_spec', json.dumps(change))
    p.click('#sheetRun')
    assert 'external.0.sample' in p.inner_text('#sheetError')
    assert not folds.count() and p.is_disabled('#sheetCSV')
print('Calibration transfer UI, splits, fresh-profile example, invalid sample and exchange passed')
