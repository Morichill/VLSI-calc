const fs=require('node:fs'),assert=require('node:assert/strict');
const read=k=>fs.readFileSync('src/'+k+'.js','utf8');
const [path,model,sheets,labels]=Function('$','strings','labCheck',
 ['sortModel','riskSets','arrhenius','qualStats','radPath','radResponse','radLab'].map(read).join('\n')+
 ';return [radPath,radResponse,radSheets,radLabels]')(()=>({}),{},(ok,msg)=>{if(!ok)throw RangeError(msg)});
const names=fs.readFileSync('roadmap/fab/objects.txt','utf8').trim().split(/\r?\n/);
const close=(x,y,t=1e-8)=>assert(Math.abs(x-y)<=t*Math.max(1e-18,Math.abs(x),Math.abs(y)),x+' vs '+y);
const sum=a=>a.reduce((x,y)=>x+y,0);
const defaults=s=>Object.fromEntries(s.fields.map(([k,,v])=>[k,Array.isArray(v)?v[0][0]:v]));
function balance(r){
 const b=r.balance;
 close(b.incident,b.deposited+b.escaped+b.shield);
 close(sum(r.rows.map(a=>a.MeV)),sum(r.history.map(a=>a.w*a.loss)));
 close(sum(r.depth.map(a=>a.loss)),b.deposited);
 close(sum(r.rows.map(a=>a.kg)),r.mass);
 close(r.model.defects.ion+r.model.defects.displacement,r.model.dose);
 const pulse=r.model.pulse;
 close(sum(pulse.rows.map(a=>a.mA))*pulse.dt*1000,pulse.charge);
}
for(const [g,s] of sheets.entries()){
 for(let i=0;i<10;i++){
  const p={...defaults(s),mode:String(i),rays:8,mesh:6};
  const run=o=>s.run({...p,...o}).report;
  const r=run({}),m=r.model;
  assert(labels[g][i].startsWith(names[101+2*g].split(';')[i].replace('=',' · ')+' · '));
  assert(Number.isFinite(m.value));balance(r);
  const pulse=run({profile:'pulse'});close(pulse.duration,1e-8);
  assert(pulse.duration!==r.duration&&pulse.history.every(a=>a.t<=pulse.duration));
  const spec=r.model.spectral.map(a=>a.E);
  const convert=(unit,k)=>run({unit,spectrum:spec.map((v,j)=>[v*k,j+1].join(',')).join('\n')});
  const a=convert('MeV',1),b=convert('keV',1000);
  close(a.balance.incident,b.balance.incident);
  close(sum(a.history.map(h=>h.w)),r.count);
  const central=run({spot:0,angle:0,mesh:9});
  assert(central.history.every(a=>a.hit&&a.x===50&&a.y===50));
  close(central.mass,r.mass);balance(central);
  close(run({seconds:20}).count,r.count);
  close(run({seconds:20,norm:'flux'}).count,20*r.count);
  close(run({norm:'count',seconds:50}).count,p.scale);
  assert.throws(()=>run({spectrum:'1000000000,1'}));
  close(sum(r.history.map(a=>a.w)),p.scale*p.side*p.side*1e-8);
  close(sum(r.distribution.rows.map(a=>a.count)),sum(m.spectral.map(a=>a.count)));
  close(sum(m.spectral.map(a=>a.count)),sum(r.history.map(a=>a.hit?a.transmission*a.w:0)));
  close(run({scale:0}).model.value,r.baseline);
  close(run({screen:0}).model.value,r.open);
  assert.equal(r.blockValues.length,p.blocks);
  const avg=sum(r.blockValues)/p.blocks;
  close(r.error,Math.sqrt(sum(r.blockValues.map(v=>(v-avg)**2))/(p.blocks*(p.blocks-1))),.0001);
  assert(r.rows.every(a=>a.delta===a.MeV-a.fast&&a.se>=0));
  close(sum(r.rows.map(a=>a.fast)),sum(r.depth.map(a=>a.fast)));
  const next=sheets[(g+1)%5].run({...r.parameters,kind:r.kind}).report;
  assert.deepEqual(next.units,r.units);assert.deepEqual(next.history,r.history);
  assert.deepEqual(next.origin,{lot:p.lot,layout:p.layout,side:p.side,depth:p.depth,rho:p.rho});
  const simulated=run({bench:'yes',scale:2*p.scale});
  close(simulated.model.dose,2*r.model.dose);
  assert(simulated.benchSamples.length&&simulated.bench&&!simulated.actualIrradiation);
  assert(!r.bench&&!r.benchSamples&&!r.actualIrradiation&&r.source==='calculation');
  assert.deepEqual(run({}),r);
 }
}
const p=defaults(sheets[0]);
const run=(o,g=1)=>sheets[g].run({...p,...o}).report;
const tracks='id,E_MeV,w,x0,y0,z0,x1,y1,z1,edep_MeV\na,1,1,0,0,0,99,99,10,0.2\na,1,1,99,99,10,99,99,25,0.3';
const track=run({tracks,spectrum:'1,1',screen:0,norm:'count',scale:1});
balance(track);close(track.balance.deposited,.5);close(track.balance.escaped,.5);
assert.equal(track.source,'step-import');assert.equal(track.history[0].id,'a');assert.equal(track.error,null);
assert(track.rows.filter(a=>a.MeV>0).length===12);
assert.throws(()=>run({tracks:tracks+'0\nb,1,1,0,0,0,0,0,1,2',spectrum:'1,1'}));
assert.throws(()=>run({kind:'proton',mechanism:'attenuation'}));
const normal=run({angle:0,spot:0,layers:'1,0.1\n2,0.2'});
close(normal.model.value,Math.exp(-.5));
close(normal.balance.deposited,normal.balance.incident*Math.exp(-.5)*(1-Math.exp(-.75)));
const d=model.defects({...p,niel:0},1,1);
assert(d.oxide>0&&d.bulk===0);
assert(model.defects({...p,hold:500},1,1).oxide<d.oxide);
assert.equal(model.defects({...p,niel:1},1,1).oxide,0);
const mission=run({modes:'10,0.2\n20,0.5'},4);close(mission.model.live,12);
close(mission.model.value,run({hours:12,duty:1},4).model.value);
console.log('50 radiation cases, weighted histories, step import, dose, charge, errors, replay and mission passed');
