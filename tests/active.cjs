'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const [m,sheets,labels]=Function('$','strings','labCheck',
 ['patternCore','activeProcess','activeLab'].map(k=>fs.readFileSync('src/'+k+'.js','utf8')).join('\n')+
 ';return [activeProcess,areaSheets,activeLabels]')(()=>({}),{},ok=>{if(!ok)throw RangeError()});
const names=fs.readFileSync('roadmap/fab/objects.txt','utf8').trim().split(/\r?\n/);
const close=(a,b,tol=2e-8)=>assert(Math.abs(a-b)<=tol*Math.max(1,Math.abs(a),Math.abs(b)),a+' ≠ '+b);
const integral=(cells,key)=>cells.reduce((s,c)=>s+(c.r-c.l)*c[key],0);
const sample={format:'VLSI-relief/1',unit:'nm',dx:5,layers:[{layer:'1',rings:[[[0,0],[80,0],[80,320],[0,320]]]}]};
for(const [g,s] of sheets.entries()){
 const defaults=Object.fromEntries(s.fields.map(([k,,v])=>[k,Array.isArray(v)?v[0][0]:v]));
 const expected=names[35+2*g].split(';');
 for(let i=0;i<10;i++){
  const p={...defaults,mode:String(i),points:'10 3 train\n140 7 test',target:-1e24,tolerance:0};
  assert(labels[g][i].startsWith(expected[i].replace('=',' · ')+' · '));
  const run=patch=>s.run({...p,...patch});
  const r=run(),base=m.initial({cover:.2,a:.1,b:.2,c:.3,...p,data:JSON.stringify(sample)});
  assert(!base[0].open&&base[16].open);
  const weights=m.scatter(base,10);
  close(weights.reduce((a,x)=>a+5*x,0),240);
  const hidden=base[0];
  const noFlux=m.step(hidden,{growth:1,exchange:0,dose:1,tau:1,rolloff:0,length:320,expansion:1,...p},g,i,{T:900,flux:0},.1);
  assert.deepEqual(noFlux,m.step(hidden,{growth:1,exchange:0,dose:1,tau:1,rolloff:0,length:320,expansion:1,...p},g,i,{T:900,flux:2},.1));
  base.forEach((c,j)=>c.dose=j*j);
  for(const kind of ['auto','coarse','fine'])close(integral(base,'dose'),integral(m.remap(base,kind),'dose'));
  assert.throws(()=>m.valid({...hidden,material:'SiO2',phase:.2}));
  assert.throws(()=>m.valid({...hidden,b:1.02}));
  assert.notEqual(m.coefficient(hidden),m.coefficient({...hidden,face:'111'}));
  assert.deepEqual(r.times,[0,p.t1,p.t1+p.t2]);
  const cells=r.structure.cells;
  if(g===0){
   const closed=run({J1:0,J2:0,carry:1});
   for(const c of closed.structure.cells)close(c.cover+c.bath,p.cover);
  }else if(g===1){
   close(integral(cells,'dose'),160*p.dose*(p.J1*p.t1+p.J2*p.t2));
   for(const [j,col] of r.map3D.columns.entries())for(const k of ['retained','activated']){
    assert.equal(col[k].length,8);
    for(const z of col[k])close(z.reduce((a,b)=>a+b)*5e-7,cells[j][k==='retained'?'dose':'active']);
   }
  }else if(g===2){
   cells.forEach((c,j)=>close(c.height,cells[cells.length-1-j].height));
  }else if(g===3){
   const equal=run({a:.3,b:.3,c:.3,J1:0,J2:0});
   for(const c of equal.structure.cells)for(const k of ['a','b','c'])close(c[k],.3);
   const sealed=run({J1:0,J2:0});
   for(const c of sealed.structure.cells)close(c.a+c.b+c.c,p.a+p.b+p.c);
  }else{
   const flat=run({Ea:0,T1:300,T2:300,J1:0,J2:0,threshold:299});
   for(const c of flat.structure.cells){close(c.budget,p.rate*(p.t1+p.t2));close(c.hot,p.t1+p.t2)}
  }
  const flux=m.balance(.6,.4,.7,.5);close(flux.outgoing-flux.incoming,.7);
  const fine=run({grid:'fine'}).structure.cells;
  assert(cells.length>32&&cells.length<fine.length);
  for(const k of ['cover','film','temperature','dose','b'])close(integral(fine,k),integral(cells,k),.015);
  const trial=run({limit:.01,J1:.7,t1:.75,t2:.25});
  assert(trial.rejected>0,[g,i]);close(trial.times.at(-1),1);
  if(g===1)close(integral(trial.structure.cells,'dose'),160*p.dose*(.7*.75+p.J2*.25));
  const values=r.rows.flatMap(a=>[a.start,a.first,a.end,a.branch]);
  assert.deepEqual(r.scale,[Math.min(...values),Math.max(...values)]);
  for(const a of r.rows)close(a.delta1+a.delta2,a.end-a.start);
  assert.deepEqual(run({branch:.25}).structure,r.structure);
  assert.equal(r.residuals[1].set,'test');
  close(r.residuals[1].error,r.rows[cells.findIndex(c=>c.r>140)].end-7);
  assert.equal(r.violation,r.rows[0].x);
  const doc=JSON.parse(JSON.stringify(r.structure));
  assert.deepEqual(m.device(doc,{rp:45,tilt:1,sigma:12,sign:1,...p},i).map(c=>[c.contact,c.interface]),
   cells.map(c=>[c.contact,c.interface]));
  assert.doesNotThrow(()=>run({data:JSON.stringify(doc)}));
 }
}
const source=sheets[1].run({...Object.fromEntries(sheets[1].fields.map(([k,,v])=>[k,Array.isArray(v)?v[0][0]:v])),sign:'-1',rp:62});
const next=sheets[3].run({...Object.fromEntries(sheets[3].fields.map(([k,,v])=>[k,Array.isArray(v)?v[0][0]:v])),data:JSON.stringify(source.structure)});
assert.deepEqual(next.structure.implant,source.structure.implant);
close(integral(next.structure.cells,'active'),integral(source.structure.cells,'active'));
m.poisson(Array(32).fill(0),11.7,1).forEach((v,j)=>close(v,1-(j+1)/33));
console.log('50 active area cases, balances, remeshing, branch isolation, 3D dose and Poisson passed');
