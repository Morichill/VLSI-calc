"""Local synthetic TEM registration and independent holdout tests."""
import json,math
from science import studio

with studio() as p:
    # A uniform 600 x 200 surface. Only the model overlay can add yellow.
    raw=p.evaluate("""()=>{
     const c=document.createElement('canvas');c.width=600;c.height=200;
     const g=c.getContext('2d');g.fillStyle='#333';g.fillRect(0,0,600,200);
     return Array.from(atob(c.toDataURL().split(',')[1]),s=>s.charCodeAt(0))
    }""")
    for lang in ('ru','en','zh'):
        p.select_option('#lang',lang)
        p.click('#coatings')
        p.click('#sicPairsLab')
        assert p.inner_text('#dialogTitle')==p.inner_text('#sicPairsLab')
        options=p.locator('#sicPairs_axis option').evaluate_all('a=>a.map(e=>e.value)')
        assert len(options)==20
        p.fill('#sicScale','5')
        p.set_input_files('#sicImage',dict(name='reference.png',mimeType='image/png',buffer=bytes(raw)))
        p.wait_for_selector('#sicTEM')
        for axis in options:
            p.select_option('#sicPairs_axis',axis)
            values=p.get_attribute('#sicPairs_series','placeholder').split()
            p.fill('#sicPairs_checks',values[0]+' 2\n'+values[-1]+' 3')
            p.click('#sheetRun')
            assert p.is_enabled('#sheetJSON'),(lang,axis,p.inner_text('#sheetError'))
            assert p.locator('#sheetResult tbody tr').count()==len(values)+2
            assert p.is_visible('#sicTEM') and p.is_enabled('#sicSave')
            assert p.is_enabled('#sheetCSV')
        with p.expect_download() as d:p.click('#sheetJSON')
        r=json.loads(d.value.path().read_text(encoding='utf8'))
        assert r['rmse']>0 and len(r['validation'])==2
        with p.expect_download() as d:p.click('#sheetCSV')
        lines=d.value.path().read_text(encoding='utf8').splitlines()
        assert len(lines)==len(r['rows'])+1 and 'void_pct' in lines[0]
        p.fill('#sicScale','0')
        assert p.is_hidden('#sicTEM') and p.is_disabled('#sicSave')
        p.fill('#sicScale','2')
        p.fill('#sicY','60')
        y=round(60+r['cells'][12]['interface_nm']/2)
        assert p.eval_on_selector('#sicTEM',"""(c,y)=>{
          const g=c.getContext('2d');
          return [y-1,y].some(v=>g.getImageData(300,v,1,1).data[0]>210)
            && g.getImageData(300,100,1,1).data[0]===51
        }""",y)
        with p.expect_download() as d:p.click('#sicSave')
        assert d.value.path().read_bytes().startswith(b'\x89PNG')
        p.fill('#sicPairs_series','1 1')
        p.click('#sheetRun')
        assert p.is_disabled('#sheetJSON') and p.is_hidden('#sicTEM')
        p.click('#close')
    p.click('#coatings')
    p.click('#sicPairsLab')
    p.select_option('#sicPairs_axis','T')
    p.fill('#sicPairs_series','1350 1300')
    p.set_input_files('#sheetFile',dict(name='test.csv',mimeType='text/csv',buffer=b'1320,4'))
    p.wait_for_selector('#sheetResult tbody tr')
    with p.expect_download() as d:p.click('#sheetJSON')
    r=json.loads(d.value.path().read_text(encoding='utf8'))
    p.click('#growthKeep')
    p.click('#growthStack')
    p.click('#useStack')
    state=p.evaluate('projectState()')
    route=state['routes'][state['active']]
    assert route['films'][0]['name']=='3C-SiC'
    assert math.isclose(route['films'][0]['b'],r['layers'][0]['h'],rel_tol=1e-5)
    p.evaluate('s=>hydrate(s)',json.dumps(state))
    p.wait_for_selector('#canvas svg')
    p.click('#coatings')
    p.click('#sicPairsLab')
    assert p.input_value('#sicPairs_checks')=='1320,4'
    assert p.input_value('#sicPairs_series')=='1350 1300'
print('20 factors, synthetic TEM registration and PNG, validation, RU/EN/ZH, stack and restore passed')
