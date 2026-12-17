from science import studio
import json, math
with studio() as p:
    p.click('#waferDesign')
    p.fill('#wafer_miller','1 1 0')
    assert p.is_disabled('#applyWafer')
    p.fill('#wafer_directionFlat','1 -1 0')
    p.fill('#wafer_miscut','4.5')
    p.fill('#wafer_bevel','1.2')
    p.fill('#wafer_excludeEdge','2.8')
    p.fill('#wafer_flatDepth','5')
    p.fill('#wafer_diameter','100')
    assert p.locator('[data-die]').count()>10
    p.click('[data-die="1,1"]')
    with p.expect_download() as dl:p.click('#waferFile')
    obj=json.loads(dl.value.path().read_text())
    x,y,z=obj['axes']
    assert abs(x[0]-2**-.5)<1e-10 and abs(x[1]+2**-.5)<1e-10
    assert abs(z[2]-math.sin(math.radians(4.5)))<1e-10
    for a in [x,y,z]:
        for b in [x,y,z]:
            assert abs(sum(i*j for i,j in zip(a,b))-int(a is b))<1e-10
    assert obj['region']['id']=='1,1'
    p.click('#applyWafer')
    assert p.evaluate("projectState().routes[0].wafer.die")=='1,1'
    assert p.evaluate("waferGeometry(projectState().routes[0].wafer).dies.every(d=>Math.hypot(Math.abs(d.x)+5,Math.abs(d.y)+4)<=46&&d.y-4>=-41)")
print('Wafer 0201–0210 passed')
