"""Verify the moving-front sheet and reopen its layer profile independently."""
import json
import math
from pathlib import Path
from science import studio

fixture = Path('examples/carbonization/silicon-budget.json')
spec = json.loads(fixture.read_bytes())
with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#coatings')
    p.click('#carbonizeBudgetLab')
    p.set_input_files('#sheetFile', fixture)
    p.wait_for_selector('#carbonBudgetSummary')
    assert '5.53048' in p.inner_text('#carbonBudgetSummary')
    assert '5.33798' in p.inner_text('#carbonBudgetSummary')
    with p.expect_download() as save:
        p.click('#sheetJSON')
    result = json.loads(save.value.path().read_bytes())
    with p.expect_download() as save:
        p.click('#carbonProfileSave')
    profile = json.loads(save.value.path().read_bytes())
    assert result['conditions'] == spec and result['units']['dose'] == 'atoms/cm^2'
    assert profile == result['profile'] and profile['depthUnit'] == 'nm'
    carbide, silicon = profile['layers']
    assert carbide['bottomNm'] == silicon['topNm']
    h = carbide['bottomNm'] - carbide['topNm']
    remaining = silicon['bottomNm'] - silicon['topNm']
    pairs = 3.21*6.02214076e23/40.0965
    expected_time = h*(1/.18 + pairs/(1.2e15*1e7)) + h*h/.65
    assert math.isclose(expected_time,100,rel_tol=1e-12)
    assert math.isclose(h*pairs,(100-remaining)*4.995e22,rel_tol=1e-12)

    for row in spec['program']:
        row['carbonFluxCm2S'] = 0
    p.fill('#carbonizeBudget_spec', json.dumps(spec))
    assert 'Run the calculation' in p.inner_text('#carbonBudgetPending')
    assert p.locator('#carbonBudgetSummary').count() == 0 and p.is_disabled('#sheetJSON')
    p.click('#sheetRun')
    assert p.locator('#carbonBudgetProfile tbody tr').count() == 1
    assert p.locator('#carbonBudgetProfile tbody tr td').all_inner_texts() == ['Si','0','100']
    del spec['program'][0]['temperatureK']
    p.fill('#carbonizeBudget_spec', json.dumps(spec))
    p.click('#sheetRun')
    assert p.inner_text('#sheetError') == 'program.0.temperatureK' and p.is_disabled('#sheetJSON')
    p.fill('#carbonizeBudget_spec', fixture.read_text(encoding='utf-8'))
    p.click('#sheetRun')
    p.click('#carbonProfileStack')
    assert p.locator('#filmRows tbody tr').count() == 2
    assert '3C-SiC' in p.inner_text('#filmRows')
print('Si–SiC moving front, independent layer profile and no-carbon control passed')
