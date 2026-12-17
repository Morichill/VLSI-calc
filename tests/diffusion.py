from science import studio
with studio() as p:
    p.click('#profiles')
    p.click('#diffusionLab')
    assert p.is_enabled('#bcExport')
    for i in (0,1):
        p.select_option('#bc'+str(i),'bPeriodic')
        p.click('#bcRun')
        assert p.is_disabled('#bcExport')==(i==0)
    p.select_option('#bc0','bFlux')
    p.select_option('#bc1','bSym')
    p.select_option('#bu0','cm-3')
    p.click('#bcRun')
    assert p.is_disabled('#bcExport')
    p.select_option('#bu0','cm-2/s')
    p.set_input_files('#bcLaw',dict(name='pulse.csv',mimeType='text/csv',buffer=b'0,0,0\n0.23,-1e10,0\n1,0,0'))
    p.click('#bcRun')
    p.wait_for_selector('#bcResult svg')
    with p.expect_download() as dl:p.click('#bcExport')
    data=[list(map(float,l.split(','))) for l in dl.value.path().read_text().splitlines()[1:]]
    assert abs(sum(v-u for _,u,v in data)*1e-4/len(data)-5e9)<1e-4
    cases=p.evaluate("""()=>{
      function run(kind,value=0,K=1){
        const edges=[{kind,value,unit:'cm-3'},{kind:kind==='bPeriodic'?kind:'bSym'}];
        const sys=diffusionSystem({n:40,D:.1,T:2,H:.03,K,edges});
        const r=explicitDiffusion(sys);
        return [r.balance,r.c[20]/r.c[19],r.flow[0],r.flow[1]];
      }
      return [run('bSym'),run('bPeriodic'),run('bConc',1e15),run('bRobin',1e15),run('bSym',0,2)];
    }""")
    assert all(abs(r[0])<1e-12 for r in cases),cases
    assert cases[0][2:]==[0,0] and cases[1][2]==-cases[1][3] and cases[2][2]<cases[3][2]<0
    assert abs(cases[4][1]-2)<.04,cases
print('Diffusion 0271–0280 passed',cases[0])

