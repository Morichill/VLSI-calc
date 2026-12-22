'use strict';
const radResponse=(()=>{
 const ok=labCheck,{grid,sum,mean}=qualStats,{source,trace,layers,tracks,units}=radPath;
 const joule=1.602176634e-13;
 // Weighted marginal distribution for particles reaching the target.
 function distribution(history,p,g,i){
  const letMode=g===0&&i===5,angular=g===0&&i===7,dep=g===1&&i===9;
  const unit=letMode?'MeV·cm²/mg':angular?'°':'MeV';
  const values=history.map(a=>{
   const energy=a.transmission?a.loss/a.transmission:0;
   return letMode?(a.length?energy/(a.length*p.rho*.1):0):
    angular?Math.acos(a.cos)*180/Math.PI:dep?energy:a.E;
  });
  const upper=Math.max(...values)||1;
  const rows=grid(32,j=>({x:(j+.5)*upper/32,count:0}));
  history.forEach((a,j)=>{
   if(a.hit)rows[Math.min(31,Math.floor(values[j]/upper*32))].count+=a.w*a.transmission;
  });
  return {unit,upper,rows};
 }
 const se=v=>v.length>1?Math.sqrt(sortModel.vari(v)/v.length):null;
 // Exact update for uniform production over the exposure followed by a dark hold.
 function defects(p,dose,duration){
  const retained=tau=>-Math.expm1(-duration/tau)*tau/duration*Math.exp(-p.hold/tau);
  const displacement=dose*p.niel,ion=dose-displacement;
  const oxide=ion*p.yield*retained(p.tau),bulk=displacement*p.bulkYield*retained(p.bulkTau);
  return {ion,displacement,oxide,bulk};
 }
 // Difference of exponentials, integrated on each interval and normalized
 // on the finite acquisition window. RC response to interval-average current.
 function pulse(p,energy){
  ok(p.fall>p.rise);
  const charge=energy*1e6/p.pair*1.602176634e-4*p.collect;
  const dt=p.fall*16/256;
  const cdf=t=>(p.fall*(-Math.expm1(-t/p.fall))-p.rise*(-Math.expm1(-t/p.rise)))/(p.fall-p.rise);
  const norm=cdf(256*dt);
  let voltage=0,width=0,peak=0,current=0,last=0;
  const rows=grid(256,i=>{
   const ns=(i+1)*dt,mA=charge*(cdf(ns)-cdf(ns-dt))/norm/dt/1000;
   voltage+=(mA*p.R/1000-voltage)*(-Math.expm1(-dt*1000/(p.R*p.C)));
   if(voltage>=p.trip){width+=dt;last=ns}
   peak=Math.max(peak,voltage);current=Math.max(current,mA);
   return {ns,mA,voltage};
  });
  if(voltage>p.trip){
   const tail=p.R*p.C/1000*Math.log(voltage/p.trip);
   width+=tail;last+=tail;
  }
  return {charge,width,peak,current,last,dt,rows};
 }
 function score(g,p,s,r){
  const i=+p.mode,{bins,area,duration}=s;
  const {energy,entries,loss,maxLoss,range,letSum}=r;
  const f=entries/area,flux=f/duration,hitRate=entries/duration;
  const dose=loss*joule/s.mass,d=defects(p,dose,duration);
  const oxide=d.oxide/1e11,bulk=d.bulk/1e12;
  const Q=pulse(p,maxLoss),active=entries>0;
  const spectral=r.bins.map((b,j)=>{
   const span=bins.length===1?p.binWidth:((bins[j+1]?.E??2*b.E-bins[j-1].E)-(bins[j-1]?.E??2*b.E-bins[j+1].E))/2;
   return {...b,density:b.count/area/duration/span,span};
  });
  const peak=Math.max(...spectral.map(a=>a.density));
  const solid=2*Math.PI*(1-Math.cos(p.angle*Math.PI/180));
  const zpeak=loss?(r.depth.indexOf(Math.max(...r.depth))+.5)*p.depth/p.mesh:0;
  const prob=entries?r.upsets/entries:0;

  const mission=p.modes?radPathModes(p.modes):[[p.hours,p.duty]];
  const hours=sum(mission.map(a=>a[0])),live=sum(mission.map(([t,duty])=>t*duty));
  const affected=r.map.filter(a=>a*joule*p.mesh**2/s.mass*live*3600/duration>=p.hot).length/p.mesh**2;
  const events=r.upsets*live*3600/duration;
  const perBit=events/(p.bits*p.words);
  const lambda=perBit*p.bits;
  // An ECC word is lost when at least two distinct bits receive hits.
  const bad=-Math.expm1(-lambda)-p.bits*(-Math.expm1(-perBit))*Math.exp(-(p.bits-1)*perBit);
  const field=defects(p,dose*live*3600/duration,hours*3600);
  const stress=field.oxide/1e11+field.bulk/1e12;
  const health=1/(1+stress);
  const values=[
   [flux,peak,f,peak,hitRate,entries?letSum/entries:0,entries?energy/entries:0,solid?flux/solid:null,energy*joule/area,energy*joule/area],
   [s.count?entries/s.count:0,peak,entries?range/entries:0,zpeak,entries?range/entries:0,
    Math.max(...r.depth)*p.mesh/p.depth,entries?loss/entries*p.niel:0,entries?loss*p.secondary/entries:0,loss*joule,entries?loss/entries:0],
   [d.oxide,d.oxide*p.interface,p.dark*Math.expm1(Math.min(60,oxide*p.bias)),100*oxide/(1+oxide),
    d.oxide*1.602176634e-19/p.cox,d.displacement,p.diffusion/Math.sqrt(1+bulk),p.depletion*(1+bulk),
    100*(-Math.expm1(-bulk)),100*bulk/(1+bulk)],
   [Q.width,prob*area,active?Math.min(p.bits,Math.floor(Q.charge/p.critical)):0,Q.peak>=p.trip?p.bias/p.R*1000:0,
    (Q.peak+p.bias)*10/p.oxideNm,p.temp+maxLoss*joule/p.heat,Q.last,
    Q.charge?1/(1+Math.exp(p.pitch**2/(2*p.radius**2))):0,Q.current,Q.charge>p.critical?p.radius*Math.sqrt(2*Math.log(Q.charge/p.critical)):0],
   [events,p.words*Math.max(0,bad)/hours,live?affected:0,p.eff*health,p.watts*health,p.margin+10*Math.log10(health),
    -Math.expm1(-stress),100*(1-health),p.bias*(1-health),1/(1+events*p.repair/hours)]
  ];
  return {value:values[g][i],field,spectral,dose,defects:d,pulse:Q,mission,live};
 }
 function radPathModes(text){
  const rows=text.split(/\r?\n/).map(line=>line.split(',').map(a=>a.trim()));
  ok(rows.length<=64&&rows.every(a=>a.length===2&&a.every(Boolean)&&+a[0]>0&&+a[0]<=1e7&&+a[1]>=0&&+a[1]<=1));
  return rows.map(a=>a.map(Number));
 }
 function run(g,p){
  ok([p.blocks,p.rays,p.seed,p.mesh,p.bits,p.words].every(Number.isInteger));
  ok(/^[\p{L}\p{N}_.-]{1,60}$/u.test(p.lot)&&/^[\p{L}\p{N}_.-]{1,60}$/u.test(p.layout));
  const s=source(p,g),stack=layers(p);
  if(p.tracks)tracks(p.tracks,s,p);
  ok(s.events.length<=8192);
  const n=p.mesh**2;
  function empty(){
   return {entries:0,energy:0,loss:0,escaped:0,shield:0,incident:0,maxLoss:0,range:0,letSum:0,upsets:0,
    map:Array(n).fill(0),depth:Array(p.mesh).fill(0),bins:s.bins.map(({E})=>({E,count:0,loss:0}))};
  }
  const detailed=empty(),open=empty(),quick=empty(),blocks=grid(p.blocks,empty);
  const diffs=grid(p.blocks,()=>Array(n).fill(0)),history=[];
  function add(r,a,t,w){
   const count=t.hit?w*t.transmission:0;
   r.entries+=count;r.energy+=a.E*count;r.loss+=t.loss*w;r.incident+=a.E*w;
   r.escaped+=t.escaped*w;r.shield+=t.shield*w;
   r.bins[a.bin].count+=count;r.bins[a.bin].loss+=t.loss*w;
   r.range+=t.length*count;
   if(t.length)r.letSum+=t.loss*w/(t.length*p.rho*.1);
   const single=t.transmission?t.loss/t.transmission:0;
   if(count>0)r.maxLoss=Math.max(r.maxLoss,single);
   if(single*1e6/p.pair*1.602176634e-4*p.collect>=p.critical)r.upsets+=count;
  }
  for(const a of s.events){
   const block=blocks[a.block],delta=diffs[a.block];
   function process(r,shield,fast){
    const t=trace(a,p,shield,fast,(cell,z,loss)=>{
     const v=loss*a.w;r.map[cell]+=v;r.depth[z]+=v;
     if(r===detailed){block.map[cell]+=v*p.blocks;block.depth[z]+=v*p.blocks;delta[cell]+=v*p.blocks}
     if(fast)delta[cell]-=v*p.blocks;
    });
    add(r,a,t,a.w);
    if(r===detailed){
     add(block,a,t,a.w*p.blocks);
     history.push({id:a.id,block:a.block,t:a.t,x:a.x,y:a.y,dx:a.dx,dy:a.dy,cos:a.cos,E:a.E,w:a.w,species:a.species,...t});
    }
   }
   process(open,[],false);process(quick,stack,true);process(detailed,stack,false);
  }
  const model=score(g,p,s,detailed),fast=score(g,p,s,quick).value;
  const blockValues=p.tracks?[]:blocks.map(r=>score(g,p,s,r).value);
  const independent=!p.tracks;
  const rows=detailed.map.map((loss,j)=>({
   x:j%p.mesh,y:Math.floor(j/p.mesh),kg:s.mass/n,MeV:loss,Gy:loss*joule*n/s.mass,
   open:open.map[j],fast:quick.map[j],delta:loss-quick.map[j],
   se:independent?se(diffs.map(a=>a[j])):null
  }));
  const depth=detailed.depth.map((loss,j)=>({um:(j+.5)*p.depth/p.mesh,loss,fast:quick.depth[j],open:open.depth[j]}));
  const bench=p.bench==='yes'?model.pulse.rows.filter((_,i)=>i%4===0).map(a=>({
   ns:a.ns,mV:Math.round(1000*a.voltage),uA:Math.round(1000*a.mA)
  })):null;
  const report={distribution:distribution(history,p,g,+p.mode),benchSamples:bench,format:'VLSI-radiation/1',group:g,mode:+p.mode,kind:s.kind,parameters:p,
   source:p.tracks?'step-import':'calculation',bench:p.bench==='yes',actualIrradiation:false,units,
   origin:{lot:p.lot,layout:p.layout,side:p.side,depth:p.depth,rho:p.rho},mass:s.mass,count:s.count,duration:s.duration,
   history,rows,depth,model,baseline:score(g,p,s,empty()).value,open:score(g,p,s,open).value,fast,
   error:independent&&blockValues.every(Number.isFinite)?se(blockValues):null,blockValues,
   balance:{incident:detailed.incident,shield:detailed.shield,escaped:detailed.escaped,deposited:detailed.loss}};
  return {rows,report};
 }
 return {run,defects,pulse};
})();
