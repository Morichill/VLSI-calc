'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({$(){return {}},strings:{},compactMode:true});
for(const file of ['labSheet','xrd','transport','hetero','coatings','filmStack','growth','epiGrowth','mbeFront','mbeProgram','mbeStructure','cvdFlow','cvdMix','carbonizeStep','carbonize','sicPairs','vacuumGrowth','pvdTrace','aldCycles','filmStructure','sectionStats']){
 vm.runInContext(fs.readFileSync('src/'+file+'.js','utf8'),ctx,{filename:file+'.js'});
}
const models=vm.runInContext('growthModels',ctx);
function run(name,changes={}){
 const m=models.get(name);
 const p=Object.fromEntries(m.fields.map(([k,,v])=>[k,Array.isArray(v)?v[0][0]:v]));
 const r=m.run({...p,...changes});
 JSON.stringify(r,(_,v)=>{if(typeof v==='number')assert(Number.isFinite(v));return v});
 return r;
}
function close(a,b,tol=1e-9){assert(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),a+' vs '+b)}
for(const L of [0,.02,.7,10]){
 const r=run('mbe',{L});
 close(r.surface+r.desorbed+r.filmGe,r.inGe);
 close(r.dose,1.44e12);
 close(r.layers.reduce((a,x)=>a+x.h,0),r.z);
 if(!L)close(r.surface+r.desorbed,0);
}
close(run('mbe',{shutters:'100 4.995 0 0',periods:1}).z,10);
assert.throws(()=>run('mbe',{shutters:'10 6 -1 0'}));
for(const T of [650,1000,1500]){
 const r=run('epiCvd',{T});
 for(const k of [r.Si,r.Ge])close((k.used+k.out)/k.feed,1);
 close(r.xGe,r.Ge.flux/(r.Ge.flux+r.Si.flux));
}
close(run('epiCvd',{Ge:0}).xGe,0);
close(run('epiCvd',{Si:0}).xGe,1);
assert.throws(()=>run('epiCvd',{H:10}));
const seed=run('carbonize'),film=run('carbonize',{over:60});
close(seed.consumed*4.995e15,seed.usedC);
close(seed.consumed,film.consumed);
close(film.gasPairs,1.2e17);
assert(film.z>seed.z&&seed.coverage>.99);
close(run('carbonize',{flux:0}).z,0);
assert.throws(()=>run('carbonize',{available:.1}));
assert.throws(()=>run('carbonize',{flux:0,over:5}));
const si={name:'Si',a:0,b:100,x0:0,x1:0,sigma:0};
const stack=ctx.growthStack(film,[si]);
close(stack.at(-1).b,100+film.z-film.consumed);
close(stack.at(-1).a,film.z);
assert.throws(()=>ctx.growthStack(film,[{...si,name:'SiO2'}]));
console.log('MBE inventory, CVD feeds and 3C-SiC conversion passed');

for(const compactMode of [true,false]){
 ctx.compactMode=compactMode;
 const e=run('ebeamFilm',{delay:0});
 assert(e.mean>0&&e.T>300&&e.T<e.Tb);
 close(e.residual,0,1e-5);
 close(e.fraction,.95*(1-180**2/(75**2+180**2)),1e-7);
 close(run('ebeamFilm',{delay:120}).mean,0);
 close(run('ebeamFilm',{I:0,delay:0}).mg,0);
 assert.throws(()=>run('ebeamFilm',{U:30,I:2000,a:1}));
 const dc=run('magFilm',{duty:1,reactive:0});
 close(dc.theta,0);close(dc.yieldEff,.65);
 const mag=run('magFilm');
 assert(mag.mean>0&&mag.theta>0&&mag.theta<1&&mag.theta1<mag.theta0&&mag.mean<dc.mean);
 close(run('magFilm',{duty:0}).mean,0);
 close(run('magFilm',{P:0}).mean,0);
 close(run('magFilm',{measured:mag.mean}).calibration,1);
 assert(run('magFilm',{p:2}).mean<mag.mean);
 console.log('Compact',compactMode,'Al evaporation and magnetron mean nm',e.mean,mag.mean);
}

