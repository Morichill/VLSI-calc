'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const sheets=[];
const [wafer,initial,labels]=Function('researchLab',['waferProcess','waferLab'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n')+
 '\nreturn [waferProcess,waferStarts,waferLabels]')(s=>sheets.push(s));
const close=(a,b,tol=1e-9)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),a+' vs '+b);
assert.equal(sheets.length,5);
const objects=fs.readFileSync('roadmap/fab/objects.txt','utf8').split(/\r?\n/);
let chain;
for(const [group,sheet] of sheets.entries()){
 const defaults=Object.fromEntries(sheet.fields.map(([k,,v])=>[k,Array.isArray(v)?v[0][0]:v]));
 const expected=objects[13+group*2].split(';');
 for(let i=0;i<10;i++){
  const key=group*10+i;
  assert.equal(labels[key].split('|')[0],expected[i].replace('=',' · '));
  const p={...defaults,mode:String(i),initial:initial[group][i],notch:31};
  if(group===2)p.equilibrium=p.initial/5;
  if(group===0&&i===7)p.feed=.02;
  const r=sheet.run(p);
  close(r.volume,Math.PI*p.d**2*p.h/4);
  const base=wafer.mesh(p.d,0);
  for(const z of r.rows){
   const [x,y]=wafer.rotate(z.x_mm,z.y_mm,-31);
   close(x,base[z.cell].x);close(y,base[z.cell].y);
  }
  const bad=structuredClone(r.passport);
  bad.fields[key].basis=bad.fields[key].basis==='bulk'?'surface':'bulk';
  assert.throws(()=>wafer.read(bad));
  bad.fields[key].basis=r.passport.fields[key].basis;
  bad.fields[key].unit='invalid';
  assert.throws(()=>wafer.read(bad));
  assert.equal(sheet.run({...p,curve:'100,1\n200,1'}).warning,true);
  assert.deepEqual(sheet.run(p).rows,r.rows);
  const prior=JSON.stringify(r.passport);
  const replay=sheet.run({...p,prior,initial:777,minutes:0});
  assert.deepEqual(replay.rows.map(z=>z.before),r.rows.map(z=>z.after));
  const pure=sheet.run({...p,scatter:0,radial:0,mix:0});
  if(group===0){
   close(r.productMg+r.wasteMg,r.inputMg);
   const kg=r.volume*p.rho*1e-9;
   const basis=i===9?1:i===7?r.area*1e-6:kg;
   close(pure.inputMg,(p.initial+p.feed*p.minutes)*basis);
  }else if(group===1){
   const z=pure.rows[0];
   if(i===7)assert(!("solid" in z||"liquid" in z));
   else close(z.solid,p.partition*p.tracer*(1-z.f)**(p.partition-1));
   close(z.speed*p.latent*1e9/60000+p.loss,p.kappa*p.gradient*1100);
  }else if(group===2){
   const homogeneous=sheet.run({...p,radial:0,scatter:0});
   homogeneous.rows.forEach(z=>close(z.after,pure.rows[0].after));
  }else if(group===3){
   close(r.volume-r.passport.depth.reduce((a,h,j)=>a+h*r.rows[j].area_mm2,0),r.removed);
   close(pure.removed,pure.area*p.preston*p.pressure*p.velocity*p.minutes/1000);
  }else{
   const flat=sheet.run({...p,filmE:p.baseE,cteFilm:p.cteBase});
   for(const z of flat.rows){close(z.curvature,0);close(z.stress,0)}
  }
  close(r.coreShare*r.core+(1-r.coreShare)*r.rim,r.mean);
  close(r.series[0].time,0);
  assert.deepEqual(replay.rows.map(z=>z.after),r.rows.map(z=>z.after));
  close(r.profiles[0][6],r.profiles[1][6]);
  close(r.profiles[0][6],r.rows[0].after);
  const spike=sheet.run({...p,minutes:0,scatter:0,initial:1,spot:50,spike:4});
  assert.equal(spike.peak,50);
  close(r.use,Math.PI*(p.d/2-p.edge)**2/r.area);
  const fixed=sheet.run({...p,uncertainty:0});
  assert.equal(fixed.low,fixed.high);
  assert(r.windows.length>0);
  for(const range of r.windows)for(const t of range){
   const direct=sheet.run({...p,minutes:t});
   assert(Math.abs(direct.mean-r.target)<=r.tol+1e-12);
  }
  assert.deepEqual(wafer.read(prior),r.passport);
  assert.equal(replay.unit,r.unit);
  assert.deepEqual(replay.rows.map(z=>[z.x_mm,z.y_mm]),r.rows.map(z=>[z.x_mm,z.y_mm]));
  if(!i)chain=sheet.run({...p,prior:chain?JSON.stringify(chain):''}).passport;
 }
 console.log(sheet.name,'10 modes passed');
}
assert.equal(chain.steps,5);
assert.deepEqual(Object.keys(chain.fields),['0','10','20','30','40']);
const equal=wafer.laminate(.001,.001,100e9,100e9,.001);
close(equal.curvature,.75);close(equal.strain,.0005);
assert.throws(()=>wafer.read({...chain,mesh:'wrong'}));
console.log('9001–10500, five-stage handoff and laminate limit OK');

function inputs(g){
 return Object.fromEntries(sheets[g].fields.map(([k,,v])=>[k,Array.isArray(v)?v[0][0]:v]));
}
{
 const target=40*Math.exp(-.06*3.13);
 const p={...inputs(0),scatter:0,radial:0,goal:'manual',target,tolerance:.001};
 const r=sheets[0].run(p);
 assert.equal(r.windows.length,1);
 close(r.windows[0][0],-Math.log((target+r.tol)/40)/.06);
 close(r.windows[0][1],-Math.log((target-r.tol)/40)/.06);
 assert.deepEqual(sheets[0].run({...p,target:80}).windows,[]);
 const a=sheets[0].run({...p,feed:.4,minutes:3});
 const b=sheets[0].run({...p,feed:.4,minutes:7,prior:JSON.stringify(a.passport)});
 const all=sheets[0].run({...p,feed:.4});
 close(b.mean,all.mean);
 close(a.wasteMg+b.wasteMg,all.wasteMg);
 const prior=JSON.stringify(a.passport);
 const carry=sheets[0].run({...p,mode:'1',minutes:0,prior,from:'0'});
 close(carry.mean,a.mean);
 assert.throws(()=>sheets[0].run({...p,prior,mode:'7',from:'0'}));
}
{
 const p={...inputs(2),scatter:0,radial:0,curve:'300,1\n500,3\n800,1',cool:300,T:800};
 const r=sheets[2].run(p);
 close(r.mean,p.equilibrium+(p.initial-p.equilibrium)*Math.exp(-2*p.rate*p.minutes));
 const g=wafer.mesh(100,0);
 const v=g.map(z=>z.i===0?100:0),out=wafer.diffuse(g,v,1);
 close(out.reduce((a,x,i)=>a+x*g[i].area,0),100*g[0].area);
}
console.log('Narrow time band, continuous feed, conservative exchange and ramp integration OK');
