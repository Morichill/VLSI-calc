"""Exercise the instrument panel and journal offline."""
from science import studio
import json

with studio() as p:
    for lang in ('ru','en','zh'):
        p.select_option('#lang',lang)
        p.click('#course')
        p.click('#meterLab')
        p.click('[data-source="blind"]')
        p.select_option('#meter_code','S3')
        for i in range(20):
            p.select_option('#meter_mode',str(i))
            assert 'S3' in p.inner_text('#meterDisplay'),(i,p.inner_text('#sheetError'))
            p.click('#meterShow')
            assert p.is_visible('#sheetResult dialog[open] svg')
            p.click('#sheetResult dialog button')
            p.click('#meterAdd')
            assert p.is_disabled('#meterAdd')
        with p.expect_download() as out:p.click('#meterBook')
        book=json.loads(out.value.path().read_bytes())['book'][-20:]
        assert len(book)==20
        for i,r in enumerate(book):
            assert r['sample']=='S3' and int(r['input']['mode'])==i and len(r['rows'])==32
        p.click('[data-source="ref"]')
        assert 'Δ' in p.inner_text('#meterDisplay')
        p.fill('#meter_span','0.01')
        p.locator('#meter_span').blur()
        assert 'OL' in p.inner_text('#meterDisplay')
        p.click('[data-source="zero"]')
        assert p.is_disabled('#meter_code') and 'OL' not in p.inner_text('#meterDisplay')
        p.locator('#meterSlider').press('End')
        assert float(p.input_value('#meter_point'))==100
        p.click('#close')
print('60 offline instruments, blind series, projector, journal, scale and slider passed')
