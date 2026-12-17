"""The evolving Si surface must be registered separately for every stage."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import sys

with sync_playwright() as pw:
    b=pw.chromium.launch(channel=sys.argv[1] if len(sys.argv)>1 else 'chrome')
    p=b.new_page(viewport={'width':1450,'height':920},offline=True)
    p.set_default_timeout(14000)
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.goto(Path('ICECREM.html').resolve().as_uri())
    p.wait_for_selector('#canvas svg')
    p.click('#code')
    p.fill('#editor','GRID DXSI=.01 XMAX=3\nSUBSTR ELEM=B CONC=1e15\nPLOT\nOXIDIZE MODE="Wet oxidation" TEMP=1000 TIME=10\nPLOT')
    p.click('#run')
    p.click('#profiles')
    p.wait_for_selector('#canvas svg')
    def settings():
        p.click('#profileOptions')
        p.click('#axesBox summary')
    settings()
    p.select_option('#origin','interface')
    p.click('#applyProfile')
    assert p.evaluate('selected().every(r=>depthOffset(r)+r.ox===0)')
    settings()
    p.select_option('#origin','wafer')
    for key in ('depthNM','dualDepth','reverseDepth','lockRange'):
        p.check('#'+key)
    for key,value in dict(minDepth='-0.2',maxDepth='1.8',logFloor='1e13',minorDepth='0.05',aspectY='2').items():
        p.fill('#'+key,value)
    p.click('#applyProfile')
    assert p.evaluate('selected()[0].interfaceShift===0 && Math.abs(selected()[1].interfaceShift-.04768153)<1e-7')
    assert p.evaluate('selected().every(r=>Math.abs(depthOffset(r)+r.ox-r.interfaceShift)<1e-12)')
    assert p.locator('#canvas .minorDepth').count()>=40
    assert p.locator('#canvas .dualDepth').count()==1
    assert 'нм' in p.inner_text('#canvas') and 'мкм' in p.inner_text('#canvas')
    assert '10¹³' in p.inner_text('#canvas')
    assert p.evaluate("""()=>{
        const f=axisFrame(900,650,selected(),series(selected()),'total',false);
        return f.X(0)>f.X(1)&&Math.abs(f.depthAt(f.X(.3))-.3)<1e-9&&Math.abs(f.height/f.width-f.decades/4)<1e-9;
    }""")
    p.select_option('#stage','0')
    ticks=p.locator('#canvas text').all_text_contents()
    p.select_option('#stage','1')
    assert ticks==p.locator('#canvas text').all_text_contents()
    settings()
    p.click('#axisBack')
    assert p.evaluate("axes.origin==='interface'")
    settings()
    p.click('#axisForward')
    assert p.evaluate("axes.origin==='wafer'")
    settings()
    p.fill('#maxDepth','-1')
    p.click('#applyProfile')
    assert p.inner_text('#axisError')
    p.click('#autoAxis')
    assert p.evaluate("axes.origin==='outer'&&!axes.depthNM")
    assert not errors,errors
    print('Axes checks 0111–0120 passed')
    b.close()
