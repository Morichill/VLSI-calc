'use strict';
const qualProcess=(()=>{
 const ok=labCheck,{grid,sum,mean,acceleration}=qualStats;
 const clip=x=>Math.min(1,Math.max(0,x)),format='VLSI-qualification/1';
 // All schedules use hours. A missing read never becomes a failure.
 function schedule(p){
  let calendar=0,active=0;
  const entries=[];
  const phases=p.schedule?p.schedule.trim().split(/\r?\n/).map(line=>{
   const cols=line.split(',').map(a=>a.trim());
   ok(cols.length===4&&cols.every(v=>v!==''&&Number.isFinite(+v)));
   return cols.map(Number);
  }):grid(p.cycles*2,j=>[j%2?p.rest:p.on,j%2?0:p.reverse==='yes'&&j%4===2?-1:1,
    j%2?p.ambient:p.T,p.skip&&(j+1)%p.skip===0?0:1]);
  ok(phases.length<=512);
  for(const [dt,level,T,read] of phases){
   ok(dt>=0&&dt<=1e7&&Math.abs(level)<=10&&T>=150&&T<=800&&(read===0||read===1));
   if(!dt)continue;
   const start=calendar;calendar+=dt;
   if(level)active+=dt;
   entries.push({start,time:calendar,active,dt,level,T,read:!!read});
  }
  ok(entries.length&&active>0);
  return {entries,calendar,active};
 }
 function pulse(p,initial,level,T){
  const n=96,dt=p.width*1e-9/n;
  const trace=[];
  let power=0,temperature=initial,input=0,lost=0,Imax=0,peak=initial,above=0;
  for(let j=0;j<n;j++){
   const t=(j+.5)*dt,source=p.voltage*level*(-Math.expm1(-t/(p.rise*1e-9)));
   const R=p.resistance*Math.max(.1,1+p.tcr*(temperature-300));
   const I=source/(R+p.series),energy=I*I*R*dt;
   const next=(temperature+(energy+dt*T/p.rth)/p.capacity)/(1+dt/(p.rth*p.capacity));
   trace.push(Math.abs(I));power=Math.max(power,I*I*R);
   input+=energy;lost+=dt*(next-T)/p.rth;
   if(Math.abs(I*R)>=p.clamp)above+=dt;
   temperature=next;peak=Math.max(peak,next);Imax=Math.max(Imax,Math.abs(I));
  }
  const stored=p.capacity*(temperature-initial);
  function crossing(f){
   const j=trace.findIndex(x=>x>=f*Imax);
   const v=j?trace[j-1]:0;
   return dt*((j?j-.5:0)+(j?1:.5)*(f*Imax-v)/(trace[j]-v));
  }
  const front=Imax?(crossing(.9)-crossing(.1))*1e9:0;
  return {temperature,peak,power,front,input,lost,stored,error:input-lost-stored,Imax,above};
 }
 function advance(g,p,s,a){
  const level=a.level*p.coupling,on=!!level,drive=Math.abs(level),dt=a.dt;
  const next={...s},ramp=-Math.expm1(-dt/p.tau);
  next.T=s.T+(a.T-s.T)*ramp;
  const before=next.T;
  if(g===3&&on){
   next.pulse=pulse(p,next.T,level,a.T);
   next.T=next.pulse.temperature;
  }else next.pulse=null;
  next.peak=Math.max(s.peak,next.T,on?before+p.useT-p.T:0,next.pulse?.peak||0);
  // Exact mean fixture temperature for a constant setpoint over dt.
  const local=a.T+(s.T-a.T)*ramp*p.tau/dt,thermal=acceleration(local,p.T,p.Ea);
  const weight=on?drive**p.exponent:0;
  const dose=dt*weight*thermal/p.life;
  next.equivalent+=dt*weight*thermal;
  if(weight){
   const serviceT=local+(p.useT-p.T);ok(serviceT>0);
   next.service+=dt*weight*acceleration(serviceT,p.T,p.Ea);
  }
  next.damage+=dose;
  if(g===0){
   const capture=on?drive*thermal/p.capture:0,loss=thermal/p.recovery;
   const target=Math.sign(level)*capture/(capture+loss);
   next.trap=s.trap+(target-s.trap)*(-Math.expm1(-dt*(capture+loss)));
   next.damage=s.damage+dose*(1+Math.abs(next.trap));
  }
  if(g===1){
   const loss=clip(s.void);
   const current=drive/Math.max(.05,1-loss);
   const growth=on?dt/p.life*thermal*current**p.exponent:0;
   next.void=1-(1-loss)*Math.exp(-growth);
   next.damage=s.damage+growth;
   next.mass+=Math.sign(level)*growth*(1+p.gradient/100);
   next.creep+=dt*thermal*drive*p.strain/p.life;
   next.cycles+=+(on&&!s.on);
  }
  if(g===2){
   next.humidity+=(on?p.RH-s.humidity:p.initialRH-s.humidity)*(-Math.expm1(-dt/p.moistureTau));
   next.strain=Math.max(s.strain,Math.abs(next.T-s.T)*p.cte*1e-6);
   next.cycles+=+(on&&!s.on);
   const ratio=p.freq/p.resonance;
   next.motion=s.motion+(drive*p.acceleration/Math.hypot(1-ratio*ratio,2*p.damping*ratio)-s.motion)*ramp;
   next.shock=Math.max(s.shock,next.motion);
   next.damage=s.damage+dose*(1+next.humidity+next.strain);
  }
  if(g===3)next.damage=s.damage+(next.pulse?.input||0)/p.energy;
  if(g===4)next.damage=(next.equivalent/p.life)**p.shape;
  next.on=on;
  return Object.assign(next,{time:a.time,active:a.active,bench:a.T,local:level,level:a.level,read:a.read,before});
 }
 function path(g,p,program){
  let s={time:0,active:0,T:p.ambient,peak:p.ambient,bench:p.ambient,level:0,local:0,trap:0,damage:0,
   void:0,mass:0,creep:0,humidity:p.initialRH||0,cycles:0,motion:0,shock:0,strain:0,
   on:false,read:true,equivalent:0,service:0,pulse:null};
  const states=[s];
  for(const a of program.entries){s=advance(g,p,s,a);states.push(s)}
  return states;
 }
 function metric(g,p,s){
  const trap=Math.abs(s.trap),d=s.damage;
  if(g===0)return [p.amplitude*(s.trap+p.permanent*d),100*(-Math.expm1(-d)),p.leakage*Math.exp(Math.min(50,d)),
    s.active,p.amplitude*trap,p.window*Math.exp(-d),p.polar*Math.exp(-d),p.ratio*Math.exp(-d),
    100*(trap+p.permanent*d),p.recovery*Math.log1p(trap*100)][+p.mode];
  if(g===1)return [s.void*p.length,s.mass*p.massScale,p.phase*Math.sqrt(1+d),100*s.void,s.creep,
   p.crack*(1+p.strain*s.cycles)**2,p.depth*d*p.RH,p.isolation*Math.exp(-d*p.RH),
   p.area*s.void,p.baseR*s.void/Math.max(.001,1-s.void)][+p.mode];
  if(g===2)return [100*d,clip((p.cold-s.T)/100),s.active,p.leakage*Math.exp(Math.min(50,s.humidity*d)),
   s.time,s.cycles,s.strain,s.motion,s.shock,s.motion*p.bend][+p.mode];
  if(g===3){
   const a=s.pulse;
   if(!a&&+p.mode!==6)return 0;
   return [a?.Imax||0,a?.front||0,p.resistance*Math.max(.1,1+p.tcr*(s.T-300)),
    a?.Imax||0,(a?.above||0)*1e9,a?.power||0,s.active,
    (a?.input||0)*1e6,(a?.peak??s.T)-(s.before??s.T),(a?.Imax||0)*p.series][+p.mode];
  }
  return 1-Math.exp(-d);
 }
 function failureSignal(g,p,s){
  const i=+p.mode,v=metric(g,p,s);
  if(g===0)return [Math.abs(v),v,v,s.damage,v,p.window-v,p.polar-v,p.ratio-v,v,v][i];
  if(g===1)return [v,Math.abs(v),v-p.phase,v,v,v-p.crack,v,p.isolation-v,v,v][i];
  if(g===2)return [v,v,s.damage,v,s.humidity,s.damage,v,v,v,v][i];
  if(g===3)return i===6?s.damage:v;
  return s.damage;
 }
 const thresholds=[
  [45,50,2,1,25,1,10,20,30,12],
  [4,.6,.35,45,.03,.3,.2,3e8,.5,.5],
  [80,.3,1,2,.6,1,.0003,2,2,.002],
  [.4,3,11,.4,10,2,1,1,10,2],
  [1,1,1,1,1,1,1,1,1,1]
 ];
 function cohort(p){
  if(p.selection){
   const doc=JSON.parse(p.selection);
   ok(doc.format==='VLSI-sort/1'&&Array.isArray(doc.decisions)&&doc.decisions.length<=12000);
   const rows=doc.decisions.filter(a=>a.result==='pass');
   ok(rows.length&&rows.every(a=>typeof a.id==='string'&&typeof a.lot==='string'&&Number.isFinite(a.value)));
   ok(new Set(rows.map(a=>a.id)).size===rows.length);
   const center=mean(rows.map(a=>a.value)),sigma=Math.sqrt(mean(rows.map(a=>(a.value-center)**2)));
   return rows.slice(0,p.count).map(a=>({id:a.id,lot:a.lot,initial:a.value,z:(a.value-center)/(sigma||1)}));
  }
  const rand=sortModel.random(p.seed);
  return grid(p.count,i=>{
   const z=rand();return {id:'D'+(i+1),lot:'L'+(1+i%4),initial:1+p.spread*z,z};
  });
 }
 function observe(unit,states,values,limit,other=Infinity){
  let last=0;
  for(let j=0;j<states.length;j++){
   const s=states[j];
   if(other<=s.time)return {...unit,type:'other',time:other,lower:other};
   if(!s.read||values[j]===null)continue;
   if(values[j]>=limit)return {...unit,type:'primary',time:s.time,lower:last};
   last=s.time;
  }
  return {...unit,type:'censored',time:last,lower:last};
 }
 function levels(p){
  const synthetic=!p.levels;
  const series=synthetic?[-20,0,20].map(t=>({T:p.T+t,time:p.life/acceleration(p.T+t,p.T,p.Ea)})):
   p.levels.trim().split(/\r?\n/).map(line=>{
    const f=line.split(',');ok(f.length===2);return {T:+f[0],time:+f[1]};
   });
  ok(series.length<=1000);
  return {synthetic,series,...qualStats.fitStress(series)};
 }
 function run(g,p){
  ok((g!==4||Number.isInteger(p.redundancy))&&[p.count,p.cycles,p.seed,p.skip,p.slots].every(Number.isInteger));
  const stress=levels(p);
  if(!stress.synthetic){
   ok(stress.Ea>0&&stress.Ea<=1.8);
   p={...p,Ea:stress.Ea};
  }
  const program=schedule(p),states=path(g,p,program),end=states.at(-1),i=+p.mode;
  const limit=p.auto==='yes'?thresholds[g][i]:p.limit;
  const signals=states.map((s,j)=>j?failureSignal(g,p,s):0);
  const external=!!p.observations;
  let seed=(p.seed+271)>>>0;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)+.5)/4294967296;
  const samples=external?qualStats.observations(p.observations):cohort(p).map((unit,j,all)=>{
   const frac=(j+.5)/all.length;
   let threshold=limit*Math.exp(p.spread*unit.z);
   if(g===4){
    threshold=i===3?Math.exp(p.shape*p.sigma*unit.z):
     -Math.log1p(-frac)*Math.exp(p.spread*unit.z);
    threshold*=limit;
   }
   const other=p.compete>0?-p.life*Math.log(rand())/p.compete:Infinity;
   return observe({...unit,threshold},states,signals,threshold,other);
  });
  const primary=samples.filter(a=>a.type==='primary'),other=samples.filter(a=>a.type==='other');
  const fit=qualStats.estimate(samples,g===4&&i===3);
  const empirical=qualStats.empirical(samples),last=empirical.at(-1);
  const planning=qualStats.planning(p);
  const projection=qualStats.project(fit,p,{...end,calibrationPeak:stress.synthetic?0:Math.max(...stress.series.map(a=>a.T))});
  const rows=states.map((s,j)=>({time:s.time,active:s.active,bench:s.bench,T:s.T,
   level:s.level,local:s.local,read:+s.read,value:metric(g,p,s),signal:signals[j],limit,damage:s.damage,trap:s.trap}));
  const lots=[...new Set(samples.map(a=>a.lot))];
  // One-way random effects on log follow-up times, with unequal batch sizes.
  const groups=lots.map(l=>samples.filter(a=>a.lot===l).map(a=>Math.log1p(a.time)));
  const grand=mean(groups.flat()),N=samples.length,K=groups.length;
  const between=sum(groups.map(y=>y.length*(mean(y)-grand)**2));
  const within=sum(groups.map(y=>{const u=mean(y);return sum(y.map(x=>(x-u)**2))}));
  const lotVariance=K>1&&N>K?Math.max(0,(between/(K-1)-within/(N-K))*(K-1)/
    (N-sum(groups.map(y=>y.length**2))/N)):null;
  const exposure=sum(samples.map(a=>a.time));
  let value=metric(g,p,end);
  if(g===4)value=[primary.filter(a=>a.time<=p.early).length/samples.length,exposure?primary.length/exposure:null,
    fit.point,fit.point,last.primary,lotVariance,stress.Ea,end.equivalent,
    primary.length/samples.length,1-(1-last.S)**p.redundancy][i];
  else if(g===0&&i===3||g===2&&[2,4,5].includes(i)||g===3&&i===6){
   const j=signals.findIndex((v,j)=>v>=limit&&states[j].read);
   value=j<0?null:g===2&&i===5?states[j].cycles:states[j].time;
  }else if(g===3||g===2&&i===7)value=Math.max(...rows.slice(1).map(a=>a.value));
  const counts={primary:primary.length,other:other.length,censored:samples.length-primary.length-other.length};
  const report={format:'VLSI-qualification/1',group:g,mode:i,automaticApproval:false,
    source:external?'observations':p.selection?'simulation-from-sort':'simulation',parameters:p,limit,
    samples,counts,empirical,fit,projection,planning,stress,rows,value};
  return {value,limit,program,states,samples,fit,counts,empirical,planning,projection,stress,rows,report};
 }
 return {schedule,pulse,advance,path,metric,failureSignal,cohort,observe,levels,run};
})();
