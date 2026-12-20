import json,math
from science import studio

with studio() as p:
    for lang in ['ru','en','zh']:
        p.select_option('#lang',lang)
        p.click('#coatings')
        p.click('#cvdFlowLab')
        assert p.inner_text('#dialogTitle')==p.inner_text('#cvdFlowLab')
        p.fill('#cvdFlow_samples','0,10\n-90,12\n80,9')
        for feed in ['SiH4','Si2H6','SiH2Cl2','SiHCl3','SiCl4','GeH4','Ge2H6']:
            p.select_option('#cvdFlow_feed',feed)
            p.click('#sheetRun')
            assert p.is_enabled('#sheetJSON'),(lang,feed,p.inner_text('#sheetError'))
            assert p.locator('#cvdMap rect').count()>600
            assert p.locator('#sheetResult tbody tr').count()==3
            assert p.is_enabled('#growthStack')
        with p.expect_download() as d:p.click('#sheetJSON')
        r=json.loads(d.value.path().read_text(encoding='utf8'))
        assert r['maxError']<1e-12 and r['rmse']>0
        with p.expect_download() as d:p.click('#sheetCSV')
        lines=d.value.path().read_text(encoding='utf8').splitlines()
        assert len(lines)==len(r['rows'])+1 and 'rate_nm_s' in lines[0]
        p.fill('#cvdFlow_samples','200,2')
        p.click('#sheetRun')
        assert p.is_disabled('#sheetJSON') and p.inner_text('#sheetError')
        p.click('#close')
    p.click('#coatings')
    p.click('#cvdFlowLab')
    p.select_option('#cvdFlow_feed','Ge2H6')
    p.set_input_files('#sheetFile',dict(name='profile.csv',mimeType='text/csv',buffer=b'0,10'))
    p.wait_for_selector('#sheetResult tbody tr')
    p.click('#growthKeep')
    p.click('#growthStack')
    p.click('#useStack')
    state=p.evaluate('projectState()')
    route=state['routes'][state['active']]
    assert route['films'][0]['name']=='Ge'
    assert math.isclose(route['films'][0]['b'],r['mean'],rel_tol=1e-5)
    p.evaluate('s=>hydrate(s)',json.dumps(state))
    p.wait_for_selector('#canvas svg')
    p.click('#coatings')
    p.click('#cvdFlowLab')
    assert p.input_value('#cvdFlow_samples')=='0,10'
print('CVD maps, measurements, CSV/JSON, RU/EN/ZH, Ge stack and restore passed')
