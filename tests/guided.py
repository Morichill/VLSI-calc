from science import studio
from pathlib import Path
import json, math
with studio() as p:
    p.click('#course')
    p.click('#guidedLab')
    def export():
        assert p.is_enabled('#sheetJSON'),p.inner_text('#sheetError')
        with p.expect_download() as dl:p.click('#sheetJSON')
        return json.loads(dl.value.path().read_text(encoding='utf8'))
    assert p.is_disabled('#sheetJSON') and not p.is_visible('#guided_v')
    p.fill('#guided_prediction','0,00002')
    p.click('#sheetRun')
    r=export()
    assert math.isclose(r['answer'],.2) and r['forecast']==.00002
    s=p.evaluate('projectState()')
    assert s['routes'][s['active']]['course']['lesson']['step']==3
    p.click('#goBack')
    assert p.locator('#guided_prediction').evaluate('e=>e===document.activeElement')
    p.click('#guidedLab')
    assert export()['answer']==r['answer']
    p.select_option('#guided_task','drift')
    assert p.is_visible('#guided_v') and not p.is_visible('#guided_D') and p.is_disabled('#sheetJSON')
    p.fill('#guided_prediction','1000')
    p.click('#sheetRun')
    assert export()['answer']==1000
print('guided passed')
