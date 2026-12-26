import csv
import io
import json
import math
from pathlib import Path

from science import studio

fixture = Path('examples/devices/timed-optimization.json')
spec = json.loads(fixture.read_bytes())


def export(page, button):
    with page.expect_download() as save:
        page.click(button)
    return save.value.path().read_bytes()


def open_lab(page):
    page.select_option('#lang', 'en')
    page.click('#research')
    page.click('#timedOptimizationLab')


with studio() as p:
    open_lab(p)
    summary = p.locator('#timedOptimizationSummary')
    assert 'Run evaluation budget exhausted' in summary.inner_text()
    initial = export(p, '#sheetJSON')
    result = json.loads(initial)
    assert 'input' not in result
    state = result['resume']['checkpoint']['state']
    assert state['evaluations'] == 16 and state['best']['evaluation'] == 8
    assert result['resume']['checkpoint']['problem'] == spec['problem']
    assert result['units']['objective'] == 'percent'
    assert math.isclose(float(summary.locator('span', has_text='Best result').locator('b').inner_text()),
                        state['best']['value'], rel_tol=1e-5)
    row, = csv.DictReader(io.StringIO(export(p, '#sheetCSV').decode('utf-8-sig')))
    assert math.isclose(float(row['recipe_dose_scale']), state['best']['recipe'][0], rel_tol=1e-12)
    p.click('#timedOptimizationResume')
    assert int(summary.locator('span', has_text='Total evaluations').locator('b').inner_text()) == 32
    p.click('#timedOptimizationResume')
    assert 'Total evaluation limit reached' in summary.inner_text()
    assert p.is_disabled('#timedOptimizationResume')
    resumed = json.loads(export(p, '#sheetJSON'))
    p.fill('#timedOptimization_spec', json.dumps(spec))
    p.fill('#timedOptimization_slice', '48')
    p.click('#sheetRun')
    uninterrupted = json.loads(export(p, '#sheetJSON'))
    assert resumed['resume'] == uninterrupted['resume']
    p.fill('#timedOptimization_spec', json.dumps({**spec, 'stop': {'maxEvaluations': 3000, 'target': None}}))
    p.fill('#timedOptimization_slice', '3000')
    p.click('#sheetRun')
    summary.get_by_text('Total evaluation limit reached').wait_for()
    p.fill('#timedOptimization_spec', json.dumps({**spec, 'operation': 'invalid'}))
    assert summary.count() == 0 and p.is_disabled('#sheetJSON')
    p.click('#sheetRun')
    assert 'operation' in p.inner_text('#sheetError')
    assert p.is_disabled('#sheetCSV')

with studio() as p:
    open_lab(p)
    p.fill('#timedOptimization_slice', '32')
    p.set_input_files('#sheetFile', {'name': 'checkpoint.json', 'mimeType': 'application/json', 'buffer': initial})
    p.get_by_text('Total evaluation limit reached', exact=True).wait_for()
    imported = json.loads(export(p, '#sheetJSON'))
    assert imported['resume'] == uninterrupted['resume']
    assert imported['operation'] == 'continue' and imported['evaluationsThisRun'] == 32
print('Timed search UI, worker, pause and resume, fresh-profile JSON and CSV passed')
