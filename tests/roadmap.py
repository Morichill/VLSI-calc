from pathlib import Path
import json, re, tempfile, sys
from playwright.sync_api import sync_playwright
root=Path('roadmap')
plan=json.loads((root/'plan.json').read_text(encoding='utf8'))
steps=plan['road']
completed=json.loads((root/'completed.json').read_text(encoding='utf8'))
assert sorted(map(int,completed))==list(range(1,len(completed)+1))
for label in completed.values():
    test=label.split(' ')[0]
    assert test.startswith('tests/') and Path(test).is_file(),label
for i,step in enumerate(steps,1):
    assert step['evidence']==completed.get(str((i+9)//10),'')
    assert step['status']==('yes' if i<=len(completed)*10 else 'no')
assert (root/'1500.md').read_text(encoding='utf8').count('✓ Готово')==10*len(completed)
assert len(steps)==len(set(s['action'] for s in steps))==1500
assert [int(x) for x in re.findall(r'^\| (\d{4}) \|',(root/'1500.md').read_text(encoding='utf8'),re.M)]==list(range(1,1501))
assert sorted(sum(plan['waves'],[]))==list(range(1,151))
for r in steps:
    assert r['step']==1 or r['before']==r['id']-1
assert len(set(r['ok'] for r in steps))==150
assert all(len([r for r in steps if r['section']==j])==100 for j in range(1,16))
with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
    browser=pw.chromium.launch(channel=sys.argv[1] if len(sys.argv)>1 else 'chrome')
    page=browser.new_page(viewport={'width':1360,'height':840},offline=True)
    errors=[]
    page.on('pageerror',lambda e:errors.append(e))
    page.on('dialog',lambda d:d.accept())
    page.set_default_timeout(8000)
    page.goto((root/'BSU-1500.html').resolve().as_uri())
    assert page.locator('[data-id]').count()==30
    assert page.inner_text('#count').startswith(str(sum(r['status']=='yes' for r in steps))+' ')
    assert page.is_checked('[data-id="1"] input[type=checkbox]')
    page.click('#next')
    assert '31–60' in page.inner_text('#summary')
    page.click('#prev')
    page.click('[data-wave="0"]')
    assert 'из 150' in page.inner_text('#summary')
    page.click('#clear')
    page.fill('#search','Шарфеттера')
    assert 'Гуммеля' in page.inner_text('#rows')
    page.fill('#search','1500')
    assert page.locator('[data-id]').count()==1
    page.check('[data-id="1500"] input[type=checkbox]')
    page.fill('[data-id="1500"] input[maxlength]','Проверка записи')
    with page.expect_download() as d:
        page.click('#save')
    f=Path(tmp)/'state.json';d.value.save_as(f)
    page.uncheck('[data-id="1500"] input[type=checkbox]')
    page.set_input_files('#file',str(f))
    page.wait_for_selector('.done')
    page.reload()
    page.select_option('#filter','yes')
    page.fill('#search','1500')
    assert page.input_value('[data-id="1500"] input[maxlength]')=='Проверка записи'
    page.click('#compare')
    assert page.locator('#refs section').count()==19
    page.click('#plan')
    page.click('#clear')
    page.select_option('#section','13')
    assert 'из 100' in page.inner_text('#summary')
    page.set_viewport_size({'width':390,'height':844})
    assert page.evaluate('document.documentElement.scrollWidth')<=390
    assert not errors,errors
    browser.close()
print('Roadmap tests passed')
