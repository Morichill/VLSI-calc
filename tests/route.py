from pathlib import Path
import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(channel=sys.argv[1] if len(sys.argv)>1 else 'chrome')
    p=b.new_page(viewport={'width':1440,'height':900},offline=True)
    errors=[]
    p.on('pageerror',lambda e:print(e) or errors.append(str(e)))
    p.set_default_timeout(8000)
    p.goto(Path('ICECREM.html').resolve().as_uri())
    p.wait_for_selector('#canvas svg')
    p.click('#code')
    text='GRID DXSI=.01 XMAX=3\nSUBSTR ELEM=B CONC=1e15\nOXIDIZE TEMP=1000 TIME=5min\nPLOT\nOXIDIZE TEMP=950 TIME=60s\nPLOT\nEND'
    p.fill('#editor',text)
    p.click('#visual')
    p.click('.moduleBar')
    assert not p.is_visible('.OXIDIZE')
    p.click('.moduleBar')
    p.locator('.OXIDIZE').first.click()
    p.click('#routes')
    p.select_option('#groupTo','5')
    assert '6 ' in p.inner_text('#minutes')
    assert '3 OXIDIZE' in p.text_content('#content ol')
    p.select_option('#groupTo','3')
    p.fill('#moduleName','anneal')
    p.click('#makeGroup')
    original=p.input_value('#editor')
    assert '#@module anneal' in original
    p.drag_and_drop('.moduleBar','.END')
    moved=p.input_value('#editor')
    assert moved.index('950')<moved.index('1000'),moved
    p.click('#undo')
    assert p.input_value('#editor')==original
    p.locator('.OXIDIZE').first.click()
    p.click('#routes')
    p.click('#skip')
    assert p.is_visible('.skipped')
    assert p.locator('.PLOT.stale').count()==2
    p.click('.skipped')
    assert p.input_value('#editor')==original
    p.locator('.PLOT').first.click()
    p.click('#routes')
    p.click('#fork')
    p.wait_for_selector('#canvas svg')
    assert p.is_visible('.branchName') and p.locator('.opNo').count()==4
    assert '950' not in p.input_value('#editor')
    p.click('#routes')
    assert '950' in p.inner_text('#routeDiff')
    assert not errors,errors
    print('Route checks 0021–0030 passed')
    b.close()
