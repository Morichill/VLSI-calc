import json
from science import studio

with studio() as p:
    for lang in ('ru','en','zh'):
        p.select_option('#lang',lang)
        p.click('#lithography')
        p.click('#etchFrontLab')
        assert p.locator('#etchFront_pair option').count()==20
        for i in range(20):
            p.select_option('#etchFront_pair',str(i))
            p.click('#sheetRun')
            assert p.is_enabled('#sheetJSON'),p.inner_text('#sheetError')
            assert p.locator('#sheetResult svg').count()==4
            assert p.locator('#sheetResult tbody tr').count()==2
        assert float(p.input_value('#etchFront_v'))==7
        p.set_input_files('#sheetFile',dict(name='sem.csv',mimeType='text/csv',buffer=b'0,-600,600\n50,-550,550'))
        p.wait_for_selector('#sheetResult circle')
        assert p.locator('#sheetResult circle').count()==4
        with p.expect_download() as d:p.click('#sheetJSON')
        r=json.loads(d.value.path().read_text(encoding='utf8'))
        assert len(r['errors'])==2 and r['rmse']>0 and r['system'].startswith('SiGe')
        with p.expect_download() as d:p.click('#sheetCSV')
        assert len(d.value.path().read_text(encoding='utf8').splitlines())==130
        p.fill('#etchFront_sem','5000,-500,500')
        p.click('#sheetRun')
        assert p.is_disabled('#sheetCSV') and p.inner_text('#sheetError')
        p.click('#close')
print('Etch cross-sections, 20 presets, SEM, CSV and JSON in RU/EN/ZH passed')
