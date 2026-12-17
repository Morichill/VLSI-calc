from science import studio
import json
with studio() as p:
    p.click('#waferDesign')
    p.click('#geometry2')
    p.fill('#geo_wallTilt','0')
    p.click('#toSolids')
    assert '192 µm³' in p.inner_text('#solidStats')
    def snap():
        with p.expect_download() as dl:p.click('#solidJSON')
        return json.loads(dl.value.path().read_text())
    base=snap()
    assert base['closed'] and abs(base['volumes'][1]-192)<1e-9
    p.check('#pocket')
    p.check('#surfaceMark')
    hole=snap()
    assert hole['sealed']==1 and hole['volumes'][1]<192 and any(hole['surface'])
    p.check('#unionBox')
    p.fill('#solid_holeGrid','2')
    p.fill('#solid_radiusHole','0.55')
    p.press('#solid_radiusHole','Tab')
    drilled=snap()
    assert drilled['volumes'][2]>0
    assert abs(sum(drilled['volumes'])-240)<1e-9
    before=p.eval_on_selector('#sliceImage','el=>el.toDataURL()')
    p.fill('#planeN','1 1 1')
    p.press('#planeN','Tab')
    assert before!=p.eval_on_selector('#sliceImage','el=>el.toDataURL()')
    p.select_option('#bodyType','rotate')
    rot=snap()
    assert rot['dims']==[20,6,20]
    assert abs(sum(rot['volumes'])-2400)<1e-8
print('Solids 0231–0240 passed')
