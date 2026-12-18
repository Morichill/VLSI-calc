"""Verify offline experiments in three languages and mobile-width CSV export."""
from sheets_lab import studio
with studio() as p:
    for lang,title in [('ru','Зонная структура'),('zh','能带结构'),('en','Band structure')]:
        p.select_option('#lang',lang)
        p.click('#devicePhysics')
        assert p.inner_text('#dialogTitle')==title
        for name in 'bands fermiLabSi poissonFV unifiedMu junctionSG trapRates impactField contactIV biasModes heatDevice'.split():
            p.click('#'+name+'Lab')
            assert p.inner_text('#dialogTitle')==p.inner_text('#'+name+'Lab')
            assert p.locator('.labMenu [aria-current=page]').count()==1
            assert p.is_enabled('#sheetJSON') and p.is_enabled('#sheetCSV'),(lang,name,p.inner_text('#sheetError'))
        p.click('#close')
    p.set_viewport_size({'width':390,'height':800})
    p.click('#devicePhysics')
    p.click('#junctionSGLab')
    with p.expect_download() as dl:p.click('#sheetCSV')
    assert len(dl.value.path().read_text(encoding='utf8').splitlines())==53
print('Ten device physics labs, three languages and small-screen CSV export passed')
