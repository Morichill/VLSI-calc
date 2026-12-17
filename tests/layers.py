from playwright.sync_api import sync_playwright
from pathlib import Path
import sys

with sync_playwright() as pw:
    b=pw.chromium.launch(channel=sys.argv[1] if len(sys.argv)>1 else 'chrome')
    p=b.new_page(viewport={'width':1440,'height':920},offline=True)
    p.set_default_timeout(14000)
    errors=[]
    p.on('pageerror',lambda e:print(e) or errors.append(str(e)))
    p.goto(Path('ICECREM.html').resolve().as_uri())
    p.wait_for_selector('#canvas svg')
    p.click('#code')
    p.fill('#editor','GRID DXSI=.01 XMAX=3\nSUBSTR ELEM=B CONC=1e15 WAFTHI=500um\nDEPOSIT OXTHI=5nm\nIMPLANT ELEM=P ENERGY=150keV DOSE=1e15cm^-2\nPLOT')
    p.click('#run')
    p.click('#visual')
    p.wait_for_selector('#canvas svg')
    p.click('#layerLab')
    assert '5 нм' in p.inner_text('#crossView') and '500 мкм' in p.inner_text('#crossView'),p.inner_text('#crossView')
    assert p.locator('.film').count()==2
    assert p.locator('.layerProfile').count()==2
    assert p.locator('.originalLevel').count()==1
    assert p.locator('.layerRuler').count()==2
    assert p.locator('.beamArrow').count()>0
    p.check('#maskLayer')
    assert p.locator('.maskLayer').count()==1
    p.check('#meshCrop')
    assert 'Видимая глубина' in p.inner_text('#crossView')
    if len(sys.argv)>2:p.screenshot(path=sys.argv[2])
    p.uncheck('#meshCrop')
    p.uncheck('#layerScale')
    h=p.evaluate("[...document.querySelectorAll('.film rect:first-child')].map(e=>+e.getAttribute('height'))")
    assert abs(h[1]/h[0]-1e5)<.1,h
    p.check('#layerScale')
    p.click('#addFilm')
    assert p.locator('.film').count()==3
    before=p.get_attribute('.selectedBoundary','d')
    p.select_option('#highlightBoundary','0')
    assert p.get_attribute('.selectedBoundary','d')!=before
    p.select_option('#layerInput select','polyPhase')
    assert 'phasepolyPhase' in p.locator('.film').first.inner_html()
    assert not errors,errors
    print('Layer checks 0141–0150 passed')
    b.close()
