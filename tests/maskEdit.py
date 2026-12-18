from science import studio
import klayout.db as k
import math
with studio() as p:
    p.click('#lithography')
    p.click('#maskEditLab')
    def area():
        return float(p.locator('#editView .labMetrics b').first.inner_text())
    a=area()
    p.check('#editInv')
    assert math.isclose(a+area(),60)
    with p.expect_download() as dl:p.click('#editGds')
    l=k.Layout()
    l.read(str(dl.value.path()))
    assert math.isclose(l.dbu,.0001)
    assert math.isclose(k.Region(l.top_cell().begin_shapes_rec(l.layer(20,0))).area()*l.dbu**2,60-a)
    p.uncheck('#editInv')
    p.select_option('#editBase',index=1)
    union=area()
    p.select_option('#editBase',index=2)
    assert area()<union and union>a
    p.fill('#editShift','3 0')
    p.select_option('#editBase',index=3)
    for x,y in [(3,2),(4,3)]:
        p.locator('#maskDrawing').evaluate('(svg,p)=>{let q=new DOMPoint(...p).matrixTransform(svg.getScreenCTM());svg.dispatchEvent(new MouseEvent("click",{clientX:q.x,clientY:q.y}))}',[x,-y])
    assert .95<area()<1.05
    p.select_option('#editTool','poly')
    for x,y in [(1,2),(2,2),(2,3)]:
        p.locator('#maskDrawing').evaluate('(svg,p)=>{let q=new DOMPoint(...p).matrixTransform(svg.getScreenCTM());svg.dispatchEvent(new MouseEvent("click",{clientX:q.x,clientY:q.y}))}',[x,-y])
    p.click('#editDone')
    assert 1.4<area()<1.6
    p.fill('#editRepeat','2 4')
    assert 2.8<area()<3.2
    p.fill('#editBias','.05')
    assert area()>3.2
    p.fill('#editArray','2 1')
    assert area()>6.4
    p.click('#editKeep')
    assert p.input_value('#maskA')=='20/0'
print('Mask tools, tone, bias, array and KLayout GDSII readback passed')
