from pathlib import Path
import json,sys,tempfile
from playwright.sync_api import sync_playwright
with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
    browser=pw.chromium.launch(channel=sys.argv[1] if len(sys.argv)>1 else 'chrome')
    page=browser.new_page(viewport={'width':1360,'height':840},offline=True)
    errors=[]
    page.on('pageerror',lambda e: print(e) or errors.append(str(e)))
    page.on('dialog',lambda d:d.accept())
    page.set_default_timeout(9000)
    page.goto(Path('ICECREM.html').resolve().as_uri())
    def ready():
        page.wait_for_selector('#canvas svg, #error:not([hidden])')
        assert not page.is_visible('#error'),page.inner_text('#error')
    ready()
    root=Path(tmp)/'demo'
    recipe='GRID DXSI=.01 XMAX=1\nDATA FILE="values/a.REF" MODE="Load: Experimental profiles"\nPLOT'
    def data(n):
        return f'test\n\n\n0\nB\n0 {n}e15\n1 {n}e15\n1e30 1e30\n'
    for n in (1,2):
        path=root/str(n)
        (path/'values').mkdir(parents=True)
        (path/'run.ice').write_text(recipe)
        (path/'values'/'a.REF').write_text(data(n))
    page.click('#project')
    with page.expect_file_chooser() as choice:
        page.click('#folderIce')
    choice.value.set_files(str(root))
    page.wait_for_selector('[data-tab="2"]')
    ready()
    assert '1.00e15' in page.inner_text('#metrics'),page.inner_text('#metrics')
    page.click('[data-tab="2"]')
    ready()
    assert '2.00e15' in page.inner_text('#metrics'),page.inner_text('#metrics')
    page.click('#project')
    assert 'values/a.ref' in page.inner_text('#deps') and 'байт' in page.inner_text('#deps')
    with page.expect_download() as dl:
        page.click('#writeProject')
    project=Path(tmp)/'test.vlsi'
    dl.value.save_as(project)
    items=json.loads(project.read_text(encoding='utf8'))['routes']
    assert len(items)==3 and items[2]['files']['values/a.ref'].replace('\r','')==data(2)
    page.click('#code')
    page.fill('#editor',recipe.replace('values','gone'))
    page.click('#project')
    assert 'gone/a.ref' in page.inner_text('.lost')
    with page.expect_file_chooser() as choice:
        page.click('#rebind')
    choice.value.set_files(str(root/'1'/'values'))
    page.wait_for_selector('#deps .lost',state='detached')
    page.click('#close')
    page.click('#visual')
    page.click('#run')
    ready()
    assert '1.00e15' in page.inner_text('#metrics'),page.inner_text('#metrics')
    page.evaluate("""() => {
      const dt=new DataTransfer();
      dt.items.add(new File(['test\\n\\n\\n0\\nB\\n0 3e15\\n1 3e15\\n1e30 1e30\\n'],'other.ref'));
      document.querySelector('.DATA').dispatchEvent(new DragEvent('drop',{dataTransfer:dt}));
    }""")
    page.wait_for_function("document.querySelector('#editor').value.includes('other.ref')")
    page.click('#run')
    ready()
    assert '3.00e15' in page.inner_text('#metrics'),page.inner_text('#metrics')
    page.reload()
    page.click('#recover')
    page.click('#draftRestore')
    ready()
    assert '3.00e15' in page.inner_text('#metrics'),page.inner_text('#metrics')
    page.click('#project')
    page.click('[data-recent="0"]')
    ready()
    assert '2.00e15' in page.inner_text('#metrics'),page.inner_text('#metrics')
    page.click('#newTab')
    ready()
    page.set_input_files('#files',str(project))
    page.wait_for_selector('[data-tab="3"]',state='detached')
    ready()
    assert '2.00e15' in page.inner_text('#metrics'),page.inner_text('#metrics')
    assert not errors,errors
    browser.close()
    print('Project checks 0001–0010 passed')
