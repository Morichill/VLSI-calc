from playwright.sync_api import sync_playwright
from pathlib import Path
import sys

with sync_playwright() as pw:
    b=pw.chromium.launch(channel=sys.argv[1] if len(sys.argv)>1 else 'chrome')
    p=b.new_page(viewport={'width':1450,'height':920},offline=True)
    p.set_default_timeout(14000)
    errors=[]
    p.on('pageerror',lambda e:print(e) or errors.append(str(e)))
    p.goto(Path('ICECREM.html').resolve().as_uri())
    p.wait_for_selector('#canvas svg')
    p.click('#profiles')
    p.click('#seriesLab')
    assert p.locator('.runLine').count()==4
    assert p.locator('.runDelta').count()==3
    p.select_option('#labBase','1')
    assert '30' in p.inner_text('#labLegend')
    for k in ['ribbon','normArea','paintTemp','connectRefs','miniProfiles']:
        p.check('#'+k)
    p.fill('#relativeBars','5')
    p.press('#relativeBars','Tab')
    for cls in ['rangeBand','miniProfile','errorBar']:
        assert p.locator('.'+cls).count()>0,cls
    assert p.evaluate("""()=>{
      let s=materialProfile(comparedCurves()[0],"Si",true);
      return Math.abs(s.x.slice(1).reduce((v,x,i)=>v+(x-s.x[i])*(s.y[i]+s.y[i+1])/2,0)-1)<1e-9;
    }""")
    assert 'hsl(' in p.locator('.runLine').nth(1).get_attribute('stroke')
    p.select_option('#labRegion','SiO₂')
    assert 'NaN' not in p.inner_html('#labPlot')
    p.click('#holdRun')
    p.select_option('#labRegion','Si')
    assert p.locator('.linkRefs').count()>0
    p.click('#close')
    p.select_option('#example','lab')
    p.wait_for_selector('#canvas svg')
    p.click('#profiles')
    p.click('#seriesLab')
    p.select_option('#labSymbol','P')
    assert p.locator('.runLine').count()==6
    p.click('#clearRuns')
    assert p.locator('.runLine').count()==2
    assert not errors,errors
    print('Comparison checks 0131–0140 passed')
    b.close()
