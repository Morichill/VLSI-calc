"""Exercise the lab ribbon, measurement bytes, real chemical/electrical channels and fits."""
from science import studio
import base64
import json
import math

with studio() as p:
    def export():
        assert p.is_enabled('#sheetJSON'),p.inner_text('#sheetError')
        with p.expect_download() as dl:p.click('#sheetJSON')
        return json.loads(dl.value.path().read_text(encoding='utf8'))

    for code,title in [('ru','Импорт измерений'),('en','Import measurements'),('zh','导入测量')]:
        p.select_option('#lang',code)
        p.click('#research')
        assert p.inner_text('#dialogTitle')==title
        for name in 'measureImport simsSrp factorPlan seriesLab sensitivityLab profileFit tradeoff uncertainty identify validateModel'.split():
            p.click('#'+name+'Lab')
            assert p.inner_text('#dialogTitle')==p.inner_text('#'+name+'Lab')
            assert p.is_enabled('#sheetJSON') and p.is_enabled('#sheetCSV'),(code,name,p.inner_text('#sheetError'))
        p.click('#close')
    p.click('#research')
    raw='глубина;C;σ\r\n0,1;1,2;0,01\r\n0,2;2;0,02\r\n'.replace('σ','с').encode('cp1251')
    p.set_input_files('#rawFile',dict(name='данные.csv',mimeType='text/csv',buffer=raw))
    p.wait_for_function("document.getElementById('rawPreview').textContent.includes('глубина')")
    assert p.is_disabled('#sheetJSON')
    p.select_option('#measureImport_xu','0.001')
    p.click('#schemaSave')
    p.select_option('#measureImport_xu','1')
    p.click('#schemaRead')
    p.click('#sheetRun')
    data=export()
    assert data['rows'][0]['x']==.0001 and base64.b64decode(data['original']['base64'])==raw
    with p.expect_download() as dl:p.click('#rawSave')
    assert dl.value.path().read_bytes()==raw
    p.click('#tradeoffLab')
    with p.expect_download() as dl:p.click('#tradeRoute')
    route=dl.value.path().read_text(encoding='utf8')
    p.click('#close')
    def simulate(route,condition):
        p.click('#code')
        p.fill('#editor',route)
        p.click('#run')
        p.wait_for_function(condition,timeout=60000)
        p.click('#visual')
        p.click('#research')
    simulate(route,"selected().at(-1)?.curves?.length===2 && selected().at(-1)?.electric?.sigma?.length>1")
    p.click('#simsSrpLab')
    p.select_option('#simsSrp_source','route')
    p.fill('#simsSrp_blur','0')
    p.click('#sheetRun')
    row=export()['rows'][0]
    expected=p.evaluate("()=>{const s=selected().at(-1);return [Math.abs(s.curves[0].y[s.no]),s.electric.sigma[0]]}")
    assert math.isclose(row['chemical'],expected[0],rel_tol=1e-5) and math.isclose(row['sigma'],expected[1],rel_tol=1e-5)
    p.click('#close')
    simulate("GRID DXSI=.02 XMAX=3\nSUBSTR ELEM=B CONC=1e15[S]\nDEPOSIT OXTHI=.05um[S]\nOPTIMIZE OXTHI=.08um",
             "result?.studies?.at(-1)?.history?.length>1")
    p.click('#profileFitLab')
    assert len(export()['opt'][0]['optim']['step'])==2
    with p.expect_download() as dl:p.click('#parameters')
    assert json.loads(dl.value.path().read_text())['L_um']>0
    p.set_viewport_size({'width':390,'height':800})
    p.click('#validateModelLab')
    with p.expect_download() as dl:p.click('#sheetCSV')
    assert 'residual' in dl.value.path().read_text()
print('Ten experiments, languages, byte import, NSGA route, SIMS, SRP and OPTIM passed')
