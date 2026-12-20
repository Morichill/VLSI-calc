import json,math
from science import studio

with studio() as p:
    for lang in ('ru','en','zh'):
        p.select_option('#lang',lang)
        p.click('#nano')
        p.click('#photoSpectrumLab')
        assert p.locator('#photoSpectrum_mode option').count()==20
        for i in range(20):
            p.select_option('#photoSpectrum_mode',str(i))
            p.click('#sheetRun')
            assert p.is_enabled('#sheetJSON'),(i,p.inner_text('#sheetError'))
            assert p.locator('#sheetResult svg').count()==4
        p.select_option('#photoSpectrum_mode','0')
        p.set_input_files('#sheetFile',dict(name='mono.csv',mimeType='text/csv',
            buffer=b'500,.2\n633,.3\n900,.1'))
        p.wait_for_selector('#sheetResult tbody')
        with p.expect_download() as d:p.click('#sheetJSON')
        r=json.loads(d.value.path().read_text(encoding='utf8'))
        assert r['rmse']>0 and len(r['comparison'])==3 and r['error']<1e-8
        assert len(r['generation'])==101 and len(r['generation'][0])==40
        with p.expect_download() as d:p.click('#sheetCSV')
        assert len(d.value.path().read_text(encoding='utf8').splitlines())==len(r['rows'])+1
        p.fill('#photoSpectrum_data','350 0.4')
        p.click('#sheetRun')
        assert p.is_disabled('#sheetJSON') and p.inner_text('#sheetError')
        p.click('#close')
print('20 stacks, spectra, generation and CSV in RU/EN/ZH passed')
