import json
from science import studio

with studio() as p:
    for lang in ('ru','en','zh'):
        p.select_option('#lang',lang)
        p.click('#devicePhysics')
        p.click('#electroMapLab')
        assert p.locator('#electroMap_pair option').count()==20
        for i in range(20):
            p.select_option('#electroMap_pair',str(i))
            p.click('#sheetRun')
            assert p.is_enabled('#sheetJSON'),(i,p.inner_text('#sheetError'))
            assert p.is_visible('#electroMap_aux')==(i>=18)
            assert p.locator('#emMap title').count()==384
            assert p.locator('#sheetResult tbody tr').count()==5
        p.fill('#electroMap_aux','.1')
        p.click('#sheetRun')
        with p.expect_download() as d:p.click('#sheetJSON')
        r=json.loads(d.value.path().read_text(encoding='utf8'))
        assert r['C']>0 and abs(r['relative'])<1e-10
        assert abs(r['sweep'][-1]['gauss'])<1e-23 and r['sweep'][-1]['aux']==.1
        with p.expect_download() as d:p.click('#sheetCSV')
        assert len(d.value.path().read_text(encoding='utf8').splitlines())==25
        p.fill('#electroMap_steps','1.2')
        p.click('#sheetRun')
        assert p.is_disabled('#sheetCSV') and p.inner_text('#sheetError')
        p.click('#close')
print('20 electrostatics maps, continuation, export and controls in RU/EN/ZH passed')
