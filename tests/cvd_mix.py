import json,math
from science import studio

with studio() as p:
    for lang in ['ru','en','zh']:
        p.select_option('#lang',lang)
        p.click('#coatings')
        p.click('#cvdMixLab')
        assert p.inner_text('#dialogTitle')==p.inner_text('#cvdMixLab')
        p.fill('#cvdMix_samples','0,10\n-90,12\n80,9')
        for feed in ['sige','dcsGe','nitride','dcsN','teos','ozone','oxide','wfH','wfSi','tin','mts','propane','ethylene']:
            p.select_option('#cvdMix_recipe',feed)
            assert p.is_visible('#cvdMix_geE')==(feed in ('sige','dcsGe'))
            assert p.is_visible('#cvdMix_second')==(feed not in ('teos','mts','wfH'))
            assert p.is_visible('#cvdMix_nitrogen')==(feed in ('nitride','dcsN'))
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
        p.fill('#cvdMix_samples','200,2')
        p.click('#sheetRun')
        assert p.is_disabled('#sheetJSON') and p.inner_text('#sheetError')
        p.click('#close')
    p.click('#coatings')
    p.click('#cvdMixLab')
    p.select_option('#cvdMix_recipe','ethylene')
    p.set_input_files('#sheetFile',dict(name='profile.csv',mimeType='text/csv',buffer=b'0,10'))
    p.wait_for_selector('#sheetResult tbody tr')
    p.click('#growthKeep')
    p.click('#growthStack')
    p.click('#useStack')
    state=p.evaluate('projectState()')
    route=state['routes'][state['active']]
    assert route['films'][0]['name']=='SiC'
    assert math.isclose(route['films'][0]['b'],r['mean'],rel_tol=1e-5)
    p.evaluate('s=>hydrate(s)',json.dumps(state))
    p.wait_for_selector('#canvas svg')
    p.click('#coatings')
    p.click('#cvdMixLab')
    assert p.input_value('#cvdMix_samples')=='0,10'
print('CVD maps, measurements, CSV/JSON, RU/EN/ZH, SiC stack and restore passed')
