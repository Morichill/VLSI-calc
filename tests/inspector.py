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
    p.click('#code')
    p.fill('#editor','GRID DXSI=.01 XMAX=3\nSUBSTR ELEM=B CONC=1e15\nPARAMS NDEC=5\nPARAMS XLEN=16\nDEPOSIT OXTHI=.05um\nOXIDIZE TEMP=1000 TIME=2 MODE="Dry oxidation" PRES=1bar\nOXIDIZE TEMP=1000 TIME=2\nPLOT')
    p.click('#visual')
    p.locator('.PARAMS').last.click()
    assert 'Унаследовано' in p.inner_text('.defaults')
    p.click('.DEPOSIT')
    assert p.is_visible('.fieldTitle') and 'dₒₓ' in p.inner_text('#inspector')
    p.fill('#field0','100nm')
    p.select_option('#unit0','um')
    assert p.input_value('#field0')=='0.1um'
    p.click('#resetField0')
    assert p.input_value('#field0')=='.05um'
    p.fill('#field0','0,1um')
    p.click('#mini')
    p.wait_for_selector('#miniResult svg')
    assert '100' in p.inner_text('#miniResult')
    p.click('#apply')
    assert 'OXTHI=0.1um' in p.input_value('#editor')
    p.locator('.OXIDIZE').first.click()
    assert 'FNI(T)' in p.inner_text('.defaults')
    p.select_option('#field2','Inert ambient')
    assert not p.is_visible('#field3')
    p.click('#apply')
    assert 'PRES=' not in p.input_value('#editor')
    p.click('#bulkFields')
    p.select_option('#batchKey','TEMP')
    p.fill('#batchValue','950')
    p.click('#batchApply')
    assert p.input_value('#editor').count('TEMP=950')==2
    p.click('#run')
    p.wait_for_selector('#canvas svg')
    assert not errors,errors
    print('Inspector checks 0041–0050 passed')
    b.close()
