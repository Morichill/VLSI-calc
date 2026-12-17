from science import studio
with studio() as p:
    p.click('#profiles')
    p.click('#diffusionLab')
    p.click('#matrixPanel summary')
    assert 'CSR' in p.inner_text('#linSize')
    p.select_option('#linMethod','GMRES')
    p.check('#linIlu')
    p.click('#linRun')
    assert 'nnz' in p.inner_text('#bcResult')
    with p.expect_download() as dl:p.click('#bcExport')
    assert len(dl.value.path().read_text().splitlines())==61
    checks=p.evaluate("""()=>{
      const data=[];
      for(const K of [1,1.7]){
        const edges=[{kind:'bPeriodic'},{kind:'bPeriodic'}];
        const sys=diffusionSystem({n:12,D:.1,T:.125,H:0,K,edges});
        const {jac,rhs}=diffusionMatrix(sys,true);
        const ref=linearSolve(jac,rhs).solution;
        for(const method of K===1?['CG','GMRES']:['GMRES'])for(const ilu of [true,false])for(const scale of [true,false]){
          const {solution,history}=linearSolve(jac,rhs,{method,ilu,scale});
          data.push([Math.max(...solution.map((v,i)=>Math.abs(v-ref[i]))),history.at(-1)]);
        }
      }
      const small=[new Map([[0,4],[1,1]]),new Map([[0,1],[1,3]])];
      const exact=linearSolve(small,[6,7]).solution;
      let msg;
      try{linearSolve([new Map()],[1])}catch(e){msg=e.message}
      return [data,Array.from(exact),msg];
    }""")
    assert max(max(v) for v in checks[0])<1e-8 and checks[1]==[1,2] and checks[2]=='zeroPivot',checks
    p.select_option('#linMethod','CG')
    p.fill('#bc_K','1.5')
    p.click('#linRun')
    assert p.is_disabled('#bcExport')
print('Linear 0281–0290 passed',max(max(v) for v in checks[0]))

