import json,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0,'tools')
from reduce import minimize
case='TITLE TITLE="Example"\nGRID DXSI=.01 XMAX=2\nSUBSTR ELEM=B\n  CONC=1e15\nPLOT'
assert minimize(case,lambda s:'GRID' in s and 'CONC' in s)=='GRID DXSI=.01 XMAX=2\nSUBSTR ELEM=B\n  CONC=1e15\n'
data=json.loads(Path('src/report.js').read_text().split('const verification=')[1].strip(';\n'))
assert all(x==y for call in data['checks'] for a,x,y in call[-1])
assert all(0<=hit<=count for hit,count in data['coverage'].values())
assert {c[0] for c in data['checks']}=={7,8,9}
with sync_playwright() as pw:
    b=pw.chromium.launch(channel=sys.argv[1] if len(sys.argv)>1 else 'chrome')
    p=b.new_page(viewport={'width':1360,'height':840},offline=True)
    p.set_default_timeout(15000)
    errors=[]
    p.on('pageerror',lambda e:print(e) or errors.append(str(e)))
    p.goto(Path('ICECREM.html').resolve().as_uri())
    p.wait_for_selector('#canvas svg')
    def view():
        p.click('#services')
        p.click('[data-action="compat"]')
    view()
    assert 'Нет замечаний' in p.text_content('#compat-dialect'),p.text_content('#compat-dialect')
    assert p.locator('#compat-codes tr').count()==22
    assert '749A4' in p.text_content('#compat-addresses')
    assert 'Float32' in p.text_content('#compat-precision')
    assert 'ELEM' in p.text_content('#compat-resets')
    assert 'PLOTER' in p.text_content('#compat-checks')
    assert 'OXID2' in p.text_content('#compat-branches')
    p.click('#kernelPanel summary')
    for _ in range(2):
        p.click('#checkKernel')
        p.wait_for_function("!document.querySelector('#checkKernel').disabled")
        report=p.inner_text('#kernelResult')
        assert all(check in report for check in ['OXID1 × 25','OXID2 × 9','OXITRI × 9','EPI × 6']),report
        assert all(check in report for check in ['RESDEP × 12','SESTRT × 14','UTH × 12','CNIEFF × 20','UMOD × 51','CHASUM × 12','SENSIT × 6','ANPASS × 5']),report
        assert 'CUMIN × 245' in report and ' = 0' in report and '22-MAI-96' in report,report
    p.check('#strictICE')
    p.click('#close')
    for example in ('ex7','ex9'):
        p.select_option('#example',example)
        p.wait_for_selector('#canvas svg,#error:not([hidden])')
        assert not p.is_visible('#error'),p.inner_text('#error')
    p.click('#code')
    p.fill('#editor','GRID DXSI=10nm XMAX=1\nSUBSTR ELEM=B CONC=1e15\nPLOT')
    view()
    assert 'nm' in p.text_content('#compat-dialect')
    p.click('#close')
    p.click('#run')
    p.wait_for_selector('#error:not([hidden])')
    assert '4.3' in p.inner_text('#error')
    raw='GRID DXSI=.01um XMAX=1um\nSUBSTR ELEM="Boron" CONC=1e15\nPLOT'
    p.fill('#editor',raw)
    view()
    p.check('#legacyReadEOF')
    p.click('#close')
    p.click('#run')
    p.wait_for_function("(s)=>calculationPassportRun?.input.source===s", arg=raw.removesuffix('PLOT'))
    assert p.input_value('#editor')==raw
    view()
    p.uncheck('#legacyReadEOF')
    p.click('#close')
    p.click('#run')
    p.wait_for_function("(s)=>calculationPassportRun?.input.source===s", arg=raw)
    p.select_option('#lang','en')
    view()
    p.click('#iceBench')
    p.select_option('#icePage','CP1252')
    assert p.input_value('#icePage')=='CP1252'
    western='TITLE TITLE="Étalon – série µ"\r\nDATA FILE="mesuré €1.sta"\r\n'
    p.locator('#iceFile').set_input_files({'name':'western.ice','mimeType':'text/plain','buffer':western.encode('cp1252')})
    p.wait_for_function("(s)=>document.querySelector('#iceDraft').value===s",arg=western.replace('\r\n','\n'))
    assert 'cp1252' in p.inner_text('#iceStatus')
    assert 'No issues' in p.inner_text('#iceStatus')
    p.click('#iceTest')
    with p.expect_download() as save:
        p.click('#iceExport')
    assert save.value.suggested_filename=='process-cp1252.ice'
    assert save.value.path().read_bytes()==(
        'TITLE    TITLE="Étalon – série µ" \r\nDATA     FILE="mesuré €1.sta" \r\n').encode('cp1252')
    p.fill('#iceDraft','TITLE TITLE="硅"')
    p.click('#iceTest')
    assert p.is_disabled('#iceExport') and p.is_enabled('#iceInsert')
    assert 'U+7845' in p.inner_text('#iceCheck')
    data=b'TITLE TITLE="ok"\r\nDATA FILE =\t   "uncLOSED\r\n'
    p.locator('#iceFile').set_input_files({'name':'quote.ice','mimeType':'text/plain','buffer':data})
    p.wait_for_function("document.querySelector('#iceStatus').textContent.includes('column 20')")
    mark=p.locator('#iceInspection mark')
    assert mark.count()==1 and mark.inner_text()=='"'
    assert not errors,errors
    print('Compatibility checks 0081–0090 passed')
    b.close()