for(const seed of [1,53,123456]){
 for(const stick of [0,.22,1]){
  const p=run('porosity',{seed,stick});
  assert.equal(p.area,192*64+p.open+p.closed);
  close(p.mean*(1-p.phi),80);
  close(p.rho*p.mean,2.33*80);
  assert.equal(p.rows.reduce((a,r)=>a+r.solid,0),64*192);
  assert.equal(p.map.join('').split('x').length-1,p.closed);
  assert.deepEqual(p.map,run('porosity',{seed,stick}).map);
  if(!stick)assert.equal(p.phi,0);
  else assert(p.closed>0);
  if(stick===1)assert(p.open>0);
  assert.equal(p.map.join('').split('o').length-1,p.open);
 }
}
const net=run('misfitNet',{alpha:0});
close(net.R*.008*net.spacing_nm,.384/2);
close(net.stress_MPa,-run('misfitNet',{f:-.8,alpha:0}).stress_MPa);
assert(net.thread_cm2<1e9&&net.energy_J_m2>0);
assert.equal(run('misfitNet',{h:net.hc}).R,0);
assert.equal(run('misfitNet',{f:0}).spacing_nm,null);
close(run('misfitNet',{f:0}).stress_MPa,54);
close(run('misfitNet',{k:0}).thread_cm2,1e9);
const col=run('columns');
assert(col.survivors<32);
close(col.grains.reduce((a,g)=>a+g.area_nm2,0),240*80);
close(col.grains.reduce((a,g)=>a+g.surface_nm,0),240);
assert(run('columns',{anis:0}).rows.every(r=>r.grains===32));
assert.equal(run('columns',{count:1}).edges,0);
assert.throws(()=>run('columns',{width:1}));
assert.throws(()=>run('porosity',{w:90.2}));
console.log('Porosity, connectivity, misfit, threading and column area checks passed');

for(const face of ['si001','si111','ge001','alloy20','geSi','siGe']){
 const calc=changes=>run('mbeFront',{face,...changes});
 const r=calc(),f=r.final;
 assert(r.period>0&&r.peaks.length>2);
 assert(r.residual<1e-12&&r.xrr===null&&r.periodError===null);
 close(f.incident,r.open*.25);
 close(f.h,r.unit*f.units);
 close(f.step+f.island,f.units);
 close(f.Si+f.Ge,f.units);
 close(f.incident,f.rejected+f.mobile+f.des+f.units);
 assert(r.rows.every((v,i)=>v.I>=0&&v.I<=1&&v.theta>=0&&v.theta<1&&(!i||v.t>r.rows[i-1].t)));
 assert(r.rows.filter(v=>v.t<=.5).every(v=>v.units===0));
 assert(r.rows.filter(v=>v.t>=60).every(v=>v.beam===0));
 const atClose=calc({hold:0}).final;
 assert(f.mobile<atClose.mobile&&f.units>atClose.units);
 close(f.incident,atClose.incident);
 assert(calc({delay:10}).final.h<f.h);
 assert(calc({T:1000}).Si.sticking<r.Si.sticking&&calc({flux:1}).Ge.sticking<r.Ge.sticking);
 assert(calc({width:3}).stepShare>.5&&calc({width:500}).stepShare<.5);
 close(r.Si.migration,Math.sqrt(4*r.Si.D/r.Si.rate));
 const conserved=calc({kdSi:0,kdGe:0,hold:500});
 close(conserved.final.des,0);close(conserved.final.incident-conserved.final.rejected,conserved.final.units);
 const measured=calc({observed:5,xrr:2});
 close(measured.periodError,r.open*r.unit/5-2);
 close(measured.modelError,f.h-2);
 const short=calc({delay:0,stop:.1});
 assert(short.period===null&&short.hPeriod===null);
 close(calc({xrr:1}).periodError,r.open*r.unit/r.period-1);
 // Compare peak spacing to the independent steady flux limit.
 close(r.period,1/r.speed,.002);
 if(face==='si111')close(r.unit,.5431/Math.sqrt(3));
 if(face==='si001')close(r.unit,.5431/4);
 if(face==='geSi'){
  assert(r.normal>0&&r.parallel<0);
  close(calc({coherent:0}).unit,.5658/4);
 }
 if(face==='siGe'){
  assert(r.normal<0&&r.parallel>0);
  close(calc({coherent:0}).unit,.5431/4);
 }
 if(face.startsWith('alloy'))assert(r.xGe>0&&r.xGe<1);
 console.log(face,'nm',f.h,'period',r.period,'max balance error',r.residual);
}
assert.throws(()=>run('mbeFront',{delay:60}));
assert.throws(()=>run('mbeFront',{flux:5,stop:100}));

