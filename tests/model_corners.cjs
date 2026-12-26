'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const body=['research','modelCorners'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
const [parse,solve,select]=Function('strings','$','labCheck',body+'\nreturn [readModelCorners,solveModelCorners,selectModelCorners]')({},()=>({}),assert);
const raw=fs.readFileSync('examples/devices/model-corners.json','utf8');
const spec=parse(raw),run=p=>solve(JSON.stringify(p));
assert.throws(()=>run({...spec,revision:undefined}),{message:'revision'});
assert.throws(()=>run({...spec,targets:undefined}),{message:'targets'});
assert.throws(()=>run({...spec,distributions:undefined}),{message:'distributions.thresholdV.type'});
assert.throws(()=>run({...spec,targets:[spec.targets[0],spec.targets[0]]}),{message:'targets'});
const r=solve(raw);
assert.deepEqual(r,solve(raw));
assert.equal(r.covered,6);
assert(r.rows.length<=spec.maxCorners&&r.rows[0].id==='TT');
for(const s of r.references){
 const ordered=r.ensemble.map(v=>v.outputs[s.metric]).sort((a,b)=>a-b);
 const p=s.tail==='low'?s.probability:1-s.probability;
 assert.equal(s.reference,ordered[Math.round(p*(ordered.length-1))]);
 assert(s.coveredBy.length);
 const expected=r.rows.filter(row=>Math.abs(row[s.metric]-s.reference)<=s.toleranceValue).map(row=>row.id);
 assert.deepEqual(s.coveredBy,expected);
}
const limited=run({...spec,maxCorners:1});
assert.equal(limited.rows.length,1);
assert(limited.covered<r.covered);
const exact=select([{mask:0b001111,cost:0},{mask:0b010011,cost:1},{mask:0b101100,cost:1}],0,2);
assert.equal(exact.mask,0b111111);
const fixed=run({...spec,distributions:Object.fromEntries(Object.entries(spec.distributions)
 .map(([k,v])=>[k,{type:'fixed',nominal:v.nominal}]))});
assert.equal(fixed.rows.length,1);
assert.equal(fixed.covered,6);
console.log('Model corners cover reproducible empirical tails, budget gaps and constant inputs',r.rows.length,r.covered);

if(process.argv.includes('--spice')){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vlsi-corners-'));
 const library=path.join(dir,'corners.lib'),deck=path.join(dir,'check.cir');
 try{
  fs.writeFileSync(library,r.spice);
  for(const row of r.rows){
   fs.writeFileSync(deck,'VLSI corners DC check\n.lib corners.lib '+spec.revision+'_'+row.id+
    '\nVd d 0 {VLSI_VDD}\nVg g 0 {VLSI_VDD}\nM1 d g 0 0 VLSI_CORNER W=1u L=1u\nC1 d 0 {VLSI_CLOAD}'+
    '\n.control\nop\nprint i(vd) v(d) @c1[capacitance]\nquit\n.endc\n.end\n');
   const out=execFileSync('ngspice',['-b',deck],{cwd:dir,encoding:'utf8',timeout:15000});
   const number=pattern=>{const m=out.match(pattern);assert(m,out);return Number(m[1])};
   assert(Math.abs(number(/i\(vd\)\s*=\s*([-+.\deE]+)/)/row.currentA+1)<1e-5,out);
   assert(Math.abs(number(/v\(d\)\s*=\s*([-+.\deE]+)/)-spec.supplyV)<1e-6,out);
   assert(Math.abs(number(/@c1\[capacitance\]\s*=\s*([-+.\deE]+)/)/(row.loadPf*1e-12)-1)<1e-5,out);
  }
  console.log('ngspice loads each revisioned corner and matches DC current, supply and capacitance');
 }finally{
  fs.rmSync(library,{force:true});
  fs.rmSync(deck,{force:true});
  fs.rmdirSync(dir);
 }
}
