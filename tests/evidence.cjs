'use strict';
const assert=require('node:assert/strict');
const {audit,models}=require('../tools/evidence.cjs');
const docs=[];
for(const [j,[sheet,modes,grids]] of models.entries()){
 const defaults=Object.fromEntries(sheet.fields.map(([k,,v])=>[k,Array.isArray(v)?v[0][0]:v]));
 const light=j===0;
 for(const [i,m] of modes.entries()){
  const input={...defaults,...m,mode:String(i)};
  if(light)input.points=9;
  input.data=light?[input.lo,(input.hi+input.lo)/2,input.hi].map((nm,k)=>nm+','+(k+1)/10).join('\n'):'0,310\n1,305\n2,300';
  const r=sheet.run(input),meshStudy=grids(input,light);
  const score=light?r.rmse:Math.abs(r.delta);
  assert(meshStudy[2].change<meshStudy[1].change);
  const doc={format:'VLSI-observation/1',source:'user-supplied',id:5110+j*200+10*i,title:m.name,
   units:light?'λ (nm), EQE (0…1)':'t (µs), T (K)',metric:light?'RMSE (EQE)':'|Δτ| (µs)',
   sample:'synthetic test only',instrument:'fixture',date:'2026-01-02',input,comparison:r.comparison,
   score,limit:score,within:true,meshStudy,...(light?{bias:r.comparison.reduce((s,v)=>s+v.residual,0)/3,
    span_nm:[input.lo,input.hi]}:{ambient_K:input.T,delta_us:r.delta,model_us:r.tau,observed_us:r.observed})};
  docs.push(doc);
 }
}
assert.equal(audit([]).length,60);
assert.equal(audit(docs).filter(a=>a.state==='review').length,40);
const sample=docs[0];
// Archived 0.73 exports have no bandwidth or exposure fields.
for(const older of [structuredClone(sample),structuredClone(docs[20])]){
 delete older.input.band;delete older.input.exposure;
 assert.equal(audit([older]).find(a=>a.id===older.id).state,'review');
}
const shifted=structuredClone(docs[20]);
shifted.input.data='0,310\n'+shifted.input.off/3+',305\n'+shifted.input.off/2+',300';
shifted.input.exposure=shifted.input.off/20;
assert.throws(()=>audit([shifted]),/replay/);
assert.throws(()=>audit([sample,sample]),/duplicate/);
for(const patch of [{date:'2026-02-31'},{score:42},{limit:-1},{comparison:[]},{meshStudy:[]},
 {units:'nm'},{within:false},{id:5120},{input:{...sample.input,data:''}}]){
 assert.throws(()=>audit([{...sample,...patch}]));
}
assert.equal(audit([{...sample,limit:0,within:false}]).find(a=>a.id===5110).state,'outside-tolerance');
console.log('40 simulated protocol replays on three grids, tampering, duplicate and tolerance checks passed');
const bench=require('./restricted074.json');
if(require('../desktop/package.json').version===bench.version){
 const results=audit([bench]);
 assert.equal(results.filter(a=>a.state==='restricted-only').length,20);
 assert.equal(results.filter(a=>a.state==='missing').length,40);
 assert.throws(()=>audit([{...bench,kind:'hardware-candidate'}]),/hardware/);
 assert.throws(()=>audit([{...bench,htmlSHA256:'wrong'}]),/build/);
 const copy=structuredClone(bench);
 copy.runs[1].commitMiB=2048;
 assert.throws(()=>audit([copy]),/performance/);
 const readings=structuredClone(bench);
 readings.runs[1].readings[3].lagMs=5000;
 assert.throws(()=>audit([readings]),/maximum/);
 readings.runs[1].readings.pop();
 assert.throws(()=>audit([readings]),/raw readings/);
}