for(const mode of ['carbon','boron','phosphorus','antimony','halfGe','grade','delta','multi']){
 const calc=changes=>run('mbeProgram',{mode,...changes});
 const r=calc(),f=r.final;
 assert(r.period>0&&r.peaks.length>2&&r.residual<1e-11&&r.layers.length<=81);
 assert(r.rows.every((v,i)=>v.theta>=0&&v.theta<1&&v.I>=0&&v.I<=1&&
  (!i||v.t>r.rows[i-1].t&&v.h>=r.rows[i-1].h)));
 close(f.incident,.25*r.open);
 close(f.incident,f.Si+f.Ge+f.mobile+f.rejected+f.des);
 close(f.incidentX,f.filmX+f.mobileX+f.rejectedX+f.desX);
 close(f.stepX+f.islandX,f.filmX);
 close(f.h,r.layers.reduce((v,l)=>v+l.h,0));
 close(f.depth_nm,0);
 close(r.rows[0].depth_nm,f.h);
 assert(r.rows.filter(row=>row.t<=.5).every(row=>row.h===0));
 assert(r.Si.sticking>calc({T:950}).Si.sticking&&r.Ge.sticking>calc({flux:.5}).Ge.sticking);
 assert(calc({width:2}).stepShare>.5&&calc({width:500}).stepShare<.5);
 assert(calc({delay:5}).final.h<f.h);
 close(calc({observed:5,xrr:2}).periodError,r.unit*r.open/5-2);
 close(calc({xrr:1}).periodError,r.unit*r.open/r.period-1);
 close(r.Si.migration,Math.sqrt(4*r.Si.D/r.Si.rate));
 if(r.dopant){
  close(f.incidentX,.00025*(mode==='delta'?2:r.open));
  close(f.dose_cm2,r.rows.slice(1).reduce((sum,v,i)=>sum+(v.h-r.rows[i].h)*v.concentration_cm3*1e-7,0));
  assert(f.desX>0&&f.filmX>0&&f.mobileX>0);
  close(calc({trace:0}).final.filmX,0);
  close(calc({trace:2000}).final.filmX,2*f.filmX);
  assert(calc({T:950}).impurity.sticking<r.impurity.sticking);
 }else close(f.incidentX,0);
 if(mode==='delta'){
  const off=r.rows.find(v=>v.t===27.5);
  assert(off&&off.mobileX>0&&off.filmX<f.filmX);
  assert(r.rows.filter(v=>v.t<=25.5).every(v=>!v.filmX));
  assert.throws(()=>calc({pulse:59}));
 }
 if(mode==='multi'){
  assert.equal(r.layers.length,9);
  for(let i=0;i<8;i++)assert(i%2?r.layers[i].x>.5:r.layers[i].x<.5);
  assert(r.layers[2].x>0);
  assert.throws(()=>calc({pairs:1.5}));
 }
 if(mode==='grade'){
  assert(r.layers[0].x<r.layers[40].x);
  const descending=calc({from:.9,to:.1});
  assert(descending.layers[0].x>descending.layers[40].x);
 }
 if(mode==='halfGe')close(r.inventory.Ge.incident,r.inventory.Si.incident);
 console.log(mode,'nm',f.h,'period',r.period,'balance',r.residual);
}
assert.throws(()=>run('mbeProgram',{constants:'0.1 2 3'}));

