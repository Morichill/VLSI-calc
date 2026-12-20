import json
from science import studio

with studio() as p:
    for lang in ('ru','en','zh'):
        p.select_option('#lang',lang)
        p.click('#devices')
        p.click('#carrierPathLab')
        assert p.locator('#carrierPath_kind option').count()==20
        for i in range(20):
            p.select_option('#carrierPath_kind',str(i))
            p.click('#sheetRun')
            assert p.is_enabled('#sheetJSON'),(lang,i,p.inner_text('#sheetError'))
            assert p.locator('#sheetResult svg').count()==4
            assert p.is_visible('#carrierPath_critical')==(i==16)
            assert p.is_visible('#carrierPath_control')!=(14<=i<=16)
        p.select_option('#carrierPath_kind','0')
        p.select_option('#carrierPath_source','route')
        p.click('#sheetRun')
        assert p.is_enabled('#sheetJSON'),p.inner_text('#sheetError')
        assert 'ICECREM #' in p.inner_text('#sheetResult')
        p.set_input_files('#sheetFile',dict(name='iv.csv',mimeType='text/csv',buffer=b'0,0,0\n0,0.04,1e-6'))
        p.wait_for_function("document.querySelectorAll('#sheetResult table').length===2")
        with p.expect_download() as d:p.click('#sheetJSON')
        r=json.loads(d.value.path().read_text(encoding='utf8'))
        assert len(r['errors'])==2 and r['profile']['stage']>0
        assert len(r['paths'][0])==20
        with p.expect_download() as d:p.click('#sheetCSV')
        assert len(d.value.path().read_text(encoding='utf8').splitlines())==34
        p.fill('#carrierPath_data','0,2,0')
        p.click('#sheetRun')
        assert p.is_disabled('#sheetCSV') and p.inner_text('#sheetError')
        p.click('#close')
print('20 device sections, active route profile, reference series, CSV/JSON and RU/EN/ZH passed')
