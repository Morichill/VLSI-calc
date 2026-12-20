import json
from science import studio

with studio() as p:
    for lang in ('ru','en','zh'):
        p.select_option('#lang',lang)
        p.click('#materials')
        p.click('#samplePassport')
        assert p.locator('#specimen_material option').count()==20
        for i in range(20):
            p.select_option('#specimen_material',index=i)
            p.click('#sheetRun')
            assert p.is_enabled('#sheetJSON'),p.inner_text('#sheetError')
            assert p.locator('#sheetResult tbody tr').count()==9
            assert p.locator('#sheetResult svg').count()==2
        p.fill('#specimen_T','490')
        p.click('#sheetRun')
        assert p.is_disabled('#sheetJSON') and 'rho' in p.inner_text('#sheetError')
        p.fill('#specimen_T','301')
        p.fill('#specimen_sample','Test <b>01</b>')
        p.select_option('#specimen_graph','k')
        with p.expect_download() as d:p.click('#sheetJSON')
        obj=json.loads(d.value.path().read_text(encoding='utf8'))
        assert obj['input']['material']=='Al' and obj['input']['phase']=='fcc'
        with p.expect_download() as csv:p.click('#sheetCSV')
        assert len(csv.value.path().read_text(encoding='utf8').splitlines())==10
        p.click('#close')
        p.click('#research')
        p.click('#specimenLab')
        p.set_input_files('#specimenRestore',d.value.path())
        p.wait_for_function("document.querySelector('#specimen_T').value==='301'")
        assert '<b>01</b>' in p.inner_text('#sheetResult')
        p.set_input_files('#sheetFile',dict(name='sample.csv',mimeType='text/csv',buffer=b'A,rho,300,5,0'))
        p.wait_for_selector('#sheetError:not(:empty)')
        assert p.is_disabled('#sheetJSON')
        p.click('#close')
print('Sample passports, 20 materials, CSV/JSON, bounds and RU/EN/ZH passed')