// Closed solution for a constant source, followed by relaxation without a beam.
const advance=vm.runInContext('mbeAdvance',ctx);
const c={step:.125,island:.125,escape:.25,sticking:.8};
const pool={incident:0,des:0,rejected:0,mobile:0,film:0,step:0};
for(let j=0;j<100;j++)advance(pool,c,2,.04);
close(pool.mobile,3.2*(1-Math.exp(-2)),1e-12);
close(pool.film,(6.4-pool.mobile)/2,1e-12);
advance(pool,c,0,3);
close(pool.mobile,3.2*(1-Math.exp(-2))*Math.exp(-1.5),1e-12);
close(pool.film,pool.des,1e-12);
close(pool.error,0,1e-12);
const frozen={incident:0,des:0,rejected:0,mobile:0,film:0,step:0};
advance(frozen,{...c,escape:0},2,1,0);
close(frozen.mobile,1.6);close(frozen.film,0);

for(const mode of ['grade','multi','delta']){
 const p=run('mbeProgram',{mode,pairs:40});
 const layers=ctx.growthStack(p);
 close(layers.at(-1).b,p.final.h);
 assert.equal(layers.length,p.layers.length);
 layers.forEach((l,i)=>close(l.x0,p.layers.at(-1-i).x));
}
console.log('MBE analytic source, relaxation, frozen pool and reversed depth order passed');

for(const mode of ['buffer','well','soi','vicinal','si28','si30']){
 const calc=changes=>run('mbeStructure',{mode,...changes});
 const r=calc(),f=r.final;
 assert(r.period>0&&r.peaks.length>2&&r.residual<1e-11);
 close(f.incident,.25*r.open);
 close(f.incident,f.Si+f.Ge+f.des+f.mobile+f.rejected);
 close(f.step+f.island,f.Si+f.Ge);
 close(f.h,r.stages.reduce((v,l)=>v+l.h,0));
 close(f.h,r.layers.reduce((v,l)=>v+l.h,0));
 assert(r.rows.every((v,i)=>v.I>=0&&v.I<=1&&v.theta>=0&&v.theta<1&&(!i||v.t>r.rows[i-1].t)));
 assert(r.rows.filter(v=>v.t<=.5).every(v=>v.h===0));
 assert(calc({delay:5}).final.h<f.h&&calc({hold:0}).final.mobile>f.mobile);
 assert(calc({T:950}).Si.sticking<r.Si.sticking&&calc({flux:.5}).Ge.sticking<r.Ge.sticking);
 assert(calc({width:2,angle:5}).stepShare>.5&&calc({width:500,angle:.005}).stepShare<.5);
 close(calc({xrr:1}).periodError,r.unit*r.open/r.period-1);
 close(calc({observed:5,xrr:2}).periodError,r.unit*r.open/5-2);
 close(r.Ge.migration,Math.sqrt(4*r.Ge.D/r.Ge.rate));
 assert(calc({stop:.55}).period===null);
 if(mode==='buffer'){
  assert.equal(r.layers.length,2);
  assert(r.stages[0].Ge.D<r.stages[1].Ge.D);
  assert(r.rows.find(v=>v.t===r.edges[0]).mobile>0);
  close(calc({seedT:800}).final.h,run('mbeFront',{face:'geSi'}).final.h);
  assert.throws(()=>calc({seedT:900}));
 }
 if(mode==='well'){
  assert.equal(r.layers.length,3);
  assert(r.layers[1].x>r.layers[0].x&&r.layers[1].x>r.layers[2].x&&r.layers[1].x<1);
  assert(calc({wellPart:.6}).wellHeight>r.wellHeight);
  close(r.inventory.Ge.incident,openDose(r.open,.4,.8));
 }
 if(mode==='soi'){
  const stack=ctx.growthStack(calc({includeSOI:'yes'}));
  assert.equal(stack.map(v=>v.name).join(','),'Si,Si,SiO2');
  close(stack[2].a,r.boxDepth);close(stack[2].b,r.boxDepth+145);
  close(calc({box:200}).final.h,f.h);
 }
 if(mode==='vicinal')close(calc({risers:'2'}).width,2*r.width);
 if(r.mass){
  close(r.ng_cm2,r.atoms_cm2*r.mass/6.02214076e23*1e9);
  assert.equal(r.layers[0].name,r.label);
 }
 console.log(mode,'nm',f.h,'RHEED s',r.period,'residual',r.residual);
}
function openDose(duration,central,x){return duration*.25*(central+(1-central)*x)}
const light=run('mbeStructure',{mode:'si28'}),heavy=run('mbeStructure',{mode:'si30'});
close(light.final.h,heavy.final.h);
close(heavy.ng_cm2/light.ng_cm2,heavy.mass/light.mass);
assert(run('mbeStructure',{mode:'si30',massPower:.5}).Si.D<light.Si.D);

