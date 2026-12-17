from science import studio
with studio() as p:
    p.click('#profiles')
    p.click('#diffusionLab')
    p.click('#timeOptions')
    p.select_option('#integrator','BDF2')
    p.click('#timeRun')
    p.wait_for_selector('#timeReport')
    with p.expect_download() as dl:p.click('#bcExport')
    rows=dl.value.path().read_text().splitlines()
    assert len(rows)==61 and all(abs(float(r.split(',')[-1]))<1e-10 for r in rows[1:])
    errors=p.evaluate("""()=>{
      const sys=diffusionSystem({n:10,D:.01,H:0,K:1,T:1,edges:[{kind:'bSym'},{kind:'bSym'}],law:[[0,0,0],[.37,0,0]]});
      sys.initial.fill(1);
      const results=[];
      for(const method of ['BE','CN','BDF2']){
        const trial=tol=>transientDiffusion(sys,{method,k:2,tol,cap:.18});
        const rough=trial(.001),fine=trial(.00001);
        results.push([method,Math.abs(rough.c[0]-1/3),Math.abs(fine.c[0]-1/3),fine.stats.rejected,fine.balance,fine.stats.hits]);
      }
      const pulse=diffusionSystem({n:12,D:.05,H:0,K:1,T:1,edges:[{kind:'bSym'},{kind:'bSym'}]});
      pulse.initial.fill(0);pulse.initial[2]=1;
      const run=transientDiffusion(pulse,{method:'CN',k:0,tol:.001,cap:2});
      return [results,run.stats.negative,Math.min(...run.c),run.balance,pulse.initial[2]];
    }""")
    for name,rough,fine,count,balance,times in errors[0]:
        assert fine<rough and fine<.002 and count>0 and abs(balance)<1e-8 and times==[.37,1],errors
    assert errors[1]>0 and errors[2]>=0 and abs(errors[3])<1e-10 and errors[4]==1,errors
print('Time 0291–0300 passed',errors)

