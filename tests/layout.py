from pathlib import Path
import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(channel=sys.argv[1] if len(sys.argv)>1 else 'chrome')
    p=b.new_page(viewport={'width':1440,'height':900},offline=True)
    errors=[]
    p.on('pageerror',lambda e:print(e) or errors.append(str(e)))
    p.set_default_timeout(10000)
    p.goto(Path('ICECREM.html').resolve().as_uri())
    p.wait_for_selector('#canvas svg')
    p.click('#newTab')
    p.wait_for_selector('#canvas svg')
    p.click('[data-tab="0"]')
    p.wait_for_selector('#canvas svg')
    p.click('#layout')
    p.select_option('#pinTree','right')
    p.select_option('#pinInspector','left')
    assert p.locator('#processTree').bounding_box()['x']>p.locator('#properties').bounding_box()['x']
    p.check('#collapseTree')
    assert not p.is_visible('.op span')
    p.select_option('#sideBySide','1')
    assert 'SUBSTR' in p.inner_text('#secondCode')
    p.check('#projector')
    assert p.evaluate("document.body.classList.contains('projecting')")
    p.locator('#panelWidth').evaluate("el=>{el.value=337;el.dispatchEvent(new Event('input'))}")
    assert p.locator('#properties').bounding_box()['width']==337
    p.select_option('#workspace','student')
    assert not p.is_visible('#optimization')
    p.select_option('#workspace','researcher')
    assert p.is_visible('#optimization')
    assert p.locator('#properties').bounding_box()['width']==337
    p.select_option('#sideBySide','-1')
    with p.expect_popup() as popup:p.click('#chartPop')
    out=popup.value
    out.wait_for_selector('#copyChart svg')
    out.select_option('#stage','1')
    assert p.input_value('#stage')=='1'
    p.select_option('#quantity','net')
    out.wait_for_function("document.querySelector('#quantity').value==='net'")
    p.reload()
    p.wait_for_selector('#canvas svg')
    assert p.locator('#properties').bounding_box()['width']==337
    p.click('#layout')
    p.click('#defaultLayout')
    assert p.is_visible('.op span') and not p.is_visible('#secondDoc')
    assert p.locator('#properties').bounding_box()['width']!=337
    assert p.locator('#processTree').bounding_box()['x']==0
    assert not errors,errors
    print('Layout checks 0011–0020 passed')
    b.close()
