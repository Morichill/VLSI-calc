from science import studio
import csv
with studio() as p:
    p.click('#profiles')
    p.click('#meshOne')
    assert p.locator('#meshResult tbody tr').count()==3
    with p.expect_download() as dl:p.click('#meshCSV')
    with dl.value.path().open(encoding='utf8') as file:rows=list(csv.DictReader(file))
    assert len(rows)>400
    oxide=p.evaluate('current.ox')
    assert any(float(r['right_um'])==oxide for r in rows)
    widths=[float(r['right_um'])-float(r['left_um']) for r in rows]
    assert max(max(a/b,b/a) for a,b in zip(widths,widths[1:]))<2.000001
    assert 'NaN' not in p.inner_html('#meshPlot')
    case=p.evaluate("""()=>{
      const s={stepOx:.1,stepSi:.05,ratio:2,refine:1,peaks:true,plateau:false};
      const parts=[{x:[0,.49,.5,.51,1],y:[0,0,1e20,0,0]}];
      const g=conservativeGrid(parts,s,1);
      const h=conservativeGrid(parts,{...s,plateau:true},1);
      return [g.dose,h.dose,g.cells.length,h.cells.length,g.cells.some(c=>c.a===.5),g.L1,conservativeGrid(parts,s,.05).L1];
    }""")
    assert all(abs(q/1e14-1)<1e-12 for q in case[:2])
    assert case[2]>case[3] and case[4] and case[5]>case[6],case
    p.fill('#stepSi','0')
    p.press('#stepSi','Tab')
    assert p.is_disabled('#meshCSV')
print('Mesh 0241–0250 passed')
