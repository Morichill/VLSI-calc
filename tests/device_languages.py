"""Exercise all device sheets, wafer selection and offline measurement import."""
from science import studio
import json
with studio() as p:
    for lang,title in [('ru','Резистор и Холл'),('zh','电阻与霍尔效应'),('en','Resistor and Hall')]:
        p.select_option('#lang',lang)
        p.click('#devices')
        assert p.inner_text('#dialogTitle')==title
        for name in 'hallBar pnCurve pinStorage gateCap planarIV gateShapes verticalBjt ganChannel powerCell testKeys'.split():
            p.click('#'+name+'Lab')
            assert p.inner_text('#dialogTitle')==p.inner_text('#'+name+'Lab')
            assert p.locator('.labMenu [aria-current=page]').count()==1
            assert p.is_enabled('#sheetJSON') and p.is_enabled('#sheetCSV'),(lang,name,p.inner_text('#sheetError'))
        p.click('#close')
    p.click('#waferDesign')
    p.click('[data-die="1,1"]')
    p.click('#applyWafer')
    p.set_viewport_size({'width':390,'height':800})
    p.click('#devices')
    p.click('#testKeysLab')
    p.set_input_files('#sheetFile',dict(name='tlm.csv',mimeType='text/csv',buffer=b'1,11\n3,13\n5,15'))
    p.wait_for_function("document.querySelector('#testKeys_data').value.includes('3,13') && !document.querySelector('#sheetJSON').disabled")
    with p.expect_download() as dl:p.click('#sheetJSON')
    r=json.loads(dl.value.path().read_text(encoding='utf8'))
    assert r['die']['id']=='1,1' and r['keys'][2]['x']==10 and r['keys'][2]['y']==8
    assert r['Rc']==5
    with p.expect_download() as dl:p.click('#sheetCSV')
    assert len(dl.value.path().read_text(encoding='utf8').splitlines())==4
print('Ten device sheets, three languages, wafer, CSV input and exports passed')
