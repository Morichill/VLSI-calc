from playwright.sync_api import sync_playwright
from pathlib import Path
import sys
with sync_playwright() as pw:
    b=pw.chromium.launch(channel=sys.argv[1] if len(sys.argv)>1 else 'chrome')
    p=b.new_page(viewport={'width':1360,'height':840},offline=True)
    p.set_default_timeout(10000)
    errors=[]
    p.on('pageerror',lambda e:print(e) or errors.append(str(e)))
    p.goto(Path('ICECREM.html').resolve().as_uri())
    p.wait_for_selector('#canvas svg')
    def observe():
        p.click('#services')
        p.click('[data-action="debuggerLabel"]')
    p.click('#code')
    recipe='GRID DXSI=.01 XMAX=3\nSUBSTR ELEM=B CONC=1e15\nOXIDIZE TEMP=1000 TIME=3 MODE="Dry oxidation"\nDEPOSIT OXTHI=.1\nPLOT'
    p.fill('#editor',recipe)
    observe()
    p.fill('#threshold','5')
    p.click('#startWatch')
    p.wait_for_selector('#canvas svg')
    observe()
    assert 'Пересечение' in p.inner_text('#reason')
    assert '41' in p.inner_text('#ticks summary')
    assert '1.00e15' in p.inner_text('#watchTable')
    p.select_option('#procedureFilter','OXIDI')
    assert p.locator('[data-event]').count()==1
    p.check('#onlyWarning')
    assert p.locator('[data-event]').count()==0
    p.uncheck('#onlyWarning')
    p.click('#resume')
    p.wait_for_selector('[data-tab="1"]')
    p.wait_for_selector('#canvas svg')
    assert 'STAT-R FILE' in p.input_value('#editor') and '100' in p.inner_text('#metrics')
    p.click('[data-tab="0"]')
    p.wait_for_selector('#canvas svg')
    continuous=p.inner_text('#metrics')
    p.click('[data-tab="1"]')
    p.wait_for_selector('#canvas svg')
    assert p.inner_text('#metrics')==continuous
    p.click('#code')
    p.fill('#editor',recipe.replace('DEPOSIT OXTHI=.1','DEPOSIT OXTHI=-1'))
    observe()
    p.fill('#threshold','')
    p.click('#startWatch')
    p.wait_for_selector('#error:not([hidden])')
    observe()
    assert 'VALUE' in p.inner_text('#reason')
    assert 'OXTHI=-1' in p.text_content('#content details pre')
    p.click('#replayLast')
    p.wait_for_selector('#canvas svg')
    assert 'OXIDIZE' in p.input_value('#editor') and 'DEPOSIT' not in p.input_value('#editor')
    assert not errors,errors
    b.close()
    print('Debugger checks 0061–0070 passed')
