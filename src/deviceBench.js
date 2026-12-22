'use strict';
// A controlled two-terminal device, driven by a separate control electrode.
// Units: nm, cm^-3, A, V, K and ns except where marked.
const deviceBench=(()=>{
 const ok=labCheck,q=phQ,grid=trGrid,sum=trSum,N=24;
 const maxAbs=a=>Math.max(...a.map(Math.abs));
 const format='VLSI-bias/1';
 function region(p){
  let cells=[{l:0,r:p.L,material:'Si',interface:'Si/film',contact:'gate',active:0,film:p.L}],sign=1;
  if(p.data){
   const doc=JSON.parse(p.data);
   ok(doc.format==='VLSI-active/1'&&Array.isArray(doc.cells)&&doc.cells.length>0&&doc.cells.length<=256);
   cells=doc.cells;sign=doc.implant?.sign??1;
   ok(sign===1||sign===-1);
  }
  let x=0;
  const boundaries=cells.map((c,id)=>{
   ok(c.l===x&&Number.isFinite(c.r)&&c.r>x&&c.r<=1e6&&
    ['Si','SiC','SiO2'].includes(c.material)&&typeof c.interface==='string'&&typeof c.contact==='string'&&
    Number.isFinite(c.active)&&c.active>=0&&Number.isFinite(c.film)&&c.film>=0);
   x=c.r;
   return {id,l:c.l,r:c.r,material:c.material,interface:c.interface,contact:c.contact};
  });
  const selected=p.column<0?cells.findIndex(c=>c.l<=x/2&&c.r>x/2):p.column;
  const c=cells[selected];
  ok(c&&c.material!=='SiO2','Выберите полупроводник|Select semiconductor|请选择半导体');
  const ND=p.ND+sign*c.active/(160e-7);
  const L=p.data&&p.useFilm==='yes'?c.film:p.L;
  ok(L>=2&&L<=100&&Math.abs(ND)<=1e21);
  return {boundaries,selected,L,ND,eps:c.material==='SiC'?9.7:11.7,
   pins:[{id:1,label:c.contact},{id:2,label:'D'},{id:3,label:'S'}]};
 }
 function quantum(p,d,v,local){
  const h=d.L/N,k=q*(h*1e-7)**2/(d.eps*phEps),vt=trKB*p.T;
  const left=v,right=+p.mode===2?v:0;
  const m=Array(N).fill(p.mass),off=Array(N).fill(-1),diag=grid(N,j=>j===0||j===N-1?3:2);
  const barrier=grid(N,j=>{
   const x=(j+.5)/N;
   if(+p.mode===9)return Math.abs(x-.5)>.15&&Math.abs(x-.5)<.3?p.offset:0;
   if(+p.mode===7)return x>.5?p.offset:0;
   return 0;
  });
  let phi=grid(N,j=>left+(right-left)*(j+.5)/N),prev=null,mix=.55;
  for(let step=0;step<110;step++){
   const density=Array(N).fill(0);
   const levels=nqModes(phi.map((u,j)=>barrier[j]-u),m,h,3);
   for(const a of levels){
    const eta=(p.EF-a.E)/vt;
    const pop=u=>p.mass*1e14/(2*Math.PI*nqK)*vt*(Math.max(u,0)+Math.log1p(Math.exp(-Math.abs(u))));
    a.lower=pop(eta);
    a.upper=+p.mode===6?2*pop(eta-p.valley/vt):0;
    a.sheet=a.lower+a.upper;
    a.psi.forEach((y,j)=>density[j]+=a.sheet*y*y*1e7);
   }
   const next=phTri(off,diag,off,density.map((n,j)=>k*(d.ND*local[j]-n)+
    (j===0?2*left:j===N-1?2*right:0)));
   const potential=maxAbs(next.map((a,j)=>a-phi[j])),wave=maxAbs(levels.map(a=>a.residual));
   const charge=prev?maxAbs(density.map((u,j)=>u-prev[j]))/Math.max(1,...density):Infinity;
   if(potential<1e-7&&charge<1e-6&&wave<1e-6){
    const ns=sum(density)*h*1e-7,center=sum(density.map((n,j)=>n*(j+.5)*h))/(sum(density)||1);
    const width=h*sum(density)**2/(sum(density.map(x=>x*x))||1);
    const profile=phi.map((u,j)=>({x:(j+.5)*h,phi:u,n:density[j],edge:barrier[j]-u}));
    const metric=[q*ns,levels[0].E,center,width,levels[1].E-levels[0].E,q*ns/p.sheets,
      sum(levels.map(a=>a.lower))/(ns||1),ns,maxAbs(phi),levels[0].E][+p.mode];
    return {metric,levels,profile,ns,G:q*ns*p.mu*p.aspect,residual:{potential,charge,wave},iterations:step+1};
   }
   if(prev&&charge>.25)mix=Math.max(.02,mix*.9);
   phi=phi.map((u,j)=>u+(next[j]-u)*Math.min(mix,.02/(potential||1)));prev=density;
  }
  throw new RangeError(phConvergence);
 }
 function transport(p,d,v,local){
  const dx=d.L*1e-7/N,field=Math.abs(v)/(dx*N),vt=p.T*trKB;
  const drift=p.mu*field/(1+p.mu*field/1e7);
  const transit=dx/(drift+p.mu*vt/(d.L*1e-7));
  const loss=-Math.expm1(-transit/(p.life*1e-9));
  const inj=q*Math.max(Math.abs(d.ND),1e10)*drift*p.area*1e-8;
  const sign=Math.sign(v),relax=1e-13;
  let temperature=p.T;
  const energyBalance=field*drift*relax/(1.5*trKB);
  let electron=inj;
  const profile=grid(N,j=>{
   temperature+=(p.T+energyBalance-temperature)*(-Math.expm1(-transit/relax));
   const pair=electron*Math.expm1(p.ion*local[j]*dx*Math.exp(-p.critical/Math.max(field,1)*Math.sqrt(p.T/temperature)));
   const recombination=electron*loss;
   electron+=pair-recombination;
   return {x:(j+.5)*d.L/N,electron:electron*sign,pair,recombination,temperature};
  });
  const total=electron*sign;
  let hole=0;
  for(let j=N-1;j>=0;j--){
   const a=profile[j];a.hole=hole;hole+=sign*(a.pair-a.recombination);
  }
  const mult=inj?electron/inj:(1-loss)**N,leak=inj*Math.exp(-p.barrier/vt);
  const G=q*Math.max(Math.abs(d.ND),1e10)*p.mu*p.area*1e-8*mult/(d.L*1e-7*(1+p.mu*field/1e7));
  const R=1/Math.max(1e-30,G),excess=sum(profile.map(a=>a.pair));
  const metric=[electron*p.life*1e-9,leak,p.critical*d.L*1e-7,R,electron*Math.exp(-p.sample/p.life),
   inj/(1+mult),excess,1/Math.max(1e-9,1-Math.exp(-dx*N/(Math.max(drift,1)*p.life*1e-9))),
   R*(1+p.traps*Math.exp(-p.sample/p.life)),mult][+p.mode];
  return {profile,metric,temperature,G,
   residual:{continuity:maxAbs(profile.map(a=>a.electron+a.hole-total))}};
 }
 function memory(p,d,v,local){
  const temp=Math.exp(p.Ea/trKB*(1/300-1/p.T)),rate=temp/p.life;
  const u=Math.sign(v)*Math.max(0,Math.abs(v)-p.threshold)*p.gain;
  const write=Math.max(0,Math.expm1(Math.min(20,Math.abs(u))))*rate;
  const target=u>0?1:0;
  const profile=local.map((factor,j)=>{
   const k=write*factor,inv=k+rate*p.retention;
   return {x:(j+.5)*d.L/N,rate:inv,target:inv?k*target/inv:0};
  });
  const z=sum(profile.map(a=>a.target))/N;
  const G=p.off+(p.on-p.off)*z;
  const metric=[p.threshold-p.window*z,p.window*z,z*p.area*1e-8*q*1e12,
   p.polar*(2*z-1),G,z,1-Math.exp(-write*p.sample),Math.LN2/(rate*p.retention),
   .5*Math.abs(v)*G,z*(1-Math.exp(-p.sample*rate*p.retention))][+p.mode];
  return {profile,metric,G,z,residual:{kinetics:maxAbs(profile.map(a=>a.rate*a.target-(target?Math.max(0,a.rate-rate*p.retention):0)))}};
 }
 function sensor(p,d,v,local){
  const h=d.L*1e-7/N,D=p.mu*trKB*p.T,a=D/(h*h),rate=1e9/p.life;
  const energy=1.239841984e3*q/p.lambda,area=p.area*1e-8;
  const flux=p.light*1e-6/(area*energy),dark=p.dark*1e-12;
  const off=Array(N).fill(-a),diag=grid(N,j=>rate+(j===0?3:j===N-1?1:2)*a);
  let photons=flux;
  const gen=local.map(f=>{const absorbed=photons*(-Math.expm1(-p.absorb*f*h));photons-=absorbed;return absorbed/h});
  const n=phTri(off,diag,off,gen);
  const collection=2*a*n[0]*h;
  const collectionFactor=-Math.expm1(-Math.abs(v)*p.gain);
  const photo=q*area*collection*collectionFactor;
  const efficiency=flux?collection/flux:0,prob=-Math.expm1(-efficiency*Math.max(v,0)*p.gain);
  const signal=photo+dark;
  const profile=n.map((x,j)=>({x:(j+.5)*d.L/N,n:x,generation:gen[j]}));
  const response=p.light?photo/(p.light*1e-6):0;
  const metric=[p.cap*1e-15*Math.abs(v)/q,prob,p.pixels*(-Math.expm1(-prob*flux*area*p.sample*1e-9/p.pixels)),
   efficiency**p.stages,response*Math.sqrt(area/(2*q*Math.max(1e-30,dark))),
   p.resistance*p.tcr*p.thermal*p.light*1e-6*(1-Math.exp(-p.absorb*h*N)),
   p.eqe*p.led*energy/q,p.area*1e-8*p.thresholdJ,photo/(p.led||1),response][+p.mode];
  const balance=Math.abs(sum(gen)*h-collection-sum(n)*h*rate)/Math.max(1,flux);
  return {profile,metric,photo,dark,signal,G:signal/p.supply,residual:{generation:balance}};
 }
 function circuit(p,d,v,local){
  const vt=trKB*p.T,beta=p.mu*d.eps*phEps/(p.oxide*1e-7)*p.aspect*N/sum(local.map(f=>1/f));
  const over=x=>2*vt*Math.log1p(Math.exp(Math.min(100,(x-p.threshold)/(2*vt))));
  function drain(gate,drain){
   const u=over(gate),w=Math.min(Math.max(0,drain),u);
   return beta*w*(u-w/2)*(1+p.modulation*drain);
  }
  // Two identical cross-coupled inverters with the word line low.
  // Search for an axis-aligned square between the transfer curve and its inverse.
  function butterfly(){
   const size=80,du=p.supply/size;
   const curve=grid(size+1,j=>{
    const gate=j*du;
    let l=0,r=p.supply;
    for(let i=0;i<36;i++){
     const x=(l+r)/2;
     if(drain(gate,x)+x/p.load>p.ratio*drain(p.supply-gate,p.supply-x))r=x;
     else l=x;
    }
    return {gate,out:(l+r)/2};
   });
   let margin=0;
   for(let j=0;j<size;j++){
    const inv=curve.find(a=>a.out<=curve[j].gate);
    if(!inv)continue;
    for(let k=j+1;k<=size;k++){
     const side=(k-j)*du;
     if(curve[k].out>=inv.gate+side)margin=Math.max(margin,side);
    }
   }
   return {curve,margin};
  }
  const memoryCell=+p.mode===2?butterfly():null;
  const pull=x=>p.ratio*drain(p.supply-v,p.supply-x);
  const residual=x=>drain(v,x)+x/p.load-pull(x);
  let lo=0,hi=p.supply;
  for(let j=0;j<52;j++){const x=(lo+hi)/2;if(residual(x)>0)hi=x;else lo=x}
  const out=(lo+hi)/2,current=drain(v,out),G=current/(out||1);
  const tau=p.cap*1e-15/(G+1/p.load),delay=Math.LN2*tau;
  const metric=[delay,1/(2*p.stages*delay),memoryCell?.margin,
   delay+tau,p.modulation*Math.abs(out-v)/(1+p.modulation*v),
   vt*Math.log(p.ratio),vt*Math.log(p.ratio)/p.T,Math.log(9)*tau,
   .5*p.supply*current*delay,vt*Math.log1p(p.supply/Math.max(out,1e-15))][+p.mode];
  return {metric,G,out,current,memoryCell,source:pull(out),residual:{kcl:Math.abs(residual(out))},
   profile:local.map((f,j)=>({x:(j+.5)*d.L/N,voltage:out*sum(local.slice(0,j+1).map(z=>1/z))/sum(local.map(z=>1/z))}))};
 }
 const kernels=[quantum,transport,memory,sensor,circuit];
 function port(p,g,m,z=m.z){
  if(g===4)return {V:m.out,I:m.current,source:m.source};
  const G=g===2?p.off+(p.on-p.off)*z:m.G;
  const V=p.supply/(1+p.load*G);
  return {V,I:V*G,source:p.supply};
 }
 function advance(p,g,m,state,dt){
  ok(Number.isFinite(dt)&&dt>=0);
  const next=state.map((z,j)=>{
   const target=g===2?m.profile[j].target:g===4?m.out:m.G,rate=g===2?m.profile[j].rate:g===4?1e-9/(p.cap*1e-15)*(m.G+1/p.load):1/p.life;
   return z+(target-z)*(-Math.expm1(-dt*rate));
  });
  const mean=sum(next)/N;
  const terminal=g===4?{V:mean,I:m.G*mean}:
    port(p,g,{...m,G:mean},mean);
  return {state:next,...terminal};
 }
 function pulse(p,g,low,high,n,initial){
  let state=initial?.state.slice()||Array(N).fill(g===2?0:g===4?low.out:low.G);
  const rows=initial?[{t:initial.time,V:initial.V,I:initial.I,state:sum(state)/N}]:[];
  for(const [j,m] of [low,high,low].entries()){
   const dt=p.sample/n;
   for(let k=0;k<n;k++){
    const r=advance(p,g,m,state,dt);
    state=r.state;
    rows.push({t:(initial?.time??0)+(j*n+k+1)*dt,V:r.V,I:r.I,state:sum(state)/N});
   }
  }
  return rows;
 }
 function status(residual,field,limit){
  if(Object.values(residual).some(x=>!Number.isFinite(x)||x>1e-5))return 'solver';
  return Math.abs(field)>limit?'field':'ok';
 }
 function restore(doc){
  ok(doc.format===format&&Array.isArray(doc.state)&&doc.state.length===N&&doc.state.every(Number.isFinite)&&
   [doc.V,doc.I,doc.time,doc.bias].every(Number.isFinite));
  return {state:doc.state.slice(),V:doc.V,I:doc.I,time:doc.time,bias:doc.bias};
 }
 function run(g,p,initial=null){
  const d=region(p),one=Array(N).fill(1),cache=new Map();
  ok(Number.isInteger(p.steps)&&Number.isInteger(p.column)&&
   [p.sheets,p.pixels,p.stages].every(v=>v==null||Number.isInteger(v)));
  if(g===2)ok(p.on>=p.off);
  const bias=(p.common+p.bias)-p.common;
  function solve(v,T=p.T,local=one){
   const key=v+'@'+T;
   if(local===one&&cache.has(key))return cache.get(key);
   const m=kernels[g]({...p,T},d,v,local);
   ok(Number.isFinite(m.metric)&&Number.isFinite(m.G)&&m.G>=0,phConvergence);
   const t=port(p,g,m);
   m.residual.port=Math.abs(g===4?t.source-t.I-t.V/p.load:p.supply-t.V-t.I*p.load);
   m.port=t;
   if(local===one)cache.set(key,m);
   return m;
  }
  const reference=p.common,terminals=d.pins.map(a=>({...a,V:reference}));
  const equilibrium={V:reference,terminals,state:Array(N).fill(0)};
  const point=solve(bias),low=solve(0);
  const zero={...p,supply:0,light:0,dark:0};
  const idle=g===3?sensor({...p,light:0},d,0,one):low;
  const init=g===4?circuit(zero,d,0,one):g===3?{G:0}:low;
  const unbiased=port(zero,g,init);
  equilibrium.I=unbiased.I;
  equilibrium.state.fill(g===4?init.out:g===2?init.z:init.G);
  const getState=m=>g===2?m.profile.map(a=>a.target):Array(N).fill(g===4?m.out:m.G);
  const Vmax=Math.max(.01,Math.abs(bias)*1.5),direction=bias<0?-1:1;
  const ramp=grid(13,i=>bias===0?Vmax*(i-6)/6:i===8?bias:direction*Vmax*i/12);
  let state=getState(low);
  const sweep=ramp.map(v=>{
   const m=solve(v),r=advance(p,g,m,state,p.sample);
   state=r.state;
   return {v,value:m.metric,I:m.port.I,up:r.I,back:0};
  });
  for(let j=sweep.length-1;j>=0;j--){
   const r=advance(p,g,solve(sweep[j].v),state,p.sample);
   state=r.state;sweep[j].back=r.I;
  }
  const temperatures=grid(5,j=>{
   const T=p.T+(j-2)*10,m=solve(bias,T);
   return {T,value:m.metric,I:m.port.I};
  });
  const h=p.amplitude;
  const slope=k=>(solve(bias+k).port.I-solve(bias-k).port.I)/(2*k);
  const gm=(4*slope(h/2)-slope(h))/3;
  const sensitivity=grid(6,j=>{
   const local=one.map((v,i)=>Math.floor(i/4)===j?1.01:v);
   const m=solve(bias,p.T,local);
   return {x:(j+.5)*d.L/6,delta:(m.port.I-point.port.I)/.01,metric:(m.metric-point.metric)/.01};
  });
  const peak=sensitivity.reduce((a,b)=>Math.abs(a.delta)>=Math.abs(b.delta)?a:b);
  const knots=sweep.filter((_,i)=>!(i%2)).map(({v,I})=>({v,I}));
  const held=sweep.filter((_,i)=>i%2).map(({v,I},j)=>{
   const left=knots[j],right=knots[j+1];
   const predicted=left.I+(right.I-left.I)*(v-left.v)/(right.v-left.v);
   return {v,I,predicted,error:predicted-I};
  });
  const rows=pulse(p,g,idle,point,p.steps,initial),refined=pulse(p,g,idle,point,p.steps*2,initial);
  const transientError=maxAbs(rows.map((a,j)=>a.I-refined[2*j+(initial?0:1)].I));
  const snapshot={format,g,parameters:{...p},state:getState(point),...point.port,time:0,bias,region:d};
  const field=Math.abs(bias)/(d.L*1e-7);
  const worst={};
  for(const entry of cache.values())for(const [name,value] of Object.entries(entry.residual))
   worst[name]=Math.max(worst[name]||0,value);
  return {rows,point,equilibrium,sweep,temperatures,gm,sensitivity,peak,transientError,
   compact:{knots,held,maxError:maxAbs(held.map(a=>a.error))},snapshot,
   field,worst,boundary:p.limit*d.L*1e-7,status:status(worst,field,p.limit)};
 }
 return {region,quantum,transport,memory,sensor,circuit,port,advance,pulse,status,restore,run};
})();
