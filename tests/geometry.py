from science import studio
import json
with studio() as p:
    p.click('#waferDesign')
    p.click('#geometry2')
    assert 'Si 51 ' in p.inner_text('#geoArea')
    p.fill('#geo_wallTilt','0')
    assert p.input_value('#geo_floorW')=='4'
    assert 'Si 48 ' in p.inner_text('#geoArea')
    p.uncheck('#mirrorHalf')
    assert 'Si 54 ' in p.inner_text('#geoArea')
    p.check('#mirrorHalf')
    p.fill('#geo_cornerR','0.2')
    assert p.locator('#geoDrawing path').get_attribute('d').count('L')>30
    p.fill('#geo_cornerR','0')
    p.fill('#windows','[[[1,1],[2,2],[2,1],[1,2],[1,1]]]')
    assert p.is_disabled('#geoApply')
    p.fill('#windows','[[[1,1],[2,1],[2,2],[1,2],[1,1.0009]],[[1.1,1.1],[1.9,1.1],[1.9,1.9],[1.1,1.9],[1.1,1.1]]]')
    assert '47.64' in p.inner_text('#geoArea')
    p.fill('#geo_closeTol','.0001')
    assert p.is_disabled('#geoApply')
    p.fill('#windows','[]')
    p.click('#windowCut')
    with p.expect_download() as dl:p.click('#geoFile')
    obj=json.loads(dl.value.path().read_text())
    assert abs(obj['area']-47.4)<1e-8
    p.click('#geoApply')
    assert p.evaluate("!!projectState().routes[0].contour")
print('Geometry 0221–0230 passed')
