'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const body=['labSheet','transport','xrd','research','spaceLab'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
const [sheet,fields,example,prepare,slice,table,diff,nearest]=Function('strings','$',body+'\nreturn [researchSheets.spaceLab,spFields,spExample,spPrepare,spSlice,spNodeTable,spDiff,spNearest]')({},()=>({}));
const defaults=Object.fromEntries(sheet.fields.map(([k,,v])=>[k,Array.isArray(v)?v[0][0]:v]));
assert.equal(fields.length,20);
assert.equal(diff(179,1,true),2);
assert.equal(diff(1,179,true),-2);
assert.equal(nearest([0,2,9],1),0);
assert.equal(nearest([0,2,9],4),1);
assert.equal(nearest([0,2,9],10),-1);
for(const [mode,field] of fields.entries()){
 const data=JSON.stringify(example(field));
 const g=prepare({...defaults,mode,data,nx:1,ny:-2,nz:3});
 assert.equal(g.unit,field[2]);
 const dot=v=>v[0]-2*v[1]+3*v[2];
 assert(Math.abs(dot(g.U))+Math.abs(dot(g.V))<1e-12);
 const s=slice(g,1.3),nodes=table(g,s);
 assert.equal(nodes.length,15*15*9+13*13*9);
 for(const {s:distance,xyz} of g.line){
  const v=s.probe(xyz);
  assert(distance>=0);
  if(v.i>=0)assert.equal(v.A,nodes[v.i].value);
  if(v.j>=0)assert.equal(v.B,nodes[s.av.length+v.j].value);
 }
 assert.equal(s.probe([0,1,1]).diff,null);
 assert.equal(s.probe([.57,1.43,1]).A,null);
 assert.equal(s.probe([1,1,1]).i,7+15*(7+15*4));
 const [a,b]=g.A.frames;
 assert.equal(slice(g,a.t).av,a.values);
 const mid=slice(g,.3).av;
 assert(Math.abs(mid[0]-(a.values[0]+b.values[0])/2)<Math.abs(g.hi)*1e-12);
 assert(s.profile.some(v=>v.diff!==null));
 assert(Math.abs(s.profile.at(-1).s-Math.hypot(.85,.4)-Math.hypot(.8,.2))<1e-12);
}
const data=example(fields[0]);
for(const bad of [{nz:0},{data:'null'},{data:JSON.stringify({...data,unit:'V'})},{path:'0 0\n0 0'},{cx:99},{data:JSON.stringify({...data,A:{...data.A,x:[0,0]}})}])
 assert.throws(()=>prepare({...defaults,...bad}),RangeError);
console.log('20 fields, arbitrary planes, physical time, gaps, cursor, table and angular wrap passed');
