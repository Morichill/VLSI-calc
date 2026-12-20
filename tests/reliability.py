import json,math
from science import studio

with studio() as p:
    for lang in ('ru','en','zh'):
        p.select_option('#lang',lang)
        p.click('#nano')
        p.click('#reliabilityLab')
        assert p.locator('#reliability_mode option').count()==20
        for i in range(20):
            p.select_option('#reliability_mode',str(i))
            p.click('#sheetRun')
            assert p.is_enabled('#sheetJSON'),(i,p.inner_text('#sheetError'))
            assert p.locator('.lifePlot').count()==3
            assert p.locator('#sheetResult [role=alert]').count()>=1
        p.fill('#reliability_x2','2')
        p.fill('#reliability_x3','1.5')
        p.fill('#reliability_use','1.2')
        p.set_input_files('#sheetFile',dict(name='life.csv',mimeType='text/csv',
            buffer=b'1,10,1\n1,20,1\n1,30,0\n2,5,1\n2,10,1\n2,15,0\n3,30,0'))
        p.wait_for_selector('.lifePlot')
        with p.expect_download() as d:p.click('#sheetJSON')
        r=json.loads(d.value.path().read_text(encoding='utf8'))
        assert r['observed'] is None and not r['synthetic'] and math.isclose(r['AF'],2)
        assert not r['extrapolateUse'] and not r['extrapolate3']
        with p.expect_download() as d:p.click('#sheetCSV')
        assert len(d.value.path().read_text(encoding='utf8').splitlines())==len(r['rows'])+1
        p.fill('#reliability_data','1 10 2')
        p.click('#sheetRun')
        assert p.is_disabled('#sheetJSON') and p.inner_text('#sheetError')
        p.click('#close')
print('20 reliability modes, CSV, alerts, censored third group and exports in RU/EN/ZH passed')
