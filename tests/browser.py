"""Offline acceptance tests. Requires Playwright and a local Chromium browser."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys,tempfile
with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
    browser=pw.chromium.launch(channel=sys.argv[1] if len(sys.argv)>1 else 'chrome')
    page=browser.new_page(viewport={'width':1360,'height':840},offline=True)
    errors=[]
    page.on('pageerror',lambda e: errors.append(e))
    page.on('console',lambda msg: print(msg.text) if msg.type=='error' else None)
    page.goto(Path('ICECREM.html').resolve().as_uri())
    def ready():
        page.wait_for_selector('#canvas svg, #error:not([hidden])',timeout=20000)
        assert not page.is_visible('#error'),page.inner_text('#error')
    ready()
    if len(sys.argv)>2:page.screenshot(path=sys.argv[2])
    assert page.locator('#legend button').count()==4
    assert page.locator('#canvas circle').count()>100
    page.select_option('#lang','zh')
    assert page.inner_text('h1')=='浓度分布'
    page.select_option('#lang','en')
    page.select_option('#stage','1')
    page.click('#analysis')
    assert 'RMSE' in page.inner_text('#content')
    page.click('#close')
    page.click('#view')
    assert page.locator('#canvas tbody tr').count()==309
    page.click('#view')
    for j,ext in enumerate(['csv','out','svg']):
        page.click('#export')
        with page.expect_download() as d:
            page.locator('.choice').nth(j).click()
        target=Path(tmp)/('results.'+ext)
        d.value.save_as(target)
        assert target.stat().st_size>500
    page.set_input_files('#files',str(Path(tmp)/'results.out'))
    page.wait_for_function("document.getElementById('subtitle').textContent==='profile.ice'")
    ready()
    assert page.locator('#legend button').count()==1
    page.select_option('#example','ex7')
    ready()
    page.select_option('#example','ex9')
    ready()
    page.click('#export')
    with page.expect_download() as d:
        page.locator('.choice').filter(has_text='.sta').click()
    state=Path(tmp)/'roundtrip.sta'
    d.value.save_as(state)
    assert 'ICECREM Programmstatus' in state.read_text()
    page.set_input_files('#files',str(state))
    page.wait_for_function("document.getElementById('subtitle').textContent==='profile.ice'")
    ready()
    assert '9.011' in page.inner_text('#summary')
    page.select_option('#example','ex9')
    ready()
    page.click('#electro')
    page.select_option('#quantity','phi')
    assert page.is_disabled('#scale')
    assert 'V' in page.inner_text('#dashboard')
    page.click('#view')
    assert page.locator('#canvas tbody tr').count()>100
    page.click('#view')
    page.click('#visual')
    page.click('#ramp')
    assert page.locator('#wafer svg').count()==1
    page.click('#slice')
    page.select_option('#example','fit')
    ready()
    page.click('#sensitivity')
    assert 'Vth' in page.inner_text('#dashboard')
    page.click('#optimization')
    assert page.locator('.best').count()>=1
    page.click('#configure')
    page.fill('#goalVal','0.09')
    page.click('#goStudy')
    page.wait_for_selector('[data-best]')
    page.click('[data-best]')
    ready()
    assert '0.09' in page.input_value('#editor')
    page.click('#undo')
    assert '0.05um[S]' in page.input_value('#editor')
    page.click('#redo')
    assert '0.05um[S]' not in page.input_value('#editor')
    page.on('dialog',lambda d:d.accept())
    page.select_option('#example','lab')
    ready()
    page.click('.IMPLANT')
    page.fill('#field1','120keV')
    page.click('#apply')
    page.click('#run')
    ready()
    page.click('#code')
    assert '120keV' in page.input_value('#editor')
    page.fill('#editor','GRID DXSI=1 XMAX=3\nUNKNOWN')
    page.click('#run')
    page.wait_for_selector('#error:not([hidden])')
    assert 'UNKNOWN' in page.inner_text('#error')
    page.set_input_files('#files',[str(Path('Icecrem')/f) for f in ['ex8.ice','ex8.rf1','ex8.rf2']])
    page.wait_for_function("document.getElementById('subtitle').textContent==='ex8.ice'")
    ready()
    page.set_viewport_size({'width':390,'height':844})
    assert page.evaluate('document.documentElement.scrollWidth')<=390
    assert not errors,errors
    browser.close()
    print('Browser tests passed')


