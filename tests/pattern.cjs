'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),sheets=[];
const [c,model,labels]=Function('ClipperLib','lithoLab',['patternCore','patternProcess','patternLab'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n')+
 ';return [patternCore,patternProcess,patternLabels]')(require('../src/vendor/clipper.js'),s=>sheets.push(s));
const close=(x,y,tol=1e-8)=>assert(Number.isFinite(x)&&Math.abs(x-y)<=tol*Math.max(1,Math.abs(y)),x+' vs '+y);
const objects=fs.readFileSync('roadmap/fab/objects.txt','utf8').split(/\r?\n/);
assert.equal(sheets.length,5);
const rect=c.box(8,12,24,52),ring=c.box(12,18,18,26).reverse();
const a=c.raster([rect]),nested=c.raster([rect,ring,c.box(13,19,17,25)]);
const two=c.raster([c.box(8,12,24,29),c.box(8,32,24,52)]);
const e={x:8,y:32,nx:1,ny:0};
const signed=r=>r.reduce((sum,[x,y],j)=>sum+x*r[(j+1)%r.length][1]-y*r[(j+1)%r.length][0],0);
for(const [g,s] of sheets.entries()){
 const defaults=Object.fromEntries(s.fields.map(([k,,v])=>[k,Array.isArray(v)?v[0][0]:v]));
 const expected=objects[24+2*g].split(';');
 for(let i=0;i<10;i++){
  const p={...defaults,mode:String(i),col:-2,row:7,originX:5.7,originY:1.9};
  const r=s.run(p);
  assert.equal(labels[g*10+i].split('|')[0],expected[i].replace('=',' · '));
  assert(Number.isFinite(r.metric),[g,i,r.metric]);
  const layer={layer:p.layer,rings:[rect.map(pt=>pt.map(x=>x*p.dx*p.scale))]};
  const paths=c.bind([layer],p.layer,p.scale,p.dx);
  assert.deepEqual(paths,[rect]);
  assert.throws(()=>c.bind([layer,layer],p.layer,p.scale,p.dx));
  assert.deepEqual(c.invert(c.invert(a)),a);
  const target=Float64Array.from(r.target);
  assert.deepEqual(c.blur(target,1.8,13),c.blur(target,1.8,64));
  if(g===0){
   const moved=c.offset(paths,2)[0];
   assert.deepEqual(moved.map(pt=>pt.join()).sort(),c.box(6,10,26,54).map(pt=>pt.join()).sort());
  }else if(g===1){
   const open=model.forward(c.array(()=>1),{...p,dose:1,leak:0},g,i);
   open.field.forEach(x=>close(x,1));
  }else if(g===2){
   const zero=model.forward(target,{...p,seconds:0},g,i);
   for(const h of zero.height)close(h,p.thickness);
  }else if(g===3){
   const impulse=c.array((x,y)=>+(x===32&&y===32));
   const b=model.alt(impulse,p,i);
   assert(b.every(Number.isFinite));
   const w=c.kernel(p.blur/p.dx),t=c.kernel(p.tail/p.dx);
   const main=w[w.length>>1]**2,tail=t[t.length>>1]**2;
   const control=[(main+p.eta*tail)/(1+p.eta),main*(1+p.eta),main,(main+p.eta*tail)/(1+p.eta),
    p.residual+(1-p.residual)*main,1/(1+Math.exp(-14*(main-.5))),main,
    2*w[w.length>>1]*w[(w.length>>1)+1],main+2*w[w.length>>1]*w[(w.length>>1)+2],0][i];
   close(b[32*64+32],control);
  }else{
   const flat=model.section(target,{...p,blur:0,bow:0,taper:0},i);
   for(const z of flat)assert.deepEqual(z.field,target);
   assert.equal(r.relief.slices.length,9);
  }
  assert.deepEqual(model.profile(target,e,true),model.profile(target,e).reverse());
  close(c.crossings([0,2],.5)[0],.75);
  const moved=c.shift(a,2);
  close(model.edgeShift(model.profile(moved,e),.5),2);
  assert.equal(c.topology(a,two).split,1);
  assert.equal(c.topology(two,a).bridges,1);
  assert.equal(c.topology(two,c.array(()=>0)).lost,2);
  assert.deepEqual(c.noise(target,0,99),target);
  assert.deepEqual(c.noise(target,.2,99),c.noise(target,.2,99));
  const derivative=h=>(model.edgeShift(model.profile(c.shift(a,h),e),.5)-model.edgeShift(model.profile(c.shift(a,-h),e),.5))/(2*h);
  close(derivative(.001),derivative(.0005),.001);
  assert.equal(c.components([1,1,0,1,0,0,0,1],4).count,2);
  assert.equal(r.window.rows.length,35);
  assert.deepEqual(Array.from(c.raster(c.bind(r.relief.layers,p.layer,1,p.dx))),r.output);
  const before=model.profile(a,e),after=model.profile(model.correct(a,e,1.3),e);
  assert.notDeepEqual(before,after);
  const op=s.run({...p,opc:p.dx});
  close(op.preError,r.error);
  assert.deepEqual(op.rows.map(v=>v.before),r.rows.map(v=>v.after));
  const point=JSON.parse(JSON.stringify(r.mark)),[x,y]=c.locate(p,point);
  close(x,r.edge.x);close(y,r.edge.y);
  assert.throws(()=>c.locate({...p,col:1},point));
  const loops=c.contours(nested);
  assert.deepEqual(c.raster(loops),nested);
  assert.equal(loops.filter(v=>signed(v)<0).length,1);
  assert.equal(loops.filter(v=>signed(v)>0).length,2);
 }
 console.log(s.name,'10 patterns passed');
}

// Independent 1-D Fourier sum for a vertical grating on the 2-D periodic cell.
{
 const p={lambda:193,na:1.2,dx:16,mode:'1',sigma:0,focus:64,leak:0};
 const grating=c.array((x,y)=>+(x%16<7)),out=c.image(grating,p);
 const stop=Math.floor(64*p.na*p.dx/p.lambda);
 for(let x=0;x<64;x++){
  let a=0,b=0;
  for(let m=-stop;m<=stop;m++)for(let u=0;u<64;u++){
   if(u%16>=7)continue;
   const phase=2*Math.PI*m*(x-u)/64-Math.PI*p.focus*p.lambda*(m/(p.dx*64))**2;
   a+=Math.cos(phase)/64;b+=Math.sin(phase)/64;
  }
  for(const y of [0,31,63])close(out[y*64+x],a*a+b*b,1e-10);
 }
}
{
 const s=sheets[0],p=Object.fromEntries(s.fields.map(([k,,v])=>[k,Array.isArray(v)?v[0][0]:v]));
 const source=s.run({...p,mode:'1',dxShift:4,blur:10});
 const adjusted=s.run({...p,mode:'1',dxShift:4,blur:10,opc:4});
 assert(Math.abs(adjusted.epe)<Math.abs(source.epe));
 const inverse=s.run({...p,mode:'1',polarity:'dark'});
 assert.equal(inverse.target[32*64+32],0);
 assert.equal(inverse.target[0],1);
 const replay=s.run({...p,mark:JSON.stringify(source.marks[0]||source.mark)});
 assert(replay.point.every(Number.isFinite));
}
console.log('Independent optical sum and local correction passed');
