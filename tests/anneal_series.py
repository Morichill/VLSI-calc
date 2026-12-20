import json
from science import studio

with studio() as p:
    for lang in ('ru','en','zh'):
        p.select_option('#lang',lang)
        p.click('#transport')
        p.click('#annealSeriesLab')
        assert p.locator('#annealSeries_pair option').count()==20
        for i in range(20):
            p.select_option('#annealSeries_pair',str(i))
            p.click('#sheetRun')
            assert p.is_enabled('#sheetJSON'),p.inner_text('#sheetError')
            assert p.is_visible('#annealSeries_f')==(i<6 or 13<=i<=17)
            assert p.locator('#sheetResult svg').count()==5
        p.set_input_files('#sheetFile',dict(name='series.csv',mimeType='text/csv',buffer=b'1000,0,10\n1000,10,12\n1200,0,10\n1200,10,16'))
        p.wait_for_selector('#sheetResult table:nth-of-type(1)')
        p.wait_for_function("document.querySelectorAll('#sheetResult table').length===3")
        with p.expect_download() as d:p.click('#sheetJSON')
        r=json.loads(d.value.path().read_text(encoding='utf8'))
        assert r['fit']['E_eV']>0 and abs(r['ramp'][-1]['error'])<1e-9
        with p.expect_download() as d:p.click('#sheetCSV')
        assert len(d.value.path().read_text(encoding='utf8').splitlines())==161
        p.fill('#annealSeries_series','900,0,1')
        p.click('#sheetRun')
        assert p.is_disabled('#sheetCSV') and p.inner_text('#sheetError')
        p.click('#close')
print('20 anneal systems, CSV series, plots, fit and exports in RU/EN/ZH passed')
