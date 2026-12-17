from science import studio
with studio() as p:
    p.click('#profiles')
    p.click('#levelLab')
    p.fill('#frontDuration','2')
    p.click('#frontRun')
    assert 't = 2 s' in p.inner_text('#frontValues')
    case=p.evaluate("""()=>{
      const front=movingFront(0),r0=Math.sqrt(front.state(.2).volumes[0]/Math.PI);
      front.advance(.2,2);
      const {volumes,segments,loss}=front.state(.2),r=Math.sqrt(volumes[0]/Math.PI);
      const split=movingFront(1),mid=60*121+60,before=split.state(.2).fields[0][mid];
      split.advance(.2,1.25);
      const f=split.state(.2).fields[0];
      const contact=movingFront(2);
      contact.advance(.2,2);
      const c=contact.state(.2);
      return [(r-r0)/2,loss,segments.every(s=>Math.abs(Math.hypot(s.nx,s.ny)-1)<1e-6),
        segments.reduce((a,b)=>a+b.curvature,0)/segments.length,
        before<0&&f[mid]>0&&f[mid-22]<0&&f[mid+22]<0,
        c.fields[0].every((x,i)=>x>=0||c.fields[1][i]>=0),c.segments.filter(s=>!s.speed).length,c.volumes];
    }""")
    assert abs(case[0]-.2)<.003 and abs(case[1])<.005 and case[2] and abs(case[3]-1/.95)<.1,case
    assert case[4] and case[5] and case[6]>20 and abs(case[7][0]-case[7][1])<.002,case
    p.select_option('#frontType','2')
    p.click('#frontRun')
    with p.expect_download() as dl:p.click('#frontCSV')
    rows=dl.value.path().read_text().splitlines()[1:]
    assert {r[0] for r in rows}=={'A','B'} and all('NaN' not in r for r in rows)
print('Front 0261–0270 passed',case)

