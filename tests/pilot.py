"""Offline process route reports."""
from science import studio
import json
with studio() as p:
    for lang in ('ru','en','zh'):
        p.select_option('#lang',lang)
        p.click('#course')
        p.click('#pilotLab')
        for i in range(20):
            p.select_option('#pilot_mode',str(i))
            assert p.is_visible('#pilotHTML'),(i,p.inner_text('#sheetError'))
            assert p.locator('#sheetResult figure svg').count()>=3
            assert p.locator('#sheetResult polyline').count()==1
            with p.expect_download() as out:p.click('#pilotHTML')
            text=out.value.path().read_text(encoding='utf8')
            assert '<script' not in text and 'ISO' in text and 'Q_cm2' in text and text.count('<tr>')>100
        p.select_option('#pilot_control','4')
        with p.expect_download() as out:p.click('#sheetJSON')
        data=json.loads(out.value.path().read_bytes())
        assert data['input']['control']=='4' and len(data['curve'])==5
        assert data['curve'][4]['good']==sum(r['pass'] for r in data['rows'])
        p.fill('#pilot_wafers','2001')
        p.click('#sheetRun')
        assert p.is_disabled('#sheetJSON') and not p.locator('#pilotHTML').count()
        p.click('#close')
print('60 offline process routes, reports, controls and input bounds passed')