for(const feed of ['SiH4','Si2H6','SiH2Cl2','SiHCl3','SiCl4','GeH4','Ge2H6']){
 const calc=opts=>run('cvdFlow',{feed,...opts});
 const r=calc(),first=r.line[0],last=r.line.at(-1);
 assert(r.rows.length>600&&first.C>last.C&&first.surface<first.C);
 assert(r.maxError<1e-12&&r.clipped===0);
 for(const {nu} of r.reactions)for(let i=0;i<3;i++)
  close(Object.entries(nu).reduce((a,[key,v])=>a+v*r.atoms[key][i],0),0);
 for(const v of r.rows){
  close(r.km*(v.C-v.surface),v.used*.015/(.2/41),1e-13);
  assert(v.free>0&&v.free<1&&v.rate_nm_s>=0);
 }
 assert(r.high>r.low&&r.slope>0);
 assert(calc({delta:10}).mean<r.mean);
 assert(calc({KH:0,K:0,KL:0}).mean>r.mean);
 assert(calc({kg:0}).mean>r.mean);
 assert(calc({scale:.001,E:.01}).crossover===null);
 close(calc({T:r.crossover,edge:0,kg:0}).line[0].Da,1);
 const check=calc({samples:'0 '+r.line[20].h_nm+'\n100,'+(last.h_nm+2)});
 close(check.rmse,Math.sqrt(2));
 assert.throws(()=>calc({samples:'101,2'}));
 if(['SiHCl3','SiCl4'].includes(feed))close(calc({h2:0}).mean,0);
 console.log(feed,r.mean,r.crossover,r.maxError);
}

