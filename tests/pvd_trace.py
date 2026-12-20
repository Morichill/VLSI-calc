"""Exercise twenty PVD presets and independently held-out witness data."""
import json,math
from science import studio

with studio() as p:
    for lang in ('ru','en','zh'):
        p.select_option('#lang',lang)
        p.click('#coatings')
        p.click('#pvdTraceLab')
        assert p.inner_text('#dialogTitle')==p.inner_text('#pvdTraceLab')
        options=p.locator('#pvdTrace_mode option').evaluate_all('a=>a.map(e=>e.value)')
        assert len(options)==20
        p.fill('#pvdTrace_arc','0 100\n45 50\n60 25')
        p.fill('#pvdTrace_qcm','15')
        p.fill('#pvdTrace_observed','18')
        for mode in options:
            p.select_option('#pvdTrace_mode',mode)
            p.click('#sheetRun')
            assert p.is_enabled('#sheetJSON'),(mode,p.inner_text('#sheetError'))
            assert p.is_visible('#pvdTrace_poison')==mode.startswith('react')
            assert p.is_visible('#pvdTrace_ring')==('beam' not in mode)
            assert p.locator('.pvdMap').count()==4
            assert p.locator('#sheetResult tbody tr').count()==3
            assert p.is_enabled('#sheetCSV')
        with p.expect_download() as d:p.click('#sheetJSON')
        r=json.loads(d.value.path().read_text(encoding='utf8'))
        assert math.isclose(r['n'],2) and math.isclose(r['capture']*r['qFlux'],15)
        assert math.isclose(r['witness']-18,r['residual'])
        with p.expect_download() as d:p.click('#sheetCSV')
        lines=d.value.path().read_text(encoding='utf8').splitlines()
        assert len(lines)==len(r['rows'])+1 and 'bottom_nm' in lines[0]
        p.fill('#pvdTrace_qcm','9999')
        p.click('#sheetRun')
        assert p.is_disabled('#sheetJSON') and p.inner_text('#sheetError')
        p.click('#close')
    p.click('#coatings')
    p.click('#pvdTraceLab')
    p.select_option('#pvdTrace_mode','react_AlN')
    p.set_input_files('#sheetFile',dict(name='arc.csv',mimeType='text/csv',buffer=b'0,100\n60,25'))
    p.wait_for_selector('#sheetResult tbody tr')
    p.click('#growthKeep')
    p.click('#growthStack')
    p.click('#useStack')
    state=p.evaluate('projectState()')
    route=state['routes'][state['active']]
    assert route['films'][0]['name']=='AlN'
    p.evaluate('s=>hydrate(s)',json.dumps(state))
    p.wait_for_selector('#canvas svg')
    p.click('#coatings')
    p.click('#pvdTraceLab')
    assert p.input_value('#pvdTrace_arc')=='0,100\n60,25'
    assert p.input_value('#pvdTrace_mode')=='react_AlN'
print('20 PVD sources, maps, calibration, holdout, RU/EN/ZH, stack and restore passed')
