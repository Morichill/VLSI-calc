"""Profiles of boron and phosphorus before and after the anneal."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import sys

with sync_playwright() as pw:
    b=pw.chromium.launch(channel=sys.argv[1] if len(sys.argv)>1 else 'chrome')
    p=b.new_page(viewport={'width':1460,'height':900},offline=True)
    p.set_default_timeout(12000)
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.goto(Path('ICECREM.html').resolve().as_uri())
    p.wait_for_selector('#canvas svg')
    p.select_option('#example','lab')
    p.wait_for_selector('#canvas svg')
    p.click('#profiles')
    p.select_option('#quantity','both')
    assert p.locator('.profileLine').count()==8
    assert p.locator('.profileLine[stroke-dasharray="7,4"]').count()==4
    p.click('#profileOptions')
    for k in ['dopantMarks','nodeMarks','typeChanges','endNames']:
        p.check('#'+k)
    p.fill('#measureFloor','1e16')
    p.click('#applyProfile')
    for name in ('donor','acceptor','meshPoint','typeChange','endName','belowLimit'):
        assert p.locator('#canvas .'+name).count(),name
    assert p.locator('.profileLine').first.get_attribute('d').count('M')==2
    assert p.evaluate("typeCrossings(current).every(x=>x>current.ox&&x<1)")
    p.select_option('#quantity','fraction')
    assert p.inner_text('#scale')=='lin'
    assert p.evaluate("""series(selected()).every((s,k)=>s.y.every((v,i)=>{
       const r=selected()[Math.floor(k/2)],c=r.curves[k%2];
       return i<r.no||c.y[i]<=0?v===null:Math.abs(v*c.y[i]/100-c.active[i])<=1e-12*Math.max(1,c.active[i]);
    }))""")
    p.click('#view')
    assert '—' in p.inner_text('#canvas tbody tr:first-child')
    p.click('#view')
    p.select_option('#quantity','signedNet')
    assert p.inner_text('#scale')=='±log'
    assert p.evaluate("""series(selected()).every(s=>Math.max(...s.y)>1e18&&s.y.at(-1)<0)""")
    assert 'NaN' not in p.inner_html('#canvas')
    p.select_option('#quantity','net')
    assert p.evaluate("series(selected()).every((s,j)=>s.y.every((v,i)=>v===Math.abs(netDoping(selected()[j])[i])))")
    p.click('#profileOptions')
    p.uncheck('#splitBoundary')
    p.click('#applyProfile')
    assert p.locator('.profileLine').first.get_attribute('d').count('M')==1
    for code in ('zh','en','ru'):
        p.select_option('#lang',code)
        assert p.get_attribute('#profileOptions','aria-label')!='profileOptions'
    assert not errors,errors
    print('Profile checks 0101–0110 passed')
    b.close()