const recipes=['sige','dcsGe','nitride','dcsN','teos','ozone','oxide','wfH','wfSi','tin','mts','propane','ethylene'];
for(const recipe of recipes){
 const calc=changes=>run('cvdMix',{recipe,...changes}),r=calc();
 const v=r.line[0];
 assert(r.mean>0&&r.high>r.low&&r.slope>0&&r.maxError<1e-12&&!r.clipped,recipe);
 assert(r.line.at(-1).C<v.C&&v.surface<v.C&&v.free<1&&r.rows.length>600);
 for(const reaction of r.reactions)for(const element of r.elements)
  close(Object.entries(reaction.nu).reduce((a,[k,b])=>a+b*(r.atoms[k][element]||0),0),0);
 for(const cell of r.rows){
  close(r.km*(cell.C-cell.surface),cell.flux,1e-13);
  close(r.km*(cell.B-cell.surfaceB),cell.fluxB,1e-13);
  if(!r.alloy)close(cell.usedB,r.q*cell.used);
  assert(cell.rate_nm_s>=0&&cell.free>0);
 }
 close(calc({T:r.crossover,edge:0,kg:0}).line[0].Da,1);
 assert(calc({delta:10}).mean<r.mean);
 assert(calc({K:1}).mean<r.mean);
 // With a limiting co-reactant, less P can actually free sites (ozone).
 const noLoss=calc({kg:0});
 assert(noLoss.line[0].gas===0&&noLoss.line[0].C>v.C);
 assert(recipe==='ozone'?noLoss.mean<r.mean:noLoss.mean>r.mean,recipe);
 close(calc({samples:'0,'+(r.line[20].h_nm+3)}).rmse,3);
 if(r.Q&&!r.alloy)close(calc({second:0,h2:0}).mean,0);
 if(r.alloy){
  close(calc({second:0}).layers[0].x,0);
  assert(calc({second:100}).layers[0].x>r.layers[0].x);
  close(calc({T:r.geCross,edge:0,kg:0}).line[0].DaGe,1);
 }
 if(['SiNx','SiOx'].includes(r.M))assert(calc({nitrogen:.7,oxygen:.8}).maxError<1e-12);
 console.log(recipe,r.mean,r.crossover,r.maxError);
}

const axes=models.get('sicPairs').fields[0][2];
assert.equal(axes.length,20);
for(const [axis] of axes){
 const r=run('sicPairs',{axis});
 const first=r.samples[0].row,last=r.samples.at(-1).row;
 assert.equal(first.delta_nm,undefined);
 assert(r.rows.length>=2&&first.factor!==last.factor);
 assert(r.rows.some(v=>v.h_nm!==first.h_nm||v.Si_nm!==first.Si_nm),axis);
 close(r.consumed,last.Si_nm);
 close(r.layers[0].h,last.h_nm);
 const check=run('sicPairs',{axis,series:last.factor+' '+first.factor,
  checks:first.factor+' '+first.h_nm+'\n'+last.factor+' '+(last.h_nm+2)});
 close(check.rmse,Math.SQRT2);
 assert.deepEqual(Array.from(check.validation,v=>v.within_nm),[1,0]);
 close(check.layers[0].h,first.h_nm);
 for(const {row,cells} of r.samples){
  assert(row.maxError<1e-12&&row.sigma_nm>=0&&row.void_pct>=0&&row.void_pct<=100);
  assert.equal(cells.length,25);
  close(row.sigma_nm,Math.sqrt(cells.reduce((s,c)=>s+(c.h-row.h_nm)**2,0)/25));
  assert.equal(row.t99_s===null,cells.some(c=>c.coverage<.99));
  for(const c of cells){
   close(c.interface_nm-c.top_nm,c.h);
   close(c.solid+c.cOut,c.cIn);
   close(c.solid+c.siOut+c.removed*4.995e15,c.siIn+c.consumed*4.995e15);
   assert(c.vacancies>=0&&c.escaped>=0&&c.remaining>=0&&c.coverage<=1);
   close(c.consumed+c.remaining,axis==='soi'?row.factor:20);
  }
 }
 console.log('SiC',axis,r.rows.length,Math.max(...r.rows.map(v=>v.maxError)));
}
const pair=opts=>run('sicPairs',{axis:'pressure',...opts});
assert.equal(pair({series:'0 10'}).rows[0].h_nm,0);
assert.equal(pair({series:'0 10'}).rows[0].t99_s,null);
assert(pair({soi:.1,siFlux:0}).rows.every(v=>v.t99_s===null));
assert(pair({escape:0}).rows.every(v=>v.escaped_nm===0));
assert(pair({escape:0}).rows.at(-1).void_pct>pair({}).rows.at(-1).void_pct);
assert.equal(pair({checks:'60 1'}).validation[0].extrapolated,1);
for(const series of ['1','0 0','0 -1','1,,2','bad 3'])assert.throws(()=>pair({series}));
assert.throws(()=>pair({axis:'face111',series:'0.5 1'}));
assert.throws(()=>pair({checks:'1 2 3'}));

