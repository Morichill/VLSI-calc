"""Cross-check documentation, offline client and export, without external services."""
from pathlib import Path
import json
import re
import subprocess
import sys
import tempfile

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
folder = root / 'roadmap' / 'fab'
with tempfile.TemporaryDirectory() as tmp:
    path = Path(tmp) / 'plan.json'
    subprocess.run([sys.executable,'tools/fab_plan.py','--check','--json',str(path)],check=True,cwd=root)
    tasks = json.loads(path.read_bytes())
assert [r['id'] for r in tasks] == list(range(7501,22501))
assert len({r['section'] for r in tasks}) == 50
assert len({(r['section'],r['topic']) for r in tasks}) == 500
for a,b in zip(tasks[::2],tasks[1::2],strict=True):
    assert a['kind']=='feature' and b['kind']=='test'
    assert a['id']==b['requires'] and a['acceptance']==b['action']
for i in range(10):
    md=(folder/f'{i+1:02}.md').read_text(encoding='utf8')
    data=re.findall(r'^- \[([ x])\] (\d+) (.+)$',md,re.M)
    for (state,n,text),r in zip(data,tasks[i*1500:(i+1)*1500],strict=True):
        assert int(n)==r['id'] and (state=='x')==bool(r['evidence'])
        expected=('Автотест · ' if r['kind']=='test' else '')+r['action']
        assert text==expected+(' · '+r['evidence'] if r['evidence'] else '')
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel=sys.argv[1] if len(sys.argv)>1 else 'chrome')
    p=browser.new_page(offline=True)
    p.set_default_timeout(4000)
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.goto((folder/'BSU-22500.html').as_uri())
    p.wait_for_selector('#s7501')
    js=p.evaluate('rows.map(r=>[r.id,r.m.name,r.topic,r.metric,r.kind,r.text,r.check])')
    for actual,r in zip(js,tasks,strict=True):
        assert actual==[r[k] for k in ('id','section','topic','metric','kind','action','acceptance')]
    p.select_option('#filter','done')
    assert p.inner_text('#count').endswith('из '+str(sum(bool(r['evidence']) for r in tasks)))
    p.fill('#query','7801-9000')
    assert p.inner_text('#count').endswith('из 1200')
    p.fill('#query','9001-10500')
    assert p.inner_text('#count').endswith('из 1500')
    p.fill('#query','10501-12000')
    assert p.inner_text('#count').endswith('из 1500')
    p.fill('#query','12001-13500')
    assert p.inner_text('#count').endswith('из 1500')
    p.fill('#query','13501-15000')
    assert p.inner_text('#count').endswith('из 1500')
    p.fill('#query','15001-16500')
    assert p.inner_text('#count').endswith('из 1500')
    p.fill('#query','16501-18000')
    assert p.inner_text('#count').endswith('из 1500')
    p.fill('#query','18001-19500')
    assert p.inner_text('#count').endswith('из 1500')
    p.fill('#query','19501-21000')
    assert p.inner_text('#count').endswith('из 1500')
    p.fill('#query','21001-22500')
    assert p.inner_text('#count').endswith('из 1500')
    p.click('#clear')
    p.click('#next')
    assert p.is_visible('#s7531')
    p.click('#prev')
    p.check('#s7501')
    p.reload()
    assert p.is_checked('#s7501')
    with p.expect_download() as dl:
        p.click('#save')
    p.uncheck('#s7501')
    p.set_input_files('#file',dl.value.path())
    p.wait_for_selector('#s7501:checked')
    p.set_input_files('#file',dict(name='bad.json',mimeType='application/json',
        buffer=b'{"format":"vlsi.fab.7501.v1","ids":[7502,7500]}'))
    p.wait_for_function("document.querySelector('#msg').textContent.includes('Неверный')")
    assert not p.is_checked('#s7502')
    p.select_option('#wave','9')
    assert p.is_visible('#s21001') and p.locator('#mod option').count()==6
    p.fill('#query','NIEL')
    assert p.locator('.row').count()==30
    p.click('#clear')
    p.fill('#query','22498–22500')
    assert p.locator('.row').count()==3
    p.select_option('#filter','test')
    assert p.locator('.row').count()==2
    p.set_viewport_size(dict(width=360,height=740))
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert not errors,errors
    browser.close()
print('15000 entries, 7500 pairs, Markdown, JSON, offline filters and progress OK')
