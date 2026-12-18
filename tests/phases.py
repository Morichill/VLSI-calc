from science import studio
import math
tdb=b"""PARAMETER G(FCC_A1,AL;0) 298.15 0; 2000 N !
PARAMETER G(FCC_A1,CU;0) 298.15 0; 2000 N !
PARAMETER G(LIQUID,AL;0) 298.15 12000-12*T; 2000 N !
PARAMETER G(LIQUID,CU;0) 298.15 18000-12*T; 2000 N !
PARAMETER L(FCC_A1,AL,CU;0) 298.15 12000; 2000 N !"""
with studio() as p:
    for lang,caption in [('zh','相图'),('en','Phase diagram'),('ru','Фазовая диаграмма')]:
        p.select_option('#lang',lang)
        p.click('#chemLab')
        assert p.inner_text('#phaseLab')==caption
        assert p.evaluate("tr('iiiNoMatch')!==tr('noMatch') && tr('binaryPhaseLab')!==tr('phaseLab')")
        p.click('#close')
    p.click('#chemLab')
    p.click('#phaseLab')
    p.wait_for_selector('#phaseView svg')
    q=p.evaluate('phaseSlice(demoBinary([12000,0,0]),500,.4)')
    a=q['path']
    assert a['phase1']==a['phase2']=='S' and min(a['f1'],a['f2'])>0
    assert math.isclose(a['f1']+a['f2'],1) and math.isclose(a['x_A']*a['f1']+a['x_B']*a['f2'],.4)
    R=8.314462618
    assert len(q['spin'])==2
    for x,sign in zip(q['spin'],[-1,1]):
        assert abs(x-(1+sign*math.sqrt(1-2*R*500/12000))/2)<.003
    with p.expect_download() as dl:p.click('#phaseSave')
    lines=dl.value.path().read_text().splitlines()
    assert len(lines)==102 and '1650' in lines[1] and '350' in lines[-1]
    p.select_option('#phaseKind','ideal')
    b=p.evaluate('phaseSlice(demoBinary([0,0,0]),1250,.5)')
    assert 0<b['path']['fLiquid']<1 and math.isclose(b['grid'][200]['S'],R*1250*math.log(.5))
    p.select_option('#phaseKind','rk')
    assert p.is_enabled('#phase2')
    v=p.evaluate('phaseSlice(demoBinary([100,200,300]),500,.25).grid[100].S')
    assert math.isclose(v,R*500*(.25*math.log(.25)+.75*math.log(.75))+.25*.75*275)
    def load(data):
        p.set_input_files('#phaseFile',dict(name='data.tdb',mimeType='text/plain',buffer=data))
    load(tdb)
    p.wait_for_function("document.querySelector('#phaseView').textContent.includes('FCC_A1')")
    assert p.evaluate('s=>phaseSlice(binaryTDB(s),500,.4).path',tdb.decode())==a
    load(tdb.replace(b'12000-12*T',b'GHSERAL#'))
    p.wait_for_function("document.querySelector('#phaseSave').disabled")
print('Binary phase diagram 0431–0440 passed',q['spin'])