ctx.compactMode=true;
const pvdModes=models.get('pvdTrace').fields[0][2];
assert.equal(pvdModes.length,20);
const arc=[0,15,30,45,60].map(a=>a+' '+100*Math.cos(a*Math.PI/180)**2).join('\n');
for(const [mode] of pvdModes){
 const calc=opts=>run('pvdTrace',{mode,...opts});
 const r=calc({arc});
 close(r.n,2);
 close(r.logRMSE,0);
 close(r.nodes.reduce((sum,v)=>sum+v.weight,0),1);
 assert(new Set(r.nodes.map(v=>v.weight)).size>2);
 assert(new Set(r.nodes.map(v=>Math.hypot(v.x-12,v.y).toFixed(5))).size>=3);
 assert(r.screenLoss>0&&r.useful>0&&r.useful+r.screenLoss<1);
 close(r.useful,r.mean*1e-6*Math.PI*75**2*r.rho/r.mass);
 for(const v of r.rows){
  close(v.bottom_nm+1.6*(v.left_nm+v.right_nm),v.top_nm);
  close(v.top_nm,v.flux_ug_cm2_s*120*.85*10/r.rho);
 }
 assert(r.bottom>0&&r.bottom<1&&r.left>0&&r.right>0);
 const q=calc({arc,qcm:r.qFlux*.6,observed:r.witness*.6/.85+2});
 close(q.capture,.6);close(q.residual,-2);
 const clear=calc({arc,aperture:0});
 assert(clear.screenLoss===0&&clear.mean>=r.mean);
 const narrow=calc({arc,aperture:28});
 assert(narrow.screenLoss>r.screenLoss&&narrow.mean<r.mean);
 const fixed=calc({arc,rpm:0});
 assert(Math.abs(fixed.left-fixed.right)>.001);
 assert(Math.abs(fixed.witness-r.witness)>1e-4);
 assert(calc({arc,tilt:0,rpm:0}).mean!==fixed.mean);
 console.log('PVD',mode,'nm',r.mean,'efficiency',r.useful);
}
ctx.compactMode=false;
const tracePVD=opts=>run('pvdTrace',opts);
const pointPVD=tracePVD({mode:'beam_Al',offset:0,width:.1,tilt:0,skew:0,power:1,aperture:0});
const wide=tracePVD({mode:'beam_Al',offset:0,width:.1,tilt:0,skew:0,power:1,aperture:48});
assert(wide.screenLoss>0);
close(wide.mean,pointPVD.mean);
assert.throws(()=>tracePVD({aperture:1,sensor:75,rpm:0,qcm:1}));
close(pointPVD.useful,.85*75**2/(180**2+75**2),.002);
close(tracePVD({mode:'beam_Al',offset:0,width:.1,power:1,aperture:48}).screenLoss,90**2/(90**2+48**2),1e-6);
close(tracePVD({rpm:6}).mean,tracePVD({rpm:12}).mean);
assert(tracePVD({rpm:.25}).mean>0);
assert(tracePVD({mode:'react_TiN',poison:1}).mass<tracePVD({mode:'react_TiN',poison:0}).mass);
for(const bad of [{qcm:1e6},{qcm:1,witness:0,observed:5},{arc:'0 1'},{arc:'0 2\n0 1'},{arc:'0 1\n40 2'},
 {arc:'0 1\n90 0'},{probe:80},{power:-.5},{tilt:60,H:40}])assert.throws(()=>tracePVD(bad));
