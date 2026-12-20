import json,math
from science import studio

with studio() as p:
    for lang in ('ru','en','zh'):
        p.select_option('#lang',lang)
        p.click('#research')
        p.click('#inverseLab')
        assert p.locator('#inverse_mode option').count()==20
        for i in range(20):
            p.select_option('#inverse_mode',str(i))
            p.click('#sheetRun')
            assert p.is_enabled('#sheetJSON'),(i,p.inner_text('#sheetError'))
            assert p.locator('#sheetResult svg').count()==3
        p.select_option('#inverse_mode','5')
        p.set_input_files('#sheetFile',dict(name='growth.csv',mimeType='text/csv',buffer=b'1,2,1\n2,3,1\n3,4,1'))
        p.wait_for_selector('#sheetJSON:enabled')
        with p.expect_download() as d:p.click('#sheetJSON')
        r=json.loads(d.value.path().read_text(encoding='utf8'))
        assert r['truth'] is None and math.isclose(r['parameter'],1) and math.isclose(r['B'],1)
        with p.expect_download() as d:p.click('#sheetCSV')
        assert len(d.value.path().read_text(encoding='utf8').splitlines())==4
        p.fill('#inverse_data','2 1 1\n2 2 1\n2 3 1')
        p.click('#sheetRun')
        assert p.is_enabled('#sheetJSON') and p.locator('#sheetResult [role=alert]').count()==1
        p.select_option('#inverse_background','fixed')
        p.fill('#inverse_fixed','0')
        p.click('#sheetRun')
        assert p.is_enabled('#sheetJSON') and not p.locator('#sheetResult [role=alert]').count()
        p.fill('#inverse_data','1 2 -1')
        p.click('#sheetRun')
        assert p.is_disabled('#sheetJSON') and p.inner_text('#sheetError')
        p.click('#close')
print('20 inverse models, CSV, fixed background and identifiability in RU/EN/ZH passed')
