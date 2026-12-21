'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const names='top.gds top.oas top.cif top.dxf top.svg surface.stl surface.obj surface.vtu surface.xdmf surface.msh profile.h5 profile.nc profile.npy profile.csv profile.tsv route.vlsi passive.cir reflection.s1p resonance_rf.csv report.ipynb'.split(' ');
const fixtures=Object.fromEntries(names.map(n=>[n,fs.readFileSync('examples/exchange/'+n).toString('base64')]));
const src=fs.readFileSync('src/exchange.js','utf8').replace('/*EXCHANGE_FILES*/',JSON.stringify(fixtures));
const [read,write,sample]=Function('researchLab',src+'\nreturn [exRead,exWrite,exSample]')(()=>{});
for(const [i,name] of names.entries()){
 const b=sample(i);
 const v=read(i,b);
 assert.throws(()=>read(i,b.slice(0,2)));
 assert.throws(()=>read(i,new Uint8Array(524289)));
 assert.throws(()=>read(i,Uint8Array.from([...b,0])));
 const bytes=write(i,v);
 assert.deepEqual(read(i,bytes),v);
 if(process.argv[2])fs.writeFileSync(process.argv[2]+'/'+name,bytes);
 console.log(name,b.length,bytes.length);
}

for(let i=0;i<15;i++){
 const v=read(i,sample(i));
 if(i<5)v[0][2]=1880;
 else if(i<10)v.points.forEach(p=>p[0]+=.25);
 else v[0][1]=318.5;
 const base=i-i%5;
 for(let j=base;j<base+5;j++){
  const out=read(j,write(j,v));
  if(j===5)assert.deepEqual(out.points,v.faces.flatMap(f=>f.map(k=>v.points[k])));
  else assert.deepEqual(out,v);
 }
}
for(const i of [10,11,12]){
 const b=sample(i);b[0]=0;
 assert.throws(()=>read(i,b));
}
assert.throws(()=>write(15,{...read(15,sample(15)),extra:true}));
assert.throws(()=>write(16,[['V1',1,0,1]]));
assert.throws(()=>write(17,[[2,0,0],[1,0,0]]));
assert.throws(()=>write(18,[[1,-1]]));
const notebook=read(19,sample(19));notebook.cells[0].cell_type='code';
assert.throws(()=>write(19,notebook));
