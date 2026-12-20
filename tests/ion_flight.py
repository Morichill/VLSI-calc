import json
from science import studio

with studio() as p:
    for lang in ('ru','en','zh'):
        p.select_option('#lang',lang)
        p.click('#implants')
        p.click('#ionFlightLab')
        assert p.locator('#ionFlight_pair option').count()==20
        p.fill('#ionFlight_N','64')
        for i in range(20):
            p.select_option('#ionFlight_pair',str(i))
            p.click('#sheetRun')
            assert p.is_enabled('#sheetJSON'),p.inner_text('#sheetError')
            assert p.is_visible('#ionFlight_h')==(i>=18)
            assert p.is_visible('#ionFlight_x')==(i in (14,15))
            assert p.locator('#sheetResult svg').count()==3
        p.fill('#ionFlight_refDose','1e14')
        p.fill('#ionFlight_refPeak','44.5')
        p.fill('#ionFlight_b','0')
        p.set_input_files('#sheetFile',dict(name='stop.csv',mimeType='text/csv',buffer=b'0,10,10,20,20\n5000,10,10,20,20'))
        p.wait_for_selector('#sheetResult svg')
        with p.expect_download() as d:p.click('#sheetJSON')
        r=json.loads(d.value.path().read_text(encoding='utf8'))
        assert r['reference']['peakError_nm']==0 and abs(r['reference']['doseError'])<1e-10
        with p.expect_download() as d:p.click('#sheetCSV')
        assert len(d.value.path().read_text(encoding='utf8').splitlines())==101
        p.fill('#ionFlight_U','6')
        p.click('#sheetRun')
        assert p.is_disabled('#sheetCSV') and p.inner_text('#sheetError')
        p.click('#close')
print('20 ion systems, stopping CSV, charts and reference controls in RU/EN/ZH passed')
