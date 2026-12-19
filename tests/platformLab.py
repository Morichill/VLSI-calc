from science import studio
import math,json
with studio() as p:
    p.click('#course')
    p.click('#platformLabLab')
    def read():
        p.click('#sheetRun')
        assert p.is_enabled('#sheetJSON'),p.inner_text('#sheetError')
        with p.expect_download() as d:p.click('#sheetJSON')
        return json.loads(d.value.path().read_text())
    r=read()
    assert r['boot'] and r['valid'] and r['report']['mode'] in ('SIMD','scalar')
    sample=r['report']
    sample['values'][3]=math.nextafter(3.75,4.)
    p.fill('#platformLab_ref',json.dumps(sample))
    for path in ['scalar','JS']:
        p.select_option('#platformLab_path',path)
        a=read()
        assert a['valid'] and a['report']['mode']==path and a['rows'][3]['ULP']=='1'
    with p.expect_download() as d:p.click('#packSave')
    pack=json.loads(d.value.path().read_text(encoding='utf8'))
    pack['labels']['course']='БГУ|BSU|大学'
    p.set_input_files('#packFile',dict(name='pack.json',mimeType='application/json',buffer=json.dumps(pack).encode()))
    p.wait_for_function("document.getElementById('course').textContent.includes('БГУ')")
    assert p.evaluate('ulpDifference(-0,+0)')=='0'
print('Offline language pack, SIMD, scalar, JS and ULP passed')
