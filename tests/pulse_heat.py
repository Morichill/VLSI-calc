import json,math
from science import studio

with studio() as p:
    for lang in ('ru','en','zh'):
        p.select_option('#lang',lang)
        p.click('#devicePhysics')
        p.click('#pulseHeatLab')
        assert p.locator('#pulseHeat_mode option').count()==20
        for i in range(20):
            p.select_option('#pulseHeat_mode',str(i))
            p.click('#sheetRun')
            assert p.is_enabled('#sheetJSON'),(i,p.inner_text('#sheetError'))
            assert p.locator('#sheetResult svg').count()==4
        p.select_option('#pulseHeat_mode','0')
        p.set_input_files('#sheetFile',dict(name='cool.csv',mimeType='text/csv',
            buffer=b'0,310\n1,305\n2,300'))
        p.wait_for_selector('#sheetResult svg:nth-of-type(5)')
        with p.expect_download() as d:p.click('#sheetJSON')
        r=json.loads(d.value.path().read_text(encoding='utf8'))
        assert 1<r['observed']<2 and r['balance']<1e-8
        assert len(r['periods'])==3 and len(r['hot']['profile'])==16
        with p.expect_download() as d:p.click('#sheetCSV')
        assert len(d.value.path().read_text(encoding='utf8').splitlines())==len(r['rows'])+1
        p.fill('#pulseHeat_data','350 0.4')
        p.click('#sheetRun')
        assert p.is_disabled('#sheetJSON') and p.inner_text('#sheetError')
        p.click('#close')
print('20 thermal devices, pulses, Foster and CSV in RU/EN/ZH passed')
