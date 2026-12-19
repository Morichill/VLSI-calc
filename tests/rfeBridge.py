from science import studio
import math, json
with studio() as p:
    p.click('#course')
    p.click('#rfeBridgeLab')
    p.fill('#rfeBridge_index','2')
    p.select_option('#rfeBridge_sigma','yes')
    p.click('#sheetRun')
    assert p.is_enabled('#sheetJSON'),p.inner_text('#sheetError')
    with p.expect_download() as dl:p.click('#rfeSave')
    bundle=json.loads(dl.value.path().read_text(encoding='utf8'))
    v=bundle['vlsi']
    assert v['selected']==1 and math.isclose(v['power'][1]['z_m'],1e-7)
    assert math.isclose(v['epsilon'][0]['lambda_m'],4e-7)
    assert math.isclose(v['conductivity'][0]['S_m'],100*p.evaluate('dvProfile().rows[0].sigma'))
    p.click('#rfeEdit')
    assert p.input_value('#fName')=='Si' and float(p.input_value('#fa'))==100
    p.click('#useStack')
    p.click('#course')
    p.click('#rfeBridgeLab')
    assert p.input_value('#rfeBridge_index')=='2'
    with p.expect_download() as dl:p.click('#rfeSave')
    assert json.loads(dl.value.path().read_text(encoding='utf8'))['project']==bundle['project']
    p.set_input_files('#rfeLoad',dict(name='f.optics.json',mimeType='application/json',buffer=json.dumps(bundle).encode()))
    p.wait_for_function("document.getElementById('rfeBridge_from').value==='RFE'")
    p.fill('#rfeBridge_data','{"version":3}')
    p.click('#sheetRun')
    assert p.is_disabled('#sheetJSON') and 'v2' in p.inner_text('#sheetError')
print('SiO2, Si, axes, fields, selection and RFE project version passed')
