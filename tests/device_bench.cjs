'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const [m,sheets,labels]=Function('$','strings','labCheck','trGrid','trSum','trKB',
 ['physics','nano','deviceBench','deviceBenchUI'].map(k=>fs.readFileSync('src/'+k+'.js','utf8')).join('\n')+
 ';return [deviceBench,benchSheets,benchLabels]')(()=>({}),{},(ok,msg)=>{if(!ok)throw RangeError(msg)},
 (n,f)=>Array.from({length:n},(_,i)=>f(i)),a=>a.reduce((s,v)=>s+v,0),8.617333262e-5);
const close=(x,y,t=1e-7,at=1e-20)=>assert(Math.abs(x-y)<=at+t*Math.max(Math.abs(x),Math.abs(y)),x+' vs '+y);
const names=fs.readFileSync('roadmap/fab/objects.txt','utf8').trim().split(/\r?\n/);
const defaults=s=>Object.fromEntries(s.fields.map(([k,,v])=>[k,Array.isArray(v)?v[0][0]:v]));
for(const [g,s] of sheets.entries()){
 for(let i=0;i<10;i++){
  const p={...defaults(s),mode:String(i)};
  const r=s.run(p);
  assert(labels[g][i].startsWith(names[57+2*g].split(';')[i].replace('=',' · ')+' · '));
  const kernel=[m.quantum,m.transport,m.memory,m.sensor,m.circuit][g];
  const d=m.region(p),one=Array(24).fill(1);
  const at=(v,patch={},field=one)=>kernel({...p,...patch},d,v,field);
  const imported=m.region({...p,data:JSON.stringify({format:'VLSI-active/1',cells:[
   {l:0,r:10,interface:'cap',contact:'D',material:'SiO2',active:0,film:4},
   {l:10,r:50,interface:'oxide',contact:'Gate',material:'Si',active:1e11,film:9}]})});
  assert.equal(imported.boundaries[1].l,10);
  assert.deepEqual(imported.pins.map(a=>[a.id,a.label]),[[1,'Gate'],[2,'D'],[3,'S']]);
  assert.equal(r.equilibrium.I,0);
  assert(r.equilibrium.terminals.every(a=>a.V===p.common));
  close(s.run({...p,common:2}).point.port.I,r.point.port.I);
  const t=r.point.port;
  if(g===0){
   const flat=m.quantum({...p,mode:'0',EF:-5},{...d,ND:0},0,one);
   flat.levels.forEach((a,j)=>close(a.E,.03809982116/p.mass*((j+1)*Math.PI/d.L)**2,.014));
   close(r.point.profile.reduce((s,v)=>s+v.n,0)*d.L/24*1e-7,r.point.ns);
  }else if(g===1){
   for(const a of r.point.profile)close(a.electron+a.hole,r.point.profile.at(-1).electron);
   close(at(0).G,at(1e-12).G,1e-6);
  }else if(g===2){
   const idle=at(0),start=Array(24).fill(1);
   const half=m.advance(p,g,idle,start,2);
   const full=m.advance(p,g,idle,JSON.parse(JSON.stringify(half.state)),2);
   close(full.state[0],Math.exp(-4*p.retention/p.life));
   assert(half.state[0]<1&&half.state[0]>0);
  }else if(g===3){
   const dark=at(p.bias,{light:0});close(dark.signal,dark.dark);close(dark.photo,0);
   assert(r.point.signal>dark.signal);
  }else{
   close(t.source,t.I+t.V/p.load);
   if(i===2){
    assert(r.point.memoryCell.margin>0&&r.point.memoryCell.margin<p.supply/2);
    const vtc=r.point.memoryCell.curve;
    assert(vtc.every((v,j)=>!j||v.out<=vtc[j-1].out));
   }
   assert(r.compact.maxError<.15*p.supply/p.load+.00001);
  }
  const steady=m.advance(p,g,r.point,Array(24).fill(0),1e9);
  close(steady.I,t.I);close(steady.V,t.V);
  assert(r.sweep.every(a=>Number.isFinite(a.up+a.back)));
  assert(r.sweep.some(a=>Math.abs(a.v-p.bias)<1e-10));
  if(g===2)assert(r.sweep.some(a=>Math.abs(a.up-a.back)>1e-9));
  assert.equal(s.run({...p,limit:10}).status,'field');
  assert.equal(r.status,'ok');assert.equal(m.status({...r.point.residual,test:.1},0,1),'solver');
  assert.equal(m.status(r.point.residual,2,1),'field');
  for(const a of r.temperatures)close(at(p.bias,{T:a.T}).metric,a.value);
  const h=p.amplitude/8;
  const gm=(m.port(p,g,at(p.bias+h)).I-m.port(p,g,at(p.bias-h)).I)/(2*h);
  close(gm,r.gm,1e-4,1e-10);
  assert(r.transientError<1e-12);
  for(const sample of r.rows)assert(Number.isFinite(sample.I+sample.V));
  if(g===3)assert(r.rows[p.steps].I>r.rows[p.steps-1].I);
  const x=r.peak.x,field=one.map((_,j)=>Math.abs((j+.5)*d.L/24-x)<d.L/12?1.01:1);
  close((m.port(p,g,at(p.bias,{},field)).I-t.I)/.01,r.peak.delta,1e-5,1e-12);
  const held=r.compact.held;
  for(const a of held){
   assert(!r.compact.knots.some(k=>k.v===a.v));
   close(a.I,m.port(p,g,at(a.v)).I);
  }
  close(r.compact.maxError,Math.max(...held.map(a=>Math.abs(a.predicted-a.I))));
  if(g!==4)close(t.I*p.load+t.V,p.supply);
  const first=m.restore(JSON.parse(JSON.stringify(r.snapshot)));
  const resumed=m.pulse(p,g,at(0),r.point,p.steps,first);
  assert.equal(resumed[0].I,t.I);assert.equal(resumed[0].V,t.V);
  assert.equal(resumed[0].t,0);
 }
 console.log(g,'10 device cases passed');
}
