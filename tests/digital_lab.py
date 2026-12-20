import json
from science import studio

with studio() as p:
    for lang in ('ru','en','zh'):
        p.select_option('#lang',lang)
        p.click('#research')
        p.click('#digitalLabLab')
        assert p.locator('#digitalLab_mode option').count()==20
        for i in range(20):
            p.select_option('#digitalLab_mode',str(i))
            p.click('#sheetRun')
            assert p.is_enabled('#sheetJSON'),(i,p.inner_text('#sheetError'))
            assert p.locator('#sheetResult svg').count()==2
        with p.expect_download() as d:p.click('#sheetJSON')
        path=d.value.path()
        r=json.loads(path.read_text(encoding='utf8'))
        assert r['outliers'] and r['input']['mode']=='19'
        with p.expect_download() as d:p.click('#digitalLab_raw')
        raw=d.value.path().read_text(encoding='utf8')
        assert raw==r['input']['data']
        p.select_option('#digitalLab_mode','1')
        p.set_input_files('#digitalLab_protocolFile',dict(name='lab.json',mimeType='application/json',buffer=path.read_bytes()))
        p.wait_for_function("document.querySelector('#digitalLab_mode').value==='19'")
        with p.expect_download() as d:p.click('#sheetJSON')
        assert json.loads(d.value.path().read_text(encoding='utf8'))==r
        with p.expect_download() as d:p.click('#sheetCSV')
        assert len(d.value.path().read_text(encoding='utf8').splitlines())==42
        p.set_input_files('#digitalLab_dataFile',dict(name='bad.csv',mimeType='text/csv',buffer=b'x [mm],y [A]\n1,2'))
        p.wait_for_selector('#sheetJSON:disabled')
        assert p.inner_text('#sheetError')
        p.click('#close')
print('20 lab methods, raw and processed CSV, JSON replay and errors in RU/EN/ZH passed')
