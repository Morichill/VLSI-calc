from science import studio
import klayout.db as k
from pathlib import Path
import tempfile,json
def fixture(l):
    l.dbu=.002
    c=l.create_cell('UNIT')
    c.shapes(l.layer(7,3)).insert(k.Box(0,0,1000,500))
    c.shapes(l.layer(9,0)).insert(k.Box(100,150,300,400))
    t=l.create_cell('BLOCK')
    t.insert(k.CellInstArray(c.cell_index(),k.Trans(1,True,100,200),k.Vector(2000,0),k.Vector(0,1500),3,2))
if __name__=='__main__':
    with tempfile.TemporaryDirectory() as tmp,studio() as p:
        l=k.Layout()
        fixture(l)
        p.click('#lithography')
        for suffix,kind in [('gds','GDSII'),('oas','OASIS')]:
            path=str(Path(tmp)/('test.'+suffix))
            l.write(path)
            p.set_input_files('#maskFile',path)
            p.wait_for_function("k=>maskState.format===k || (document.getElementById('maskError').textContent.length>1)",arg=kind)
            assert not p.inner_text('#maskError'),p.inner_text('#maskError')
            assert p.evaluate('maskState.unit')==l.dbu
            bb=l.cell('BLOCK').dbbox()
            assert p.evaluate('maskState.box')==[round(v,6) for v in (bb.left,bb.bottom,bb.right,bb.top)],(p.evaluate("maskState.box"),bb)
            assert p.evaluate('maskState.cells.find(c=>c.name==="BLOCK").refs')==[['UNIT',6]]
            assert p.evaluate('maskState.layers.get("7/3").length')==6
            p.fill('#maskClip','0.5 0.4 9 5')
            p.fill('#maskY','1')
            p.click('#maskApply')
            with p.expect_download() as dl:p.click('#maskSave')
            r=json.loads(dl.value.path().read_text())
            assert r['cuts']==[[.5,1.2],[4.2,5.2],[8.2,9]],r
            p.select_option('#maskTop','UNIT')
            p.wait_for_function('maskState.root==="UNIT"')
            assert p.evaluate('maskState.box')==[0,0,2,1]
        p.fill('#maskClip','1 2 0 3')
        p.click('#maskApply')
        assert p.is_disabled('#maskSave')
        p.set_input_files('#maskFile',dict(name='bad.gds',mimeType='application/octet-stream',buffer=b'invalid'))
        p.wait_for_function('!document.querySelector("#maskTop").disabled')
        assert p.inner_text('#maskError') and p.evaluate('maskState.root')=='UNIT'
    print('GDSII and OASIS geometry, hierarchy and clipping verified against KLayout')
