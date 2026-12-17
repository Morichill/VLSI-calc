from playwright.sync_api import sync_playwright
from pathlib import Path
import sys
with sync_playwright() as pw:
    b=pw.chromium.launch(channel=sys.argv[1] if len(sys.argv)>1 else 'chrome')
    p=b.new_page(viewport={'width':1360,'height':840},offline=True)
    p.set_default_timeout(8000)
    errors=[]
    p.on('pageerror',lambda e:print(e) or errors.append(str(e)))
    p.on('dialog',lambda d:d.accept())
    p.goto(Path('ICECREM.html').resolve().as_uri())
    p.wait_for_selector('#canvas svg')
    assert p.get_attribute('#state','aria-live')=='polite'
    p.keyboard.press('Control+k')
    p.fill('#paletteSearch','пучок')
    assert 'IMPLANT' in p.inner_text('#paletteResults')
    p.check('#contrast')
    p.check('#check')
    p.check('#focus')
    assert p.is_visible('#overflowAlert')
    assert p.locator('#focusOrder span').count()>2
    p.check('#focus')
    p.uncheck('#focus')
    p.locator('#labelsSize').evaluate("el=>{el.value=130;el.dispatchEvent(new Event('input'))}")
    p.click('#content details summary')
    p.press('[data-key="export"]','Alt+x')
    assert p.input_value('[data-key="export"]')=='Alt+KeyX'
    p.keyboard.press('Escape')
    assert p.locator('#canvas text').first.evaluate("el=>parseFloat(el.style.fontSize)")>15
    assert p.evaluate("document.body.classList.contains('contrast')")
    p.click('.GRID')
    p.locator('.termHelp').first.click()
    p.select_option('#termLang','en')
    assert 'mesh' in p.inner_text('#termText')
    p.select_option('#termLang','zh')
    assert '网格' in p.inner_text('#termText') and 'RU' in p.inner_text('#content')
    p.keyboard.press('Escape')
    for lang in ('ru','en','zh'):
        p.select_option('#lang',lang)
        p.keyboard.press('Alt+n')
        p.wait_for_selector('#canvas svg')
        assert 'SUBSTR' in p.input_value('#editor')
        p.keyboard.press('Alt+x')
        with p.expect_download() as dl:
            p.locator('#content .choice').first.focus()
            p.keyboard.press('Enter')
        assert dl.value.suggested_filename.endswith('.csv')
        p.keyboard.press('Control+k')
        p.fill('#paletteSearch','wafer')
        assert 'SUBSTR' in p.inner_text('#paletteResults')
        p.keyboard.press('Escape')
    assert not errors,errors
    b.close()
    print('Access checks 0091–0100 passed')
