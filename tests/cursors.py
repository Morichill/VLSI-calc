from playwright.sync_api import sync_playwright
from pathlib import Path
import sys

with sync_playwright() as pw:
    b=pw.chromium.launch(channel=sys.argv[1] if len(sys.argv)>1 else 'chrome')
    p=b.new_page(viewport={'width':1450,'height':920},offline=True)
    p.set_default_timeout(10000)
    errors=[]
    p.on('pageerror',lambda e:print(e) or errors.append(str(e)))
    p.goto(Path('ICECREM.html').resolve().as_uri())
    p.wait_for_selector('#canvas svg')
    p.select_option('#example','lab')
    p.wait_for_selector('#canvas svg')
    p.click('#profiles')
    p.click('#meters')
    p.select_option('#meterCurve','0-1')
    p.click('#peakSnap')
    assert p.evaluate('meter.pair[0]>.1&&meter.pair[0]<.4')
    p.keyboard.press('ArrowRight')
    assert p.evaluate('meter.pair[0]===result.plots[0].x[result.plots[0].curves[1].y.indexOf(Math.max(...result.plots[0].curves[1].y))+1]')
    p.check('#meterLog')
    assert abs(p.evaluate('meterValue({x:[0,1],y:[10,1000]},.5,true)')-100)<1e-10
    p.click('#halfMax')
    assert p.locator('.meterLine').count()==2
    assert p.locator('.halfHeight').count()==1
    assert p.evaluate("""()=>{
        const s=series(selected())[1];
        return meter.pair.every(x=>Math.abs(meterValue(s,x,false)/Math.max(...s.y)-.5)<1e-10)&&meter.pair[0]<meter.pair[1];
    }""")
    assert p.locator('.doseBand').count()==1
    assert 'B/A 1' in p.inner_text('#measuredValues')
    assert 'cm⁻²' in p.inner_text('#measuredValues')
    p.click('#pinReading')
    assert p.locator('.meterPin').count()==2
    p.select_option('#meterChoice',index=1)
    p.click('#canvas',position={'x':230,'y':100})
    assert p.evaluate('meter.pair[1]>meter.pair[0]')
    p.click('#clearPins')
    assert p.locator('.meterPin').count()==0
    assert not errors,errors
    print('Cursor checks 0121–0130 passed')
    b.close()
