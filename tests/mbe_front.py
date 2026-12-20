"""Exercise growth presets, schematic time navigation and scientific outputs."""
import json, math
from science import studio

with studio() as p:
    for lang in ['ru','en','zh']:
        p.select_option('#lang',lang)
        p.click('#coatings')
        p.click('#mbeFrontLab')
        assert p.inner_text('#dialogTitle')==p.inner_text('#mbeFrontLab')
        for face in ['si001','si111','ge001','alloy20','geSi','siGe']:
            p.select_option('#mbeFront_face',face)
            p.fill('#mbeFront_xrr','2')
            p.click('#sheetRun')
            assert p.is_enabled('#sheetJSON'),p.inner_text('#sheetError')
            assert p.locator('#sheetResult svg').count()==4
            p.locator('#mbeTime').press('Home')
            assert 'θ = 0 %' in p.inner_text('#mbeMap')
            p.locator('#mbeTime').press('End')
            assert p.locator('#mbeMap svg path').get_attribute('d')
            assert p.is_enabled('#sheetCSV')
        with p.expect_download() as d:p.click('#sheetJSON')
        r=json.loads(d.value.path().read_text(encoding='utf8'))
        assert r['label']=='Si/Ge(001)' and r['period']>0
        assert math.isclose(r['modelError'],r['final']['h']-2)
        with p.expect_download() as d:p.click('#sheetCSV')
        data=d.value.path().read_text(encoding='utf8').splitlines()
        assert len(data)==len(r['rows'])+1 and 'errorGe' in data[0]
        p.fill('#mbeFront_delay','61')
        p.click('#sheetRun')
        assert p.is_disabled('#sheetJSON') and p.inner_text('#sheetError')
        p.click('#close')
    p.click('#coatings')
    p.click('#mbeFrontLab')
    p.select_option('#mbeFront_face','alloy20')
    p.fill('#mbeFront_observed','5')
    p.click('#sheetRun')
    p.click('#growthKeep')
    p.click('#growthStack')
    p.click('#useStack')
    state=p.evaluate('projectState()')
    route=state['routes'][state['active']]
    assert route['growth']['mbeFront']['observed']==5
    assert route['films'][0]['name']=='SiGe' and 0<route['films'][0]['x0']<1
    assert p.evaluate('s=>growthRead(s).mbeFront.face',route['growth'])=='alloy20'
print('Six MBE systems, timeline, JSON, CSV, project settings and stack passed in RU/EN/ZH')
