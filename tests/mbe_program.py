"""Offline profile, shutter, stack, measurement and project checks."""
import json, math
from science import studio

with studio() as p:
    for lang in ['ru','en','zh']:
        p.select_option('#lang',lang)
        p.click('#coatings')
        p.click('#mbeProgramLab')
        assert p.inner_text('#dialogTitle')==p.inner_text('#mbeProgramLab')
        for mode in ['carbon','boron','phosphorus','antimony','halfGe','grade','multi','delta']:
            p.select_option('#mbeProgram_mode',mode)
            assert p.is_visible('#mbeProgram_pulse')==(mode=='delta')
            assert p.is_visible('#mbeProgram_pairs')==(mode=='multi')
            assert p.is_visible('#mbeProgram_from')==(mode=='grade')
            p.fill('#mbeProgram_xrr','2')
            p.click('#sheetRun')
            assert p.is_enabled('#sheetJSON'),(lang,mode,p.inner_text('#sheetError'))
            p.locator('#mbeTime').press('Home')
            assert 'θ = 0 %' in p.inner_text('#mbeMap')
            p.locator('#mbeTime').press('End')
            assert p.locator('#mbeMap svg path').get_attribute('d')
            assert p.is_enabled('#sheetCSV')
        with p.expect_download() as d:p.click('#sheetJSON')
        r=json.loads(d.value.path().read_text(encoding='utf8'))
        assert r['dopant']=='B' and r['period']>0 and r['final']['dose_cm2']>0
        assert math.isclose(r['modelError'],r['final']['h']-2)
        with p.expect_download() as d:p.click('#sheetCSV')
        lines=d.value.path().read_text(encoding='utf8').splitlines()
        assert len(lines)==len(r['rows'])+1 and 'concentration_cm3' in lines[0]
        p.fill('#mbeProgram_pulse','60')
        p.click('#sheetRun')
        assert p.is_disabled('#sheetJSON') and p.inner_text('#sheetError')
        p.click('#close')
    p.click('#coatings')
    p.click('#mbeProgramLab')
    p.select_option('#mbeProgram_mode','delta')
    p.fill('#mbeProgram_pulse','12')
    p.click('#sheetRun')
    p.click('#growthKeep')
    p.click('#growthStack')
    p.click('#useStack')
    state=p.evaluate('projectState()')
    route=state['routes'][state['active']]
    assert route['growth']['mbeProgram']['pulse']==12
    layers=route['films']
    assert 40<=len(layers)<=49 and all(f['name']=='Si:B' for f in layers)
    assert layers[-1]['x0']==0 and max(f['x0'] for f in layers)>0
    assert all(math.isclose(a['b'],b['a']) for a,b in zip(layers,layers[1:]))
    p.evaluate('s=>hydrate(s)',json.dumps(state))
    p.wait_for_selector('#canvas svg')
    p.click('#coatings')
    p.click('#mbeProgramLab')
    assert p.is_visible('#mbeProgram_pulse') and p.input_value('#mbeProgram_pulse')=='12'
print('Eight MBE programs, three languages, timeline, profiles, exports and project restoration passed')
