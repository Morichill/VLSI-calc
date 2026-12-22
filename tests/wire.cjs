'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const [m,sheets,labels]=Function('$','strings','labCheck',
 ['wireProcess','wireLab'].map(k=>fs.readFileSync('src/'+k+'.js','utf8')).join('\n')+
 ';return [wireProcess,wireSheets,wireLabels]')(()=>({}),{},ok=>{if(!ok)throw RangeError()});
const names=fs.readFileSync('roadmap/fab/objects.txt','utf8').trim().split(/\r?\n/);
const close=(x,y,t=1e-8)=>assert(Math.abs(x-y)<=t*Math.max(Math.abs(x),Math.abs(y),1e-24),x+' vs '+y);
const sum=a=>a.reduce((x,y)=>x+y,0);
for(const [g,s] of sheets.entries()){
 const defaults=Object.fromEntries(s.fields.map(([k,,v])=>[k,Array.isArray(v)?v[0][0]:v]));
 const expected=names[46+2*g].split(';');
 for(let i=0;i<10;i++){
  const p={...defaults,mode:String(i),net:'42'},r=s.run(p),a=r.parts[p.pick];
  assert(labels[g][i].startsWith(expected[i].replace('=',' · ')+' · '));
  assert(m.audit(r.parts,p));
  const bad=structuredClone(r.parts);
  bad[3].area-=1;assert(!m.audit(bad,p));bad[3].area+=1;
  bad[3].levels.splice(1,1);assert(!m.audit(bad,p));
  const broken=structuredClone(r.parts);
  delete broken[3].layers.V1;
  assert.deepEqual(m.assemble(broken,p).open,[3]);
  assert(!m.audit(broken,p));
  assert.throws(()=>m.geometry({...p,offset:p.width}));
  assert(m.geometry({...p,offset:p.width/3})[4].overlap<a.overlap);
  assert(r.network.nodes.every(n=>n.net==='42')&&r.network.edges.every(e=>e.net==='42'));
  close(m.rho(p,300),p.rho);
  close(m.lineR(p,a,300),p.rho*p.length*(.75/(a.w*a.t)+.25/a.area));
  for(const n of [1,8,32]){
   const cells=m.mesh(p,a,n);
   assert(cells.every(c=>c.area>0));
   close(sum(cells.map(c=>c.dx)),p.length);
   close(sum(cells.map(c=>c.dx*(a.w*a.t-c.area))),a.voidVolume);
  }
  close(a.density,p.width/p.pitch);
  assert(r.parts[0].density<a.density);
  if(g===0){
   const b=r.parts[0],rs=p.sheet+p.rho/b.t,lt=Math.sqrt(p.rc*1e6/rs);
   const exact=rs*lt/(b.w*Math.tanh(p.length/lt));
   for(const n of [1,8,35]){
    const strip=m.strip(p,b,300,n);
    close(strip.R,exact);close(sum(strip.cells.map(c=>c.A)),p.current);
   }
   assert(m.strip({...p,rc:p.rc*2},a,300).R>m.strip(p,a,300).R);
  }else if(g===1){
   const d=m.fill({...p,seconds:500},a,300);
   assert(d.voidVolume>0);
   d.history.forEach((v,j,rows)=>{
    assert(v.volume>=0&&v.porosity<=1+1e-10);
    if(j)assert(v.volume<=rows[j-1].volume);
    if(j&&rows[j-1].closed)close(v.volume,rows[j-1].volume);
   });
   close(m.fill({...p,seconds:500,side:.01},a,300).voidVolume,0);
  }else if(g===2){
   const flat=m.cmp({...p,loading:0},a,300);
   close(flat.left,a.t-p.speed*p.seconds*p.pressure);
   assert(m.cmp(p,a,300).removal>m.cmp(p,r.parts[0],300).removal);
  }else if(g===3){
   for(const {Y} of r.spectrum){
    for(let j=0;j<4;j++){
     assert(Y[j][j][0]>=sum(Y[j].map(([re],k)=>k===j?0:Math.abs(re)))-1e-12);
     for(let k=0;k<4;k++)assert.deepEqual(Y[j][k],Y[k][j]);
    }
   }
   assert(r.spectrum[0].R<r.spectrum.at(-1).R);
  }else{
   const nodes=m.power(p,r.parts,p.T);
   for(const node of nodes)assert(Math.abs(node.residual)<1e-12&&node.T>=p.T);
   close(sum(nodes.map(c=>c.supply)),p.current*(9+p.extra));
   assert(nodes.some(c=>c.T>p.T));
  }
  const profile=JSON.stringify(r.parts.map(b=>[b.w*.89,b.t*.95]));
  const measured=m.evaluate(g,{...p,profile},p.T,true);
  assert(measured.parts[4].area<a.area);
  assert(measured.values.every(Number.isFinite));
  assert(m.lineR(p,measured.parts[4],p.T)>m.lineR(p,a,p.T));
  const independent=m.rank(g,p,.002);
  const first=r.sensitivity[0];
  const slope=independent.find(v=>v.key===first.key).slope;
  assert(Math.abs(slope)>=Math.abs(independent[0].slope)*.98,[g,i,first.key,independent[0].key]);
  assert.equal(r.values[r.max],Math.max(...r.values));
  assert.equal(r.parts[r.max].polygon.length,4);
  assert.deepEqual(r.values,m.evaluate(g,{...p,pick:r.max},p.T).values);
  assert(r.extraction.every((x,j)=>x.net==='42'&&x.model.net===x.net&&x.polygon===j));
  assert.throws(()=>m.geometry({...p,width:p.pitch}));
  const variants=s.run({...p,spread:80}).variants;
  assert(variants.length<10&&variants.length>0);
  const doc=JSON.parse(JSON.stringify(r.aging));
  assert.deepEqual(m.geometry(doc.parameters),r.parts);
  close(doc.baseline,r.values[p.pick]);
 }
}
console.log('50 wire cases, TLM, fill, CMP, passivity, KCL and geometry transfer passed');
