"""Compare both stored sample files and exported geometry in KLayout."""
from pathlib import Path
import klayout.db as k
from science import studio
import math, json

with studio() as p:
    examples=Path(__file__).resolve().parents[1]/'examples'/'lithography'
    l=k.Layout()
    l.read(str(examples/'nested.gds'))
    t=l.cell('CHIP')
    layer=l.layer(35,10)
    ref=k.Region(t.begin_shapes_rec(layer))
    ref.merge()
    bbox=t.dbbox()
    expected=ref.area()*l.dbu**2
    assert math.isclose(expected,5.328)
    p.click('#lithography')
    for ext,kind in [('gds','GDSII'),('oas','OASIS')]:
        path=examples/('nested.'+ext)
        p.set_input_files('#maskFile',path)
        p.wait_for_function('kind=>maskState.format===kind',arg=kind)
        p.fill('#maskY','-0.8')
        p.click('#maskApply')
        with p.expect_download() as dl:p.click('#maskSave')
        obj=json.loads(dl.value.path().read_text())
        strip=ref & k.Region(k.Box(-750,-800,9550,-799))
        cuts=sorted([poly.bbox().left*l.dbu,poly.bbox().right*l.dbu] for poly in strip.each())
        assert len(obj['cuts'])==len(cuts)==8
        for line,expected_cut in zip(obj['cuts'],cuts):
            assert all(math.isclose(x,y,abs_tol=1e-6) for x,y in zip(line,expected_cut))
        assert math.isclose(obj['area'],expected,rel_tol=1e-6),(obj,expected)
        assert all(math.isclose(a,b,abs_tol=1e-5) for a,b in zip(obj['box'],[bbox.left,bbox.bottom,bbox.right,bbox.top]))
        p.click('#maskEditLab')
        with p.expect_download() as dl:p.click('#editGds')
        back=k.Layout()
        back.read(str(dl.value.path()))
        restored=k.Region(back.top_cell().begin_shapes_rec(back.layer(20,0)))
        assert math.isclose(back.dbu,.0001)
        residual=restored^ref.transformed(k.ICplxTrans(l.dbu/back.dbu,0,False,0,0))
        assert residual.is_empty(),residual.area()
        print(kind,'3 levels, PATH and polygon, 48 references, round-trip XOR empty, area',expected)
        p.click('#maskLayoutLab')
