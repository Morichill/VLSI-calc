"""Exercise all six structure recipes and confirm SOI stack depth in the offline UI."""
import json,math
from science import studio

with studio() as p:
    for lang in ['ru','en','zh']:
        p.select_option('#lang',lang)
        p.click('#coatings')
        p.click('#mbeStructureLab')
        assert p.inner_text('#dialogTitle')==p.inner_text('#mbeStructureLab')
        for mode,count in [('buffer',2),('well',3),('soi',1),('vicinal',1),('si28',1),('si30',1)]:
            p.select_option('#mbeStructure_mode',mode)
            assert p.is_visible('#mbeStructure_angle')==(mode=='vicinal')
            assert p.is_visible('#mbeStructure_box')==(mode=='soi')
            assert p.is_visible('#mbeStructure_massPower')==mode.startswith('si')
            p.fill('#mbeStructure_xrr','2')
            p.click('#sheetRun')
            assert p.is_enabled('#sheetJSON'),(lang,mode,p.inner_text('#sheetError'))
            assert p.locator('#sheetResult tbody tr').count()==count
            p.locator('#mbeTime').press('Home')
            assert 'θ = 0 %' in p.inner_text('#mbeMap')
            p.locator('#mbeTime').press('End')
            assert p.locator('#mbeMap svg path').get_attribute('d')
            assert p.is_enabled('#sheetCSV')
        with p.expect_download() as d:p.click('#sheetJSON')
        r=json.loads(d.value.path().read_text(encoding='utf8'))
        assert r['mass']>29 and r['period']>0 and r['ng_cm2']>0
        assert math.isclose(r['modelError'],r['final']['h']-2)
        with p.expect_download() as d:p.click('#sheetCSV')
        lines=d.value.path().read_text(encoding='utf8').splitlines()
        assert len(lines)==len(r['rows'])+1 and 'ng_cm2' in lines[0]
        p.select_option('#mbeStructure_mode','buffer')
        p.fill('#mbeStructure_seedT','900')
        p.click('#sheetRun')
        assert p.is_disabled('#sheetJSON') and p.inner_text('#sheetError')
        p.click('#close')
    p.click('#coatings')
    p.click('#mbeStructureLab')
    p.select_option('#mbeStructure_mode','soi')
    p.select_option('#mbeStructure_includeSOI','yes')
    p.fill('#mbeStructure_box','120')
    p.click('#sheetRun')
    p.click('#growthKeep')
    p.click('#growthStack')
    p.click('#useStack')
    state=p.evaluate('projectState()')
    route=state['routes'][state['active']]
    assert route['growth']['mbeStructure']['box']==120
    layers=route['films']
    assert [l['name'] for l in layers]==['Si','Si','SiO2']
    assert math.isclose(layers[2]['b']-layers[2]['a'],120)
    assert math.isclose(layers[2]['a'],layers[0]['b']+20)
    p.evaluate('s=>hydrate(s)',json.dumps(state))
    p.wait_for_selector('#canvas svg')
    p.click('#coatings')
    p.click('#mbeStructureLab')
    assert p.is_visible('#mbeStructure_box') and p.input_value('#mbeStructure_box')=='120'
print('Six MBE structures, deposition stages, RU/EN/ZH, SOI stack, files and restore passed')
