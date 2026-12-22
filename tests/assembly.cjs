'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const [m,sheets,labels]=Function('$','strings','labCheck',
 ['physics','assemblyProcess','assemblyLab'].map(k=>fs.readFileSync('src/'+k+'.js','utf8')).join('\n')+
 ';return [assemblyProcess,assemblySheets,assemblyLabels]')(()=>({}),{},ok=>{if(!ok)throw RangeError()});
const names=fs.readFileSync('roadmap/fab/objects.txt','utf8').trim().split(/\r?\n/);
const close=(x,y,t=1e-8)=>assert(Math.abs(x-y)<=t*Math.max(1,Math.abs(x),Math.abs(y)),x+' vs '+y);
const defaults=s=>Object.fromEntries(s.fields.map(([k,,v])=>[k,Array.isArray(v)?v[0][0]:v]));
for(const [g,s] of sheets.entries()){
 for(let i=0;i<10;i++){
  const p={...defaults(s),mode:String(i),X:23,Y:-4,angle:71,probeX:2,probeY:-1};
  const r=s.run(p),{A,B}=r;
  const local=m.transform(m.transform(r.probe.xyz,A.model.root,true),A.model.layers[2].frame,true);
  local.forEach((v,j)=>close(v,r.probe.local[j]));
  assert(labels[g][i].startsWith(names[68+2*g].split(';')[i].replace('=',' · ')+' · '));
  for(const a of A.model.layers)close(a.volume,p.L*p.W*a.h);
  assert.throws(()=>m.pairs([['a','b'],['b','a']]));
  for(const material of ['Si','Cu',p.matA,p.matB]){
   const at=m.property(material,300);
   for(const k of ['E','alpha','k'])for(const T of [299.999999,300.000001])close(m.property(material,T)[k],at[k],1e-6);
  }
  const src=A.initial.map((c,j)=>({...c,stress:j-19,temperature:250+j}));
  assert.deepEqual(m.project(src),src);
  const averaged=m.project([{l:0,r:1,stress:5,temperature:300},{l:1,r:3,stress:11,temperature:360}],1);
  close(averaged[0].stress,9);close(averaged[0].temperature,340);
  const solve=patch=>m.scenario(g,{...p,...patch},p.matA,A.initial);
  assert.equal(A.phases.at(-1).reaction,0);
  assert(Math.abs(A.fixed)<Math.abs(A.free));
  close(solve({fixture:0}).fixed,A.free);
  if(g===0){
   const flat=m.plate(A.model,300,0,0);
   close(flat.curvature,0);close(flat.strain,0);
  }else if(g===1){
   close(A.load,p.force);
   close(A.contactSolution.reaction,-p.force);
   assert(A.contactSolution.pressure.every(v=>v>=0));
   close(solve({force:0}).load,0);
  }else if(g===2){
   const stack=A.stackNodes;
   for(let j=1;j<3;j++)assert.deepEqual(stack[j-1].at(-1),stack[j][0]);
  }else if(g===3){
   const wet=m.moisture(p,m.property(p.matA,p.T),p.RH);
   for(const c of wet.field)close(c,p.RH);
   close(wet.stress,0);
   assert(A.wet.rh>=p.initialRH&&A.wet.rh<=p.RH);
  }else{
   close(A.heat.board+A.heat.cooler,p.power+p.boardPower);
   for(const h of A.heat.history.slice(1))close(h.storage+h.loss,p.power+p.boardPower);
   if(i===9)assert.equal(solve({time:.001}).value,null);
  }
  const elastic=solve({yield:1e6});
  close(elastic.residual,0);
  const joint=m.property(p.matA,p.T);
  const loaded=m.shearStep(.001,.04,joint,1e6);
  const unloaded=m.shearStep(0,.04,joint,1e6,loaded.residual);
  close(unloaded.stress,0);close(unloaded.residual,0);
  close(A.cooling.at(-1).residual,A.residual);
  for(const sample of A.cooling){close(sample.load,p.force);assert(Math.abs(sample.stress)<=p.yield+1e-8)}
  const mirrored=solve({tilt:-p.tilt});
  A.rows.forEach((a,j)=>{
   const b=mirrored.rows.at(-1-j);
   close(a.free,b.free);close(a.fixed,b.fixed);close(a.pressure,b.pressure);
  });
  const shifted=solve({cx:1.75,cy:-.3});
  close(p.L*p.W-shifted.area,Math.PI*p.radius**2);
  assert.deepEqual(m.sensor(A,{...p,scale:1}),r.probe);
  close(r.probe.displacement,A.free*(p.probeX**2-p.L**2/4)*500+p.tilt*p.probeX);
  const doc=JSON.parse(JSON.stringify(r.history));
  const values=doc.draws.map(a=>a.value).sort((a,b)=>a-b);
  if(r.q95!==null)close(values[29]*.55+values[30]*.45,r.q95);
  assert.deepEqual(A.inputs,B.inputs);
  assert.equal(r.probe.surface,'die.top');
  close(r.probe.xyz[2],(p.base+p.bond+p.die)/1000);
  assert.deepEqual(doc.phases.map(a=>a.operation),['place','clamp','cool','release']);
  close(doc.phases.at(-1).residual,A.residual);
  assert.deepEqual(s.run(doc.parameters).draws,doc.draws);
 }
 console.log(g,'10 assembly scenarios passed');
}
