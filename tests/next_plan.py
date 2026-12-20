from pathlib import Path
import json,sys
from playwright.sync_api import sync_playwright

items=json.loads(Path('roadmap/next.json').read_text(encoding='utf8'))
assert [r['id'] for r in items]==list(range(1501,7501))
assert len(set(r['action'] for r in items))==6000
assert [r['id'] for r in items if r['status']=='completed' and r['evidence']]==[n for n in range(1501,6101) if n not in range(2309,2501,10) and n not in range(5110,5501,10)]
assert all(r['status']=='proposed' for r in items[4600:])
with sync_playwright() as driver:
    browser=driver.chromium.launch(channel=sys.argv[1] if len(sys.argv)>1 else 'chrome')
    page=browser.new_page(offline=True)
    page.goto(Path('roadmap/BSU-7500.html').resolve().as_uri())
    assert page.inner_text('#count').startswith('6000 ')
    assert page.locator('label').count()==50
    page.select_option('#deliveryFilter','yes')
    assert page.inner_text('#count').startswith('4540 ') and page.is_visible('#s1501')
    page.select_option('#deliveryFilter','no')
    assert page.inner_text('#count').startswith('1460 ') and page.is_visible('#s2309') and page.is_visible('#s2499') and page.is_visible('#s5110')
    page.select_option('#deliveryFilter','')
    page.fill('#search','6100')
    assert 'inverse_lab.cjs' in page.inner_text('body')
    page.fill('#search','5900')
    assert 'digital_lab.py' in page.inner_text('body')
    page.fill('#search','5509')
    assert 'solver-bench.md' in page.inner_text('body')
    page.fill('#search','5301')
    assert 'Heat 5301' in page.inner_text('body')
    page.fill('#search','5310')
    assert 'Требуется термограмма' in page.inner_text('body')
    page.fill('#search','')
    page.click('#next')
    page.check('#s1551')
    page.reload()
    page.select_option('#state','1')
    assert page.is_checked('#s1551')
    with page.expect_download() as dl:page.click('#save')
    page.click('#s1551')
    assert page.locator('label').count()==0
    page.set_input_files('#file',dl.value.path())
    page.wait_for_selector('#s1551:checked')
    page.select_option('#state','')
    page.select_option('#wave',index=2)
    assert page.inner_text('#count').startswith('1000 ')
    page.select_option('#wave','')
    page.fill('#search','7500')
    assert page.locator('label').count()==1 and page.is_visible('#s7500')
    print('6000 steps, offline search, paging, progress and backup passed')
    browser.close()
