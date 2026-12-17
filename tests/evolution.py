from science import studio
import json
with studio() as p:
    p.click('#evolve')
    assert p.locator('#experiment option').count()==3
    p.select_option('#experiment','1')
    p.select_option('#syncEvo','2')
    assert p.locator('#movingLayers svg').count()==2
    p.click('#keepMotion')
    p.click('#close')
    p.click('#code')
    p.fill('#editor','GRID DXSI=.01 XMAX=3;SUBSTR ELEM=B CONC=1e15;PLOT;OXIDIZE MODE="Dry oxidation" TEMP=1050 OXTHI=.02;PLOT;OXIDIZE MODE="Wet oxidation" TEMP=1000 TIME=5;PLOT'.replace(';','\n'))
    p.click('#run')
    p.click('#visual')
    p.wait_for_selector('#canvas svg')
    p.click('#evolve')
    assert p.locator('.plotMark').count()==3
    assert p.evaluate('Math.abs(result.frames.at(-1).time-13.11753559)<1e-5')
    assert p.evaluate("result.frames.filter(x=>x.kind==='OXID2').length")==92
    p.select_option('#syncEvo','held')
    p.eval_on_selector('#motionTime','e=>{e.value=3.41;e.dispatchEvent(new Event("input"))}')
    assert 'Интерполяция' in p.text_content('#movingLayers')
    p.select_option('#syncEvo','')
    p.select_option('#motionSpeed','16')
    p.click('#playMotion')
    p.wait_for_function("document.querySelector('#motionState').textContent==='Смена среды'")
    p.click('#findMotion')
    assert 'OXID2' in p.inner_text('#motionState')
    with p.expect_download() as dl:p.click('#saveMotion')
    data=json.loads(dl.value.path().read_text())
    assert abs(data['frames'][-1]['oxide']-.0760652383)<1e-8
    p.select_option('#motionFrame',index=len(data['frames'])-1)
    p.click('#openMotion')
    assert p.input_value('#stage')=='2'
print('Evolution 0171–0180 passed')
