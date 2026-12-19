from pathlib import Path
from playwright.sync_api import sync_playwright
import sys,tempfile
with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
    b=pw.chromium.launch(channel=sys.argv[1] if len(sys.argv)>1 else 'chrome')
    p=b.new_page(viewport={'width':1360,'height':840},offline=True)
    p.set_default_timeout(10000)
    errors=[]
    p.on('pageerror',lambda e:print(e) or errors.append(str(e)))
    p.goto(Path('ICECREM.html').resolve().as_uri())
    p.wait_for_selector('#canvas svg')
    files={
        'run.ice':'GRID DXSI=.01 XMAX=2\nSUBSTR ELEM=B CONC=1e15\nMACRO FILE=a.mac\nMACRO FILE=b.mac\nDEPOSIT OXTHI=500nm\nPLOT',
        'a.mac':'MACRO FILE=anneal.mac D=50nm',
        'b.mac':'MACRO FILE=anneal.mac D=120nm',
        'anneal.mac':'#@param D:length\n#@local X:length={{D}}\nDEPOSIT OXTHI={{X}}\nOXIDIZE TEMP=900 TIME=.1\nDEPOSIT OXTHI=200nm\nETCH OXTHI={{X}}\nPLOT'
    }
    def load():
        for name,text in files.items():(Path(tmp)/name).write_text(text)
        p.set_input_files('#files',[str(Path(tmp)/name) for name in files])
    def trace():
        p.click('#services')
        p.click('[data-action="macroTrace"]')
    load()
    p.wait_for_function("document.getElementById('subtitle').textContent==='run.ice'")
    p.wait_for_selector('#canvas svg')
    assert '500' in p.inner_text('#metrics')
    trace()
    p.locator('[data-trace="7"]').click()
    stack=p.inner_text('#callStack')
    assert 'b.mac' in stack and 'anneal.mac #2' in stack and 'X=120nm' in stack,stack
    with p.expect_download() as dl:p.click('#saveExpanded')
    text=dl.value.path().read_text()
    assert 'MACRO' not in text and 'OXTHI=120nm' in text and 'OXTHI=50nm' in text
    with p.expect_download() as flat:p.click('#winExport')
    ice=flat.value.path().read_bytes()
    assert b'ELEM=Boron' in ice and b'OXTHI=0.05um\r\n' in ice and b'MACRO' not in ice
    assert not p.evaluate('s=>winRead(s).errors',ice.decode())
    p.click('#runIf')
    p.wait_for_selector('#canvas svg')
    assert '120' in p.inner_text('#metrics') and '#2' in p.inner_text('#state')
    trace()
    p.click('#stepOut')
    p.wait_for_selector('#canvas svg')
    assert p.locator('#legend button').count()==2
    assert p.evaluate(r'''()=>expandICE('MACRO\r FILE=ok.mac\rEND\rMACRO FILE=missing.mac',{'ok.mac':'GRID'},iceKey).text''')=='GRID\nEND'
    files['a.mac']='MACRO\n* comment\n FILE=anneal.mac\n D=100s'
    load()
    p.wait_for_selector('#error:not([hidden])')
    assert 'length' in p.inner_text('#error')
    files['a.mac']='MACRO FILE=b.mac'
    files['b.mac']='MACRO FILE=a.mac'
    load()
    p.wait_for_function("document.getElementById('error').textContent.includes('↻')")
    assert 'a.mac' in p.inner_text('#error') and 'b.mac' in p.inner_text('#error')
    assert not errors,errors
    print('Macro checks 0051–0060 passed')
    b.close()
