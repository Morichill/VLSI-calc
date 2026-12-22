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
    # Cross-check the envelope on staggered grids using the cursor interpolator.
    p.evaluate("""()=>{
      comparedCurves=()=>Array.from({length:3},(_,j)=>({
        x:[0,1,2,3].map(x=>x+j*.25),y:[2,5,1,3].map(y=>y+j),
        refs:[],no:0,ox:0,name:'P'+j,symbol:'P',temperature:900+j
      }));
      $('seriesLab').onclick();
    }""")
    p.check('#ribbon')
    for base in range(3):
        p.select_option('#labBase',str(base))
        assert p.evaluate("""()=>{
          const rows=comparedCurves(),base=rows[+$('labBase').value];
          const xs=base.x.filter(x=>x>=.5&&x<=3);
          const edge=f=>xs.map(x=>[78+x/3.5*706,205-180*f(...rows.map(s=>meterValue(s,x,false)))/7].join(','));
          return document.querySelector('.rangeBand').getAttribute('points')===
            edge(Math.max).concat(edge(Math.min).reverse()).join(' ');
        }""")
    assert not errors,errors
    print('Comparison checks 0131–0140 passed')
    b.close()
