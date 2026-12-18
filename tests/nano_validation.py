"""Check grid convergence, a finite-well reference and independent physical invariants."""
from science import studio

with studio() as p:
    metrics = p.evaluate("""()=>{
   const solve=(name,patch)=>{
     const lab=nanoSheets[name+'Lab'];
     const init=Object.fromEntries(lab.fields.map(([k,,v])=>[k,Array.isArray(v)?v[0][0]:v]));
     return lab.run({...init,...patch});
   };
   const samples={};
   const check=(key,v,tol=1e-7)=>{
      if(!(Math.abs(v)<tol))throw new Error(key+' '+v);
      const r=samples[key]??{n:0,max:0};
      r.n++;r.max=Math.max(r.max,Math.abs(v));samples[key]=r;
   };
   // Even ground state: (k/m) tan(k L/2) = κ/mb, semi-infinite cladding.
   for(const L of [6,10,14])for(const mb of [.067,.092]){
    const V=.35,m=.067,K=.03809982116;
    let left=0,right=Math.min(V,Math.PI**2*K/(m*L**2));
    for(let j=0;j<70;j++){
      const e=(left+right)/2,k=Math.sqrt(m*e/K),decay=Math.sqrt(mb*(V-e)/K);
      if(k/m*Math.tan(k*L/2)>decay/mb)right=e;
      else left=e;
    }
    const r=solve('squareWell',{L,mb,V,m,b:24});
    check('finite BDD',r.levels[0].E/left-1,.001);
   }
   for(const T of [250,300,400])for(const L of [4,8,12]){
    const r=solve('quantumCharge',{T,L,Va:0});
    check('charge',r.Ns/r.sheet-1);
    check('center',r.center/(.5*L)-1);
    check('energy',r.dE,1e-8);
   }
   for(const pol of ['s','p'])for(const angle of [0,30,55,75])for(const mode of ['bulk','back']){
    const r=solve('filmLight',{angle,pol,mode,layers:'80 1.3 0\\n25 0 0\\n60 2.5 .05'});
    check('flux',Math.max(...r.rows.map(q=>Math.abs(q.error))),1e-10);
   }
   for(const index of [1.5,2,2.5])for(const phase of [0,1]){
    const r=solve('yeeFilm',{index,phase,dx:5,cells:60});
    const fine=solve('yeeFilm',{index,phase,dx:2.5,cells:120});
    const err=x=>Math.max(...x.rows.map(q=>Math.abs(q.R-q.Rtm)));
    check('coarse',err(r),.05);check('fine',err(fine),.02);
    if(err(fine)>=.4*err(r))throw Error('FDTD mesh refinement');
    check('absorption',fine.absorbed-fine.point.A,.005)
   }
   for(const neck of [.4,.6,1])for(const I of [.1,.5,1,2]){
    const a=solve('metalLife',{I,neck}),b=solve('metalLife',{I:-I,neck});
    check('resistance',a.R/b.R-1);
    check('pressure',Math.max(...a.rows.map((q,i)=>Math.abs(q.P-b.rows[80-i].P))),1e-5);
   }
   return samples;
 }""")
    print(metrics)
