from playwright.sync_api import sync_playwright
from pathlib import Path
import sys
with sync_playwright() as pw:
    b=pw.chromium.launch(channel=sys.argv[1] if len(sys.argv)>1 else 'chrome')
    p=b.new_page(viewport={'width':1360,'height':840},offline=True)
    p.set_default_timeout(8000)
    errors=[]
    p.on('pageerror',lambda e:print(e) or errors.append(str(e)))
    p.goto(Path('ICECREM.html').resolve().as_uri())
    p.wait_for_selector('#canvas svg')
    p.click('#code')
    p.fill('#editor','GRID DXSI=.01 XMAX=3\nSUBSTR ELEM=B CONC=1e15\nIMPLANT EN')
    p.press('#editor','End')
    p.locator('#hints button').filter(has_text='ENERGY').click()
    p.keyboard.type('120')
    p.locator('#hints button').filter(has_text='keV').click()
    assert p.input_value('#editor').endswith('ENERGY=120keV')
    assert 'ENERGY' in p.inner_text('#codeHelp')
    p.keyboard.type(' ENERGY=100')
    assert p.inner_text('#highlight .bad')=='ENERGY'
    p.click('#issues button')
    assert p.evaluate("document.querySelector('#editor').value.substring(document.querySelector('#editor').selectionStart,document.querySelector('#editor').selectionEnd)")=='ENERGY'
    sample='GRID DXSI=.01 XMAX=3\nSUBSTR ELEM=B CONC=1e15\nIMPLANT   ELEM=P    ENERGY =  120keV\n# keep KEY=VALUE\n   DOSE=1e14\nPLOT'
    p.fill('#editor',sample)
    p.click('.IMPLANT')
    assert p.is_visible('#editor') and p.input_value('#field1')=='120keV'
    p.fill('#field1','90keV')
    p.click('#apply')
    assert p.input_value('#editor')==sample.replace('120keV','90keV')
    p.click('#revision')
    assert '90keV' in p.inner_text('#routeDiff') and '120keV' in p.inner_text('#routeDiff')
    p.click('#close')
    p.click('#formatCode')
    assert 'ENERGY=90keV' in p.input_value('#editor')
    assert '# keep KEY=VALUE' in p.input_value('#editor')
    assert p.locator('#highlight .cmd').count()==4
    p.click('#visual')
    p.click('#run')
    p.wait_for_selector('#canvas svg')
    assert not errors,errors
    print('Editor checks 0031–0040 passed')
    b.close()
