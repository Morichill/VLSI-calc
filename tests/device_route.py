"""Use actual technology output, including the signs of P, B and As."""
from science import studio
import json
import math

recipe = """GRID DXSI=.02 XMAX=5
SUBSTR ELEM=P CONC=1e15
IMPLANT ELEM=B ENERGY=300 DOSE=1e13
IMPLANT ELEM=As ENERGY=70 DOSE=1e15
OXIDIZE TEMP=1000 TIME=30
PLOT"""

with studio() as p:
    p.click('#code')
    p.fill('#editor',recipe)
    p.click('#run')
    p.wait_for_function("selected().at(-1)?.electric?.junctions.length===2", timeout=45000)
    p.click('#visual')
    p.click('#devices')
    def read(name):
        p.click('#'+name+'Lab')
        p.select_option('#'+name+'_source','route')
        p.click('#sheetRun')
        assert p.is_enabled('#sheetJSON'),p.inner_text('#sheetError')
        with p.expect_download() as dl:
            p.click('#sheetJSON')
        return json.loads(dl.value.path().read_text(encoding='utf8'))
    hall=read('hallBar')
    assert [d['symbol'] for d in hall['doses']]==['P','B','As']
    pn=read('pnCurve')
    assert .26<pn['legacy']<.27 and len(pn['trace'])==4
    last=pn['trace'][-1]
    assert last['hi']-last['lo']<=last['tolerance']
    bjt=read('verticalBjt')
    assert bjt['kind']=='npn'
    assert .24<pn['xj']<.3 and math.isclose(bjt['WE'],pn['xj'])
    assert .95<bjt['WB']<1.1 and 0<bjt['point']['W']<bjt['WB']
    assert hall['stage']==pn['stage']==bjt['stage']
    print('Route to Hall, p-n and NPN',pn['xj'],bjt['WB'],bjt['point']['W'])
