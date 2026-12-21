'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const [solve,refs]=Function('physicsLab','labCheck',fs.readFileSync('src/xrd.js','utf8').split('const xrdSheet')[0]+fs.readFileSync('src/sicBarrier.js','utf8')+';return [sicBarrier,sicRefs]')(()=>{},assert.ok);
const close=(a,b,tol=1e-8)=>assert(Math.abs(a-b)<=tol*Math.max(Math.abs(b),1e-12),a+' != '+b);
for(const [i,[name,phi,sigma,A,area]] of refs.entries()){
 const p={mode:String(i),phi,sigma,A,area,T:300,n:1.1,R:20,uA:1,G:.5,C:5,P:10,eta:.8,f:30,data:''};
 const r=solve(p),o=r.op;
 close((o.T-p.T)*p.G,o.V*p.uA+p.eta*p.P*.001);
 close(o.Is*Math.expm1((o.V-1e-6*p.R)/(p.n*8.617333262145e-5*o.T)),1e-6);
 close((solve({...p,P:10.1}).op.V-solve({...p,P:9.9}).op.V)/2e-10,r.dc,1e-5);
 close(solve({...p,f:r.fc}).Rv,r.dc/Math.SQRT2);
 const fit=solve({...p,data:r.rows.map(x=>[x.T,x.Is].join(',')).join('\n')}).fit;
 close(fit.phi,phi);close(fit.A,A);
 assert.throws(()=>solve({...p,data:'300,1\n300,1\n300,1'}));
 assert.throws(()=>solve({...p,P:1e6}));
 if(!i){
  close(solve({...p,T:286}).rows[30].phi,.67,.001);
  close(solve({...p,T:448}).rows[30].phi,.73,.01);
 }
 console.log(name,...[o.T,o.phi,o.Is,o.V,o.beta*1000,r.tau*1e3,r.fc,r.Rv].map(x=>x.toPrecision(5)));
}
