'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const body=['physics','mosSelfHeat'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
const [parse,solve]=Function('strings','$','labCheck',body+'\nreturn [readMosSelfHeat,solveMosSelfHeat]')({},()=>({}),assert);
const fixture=fs.readFileSync('examples/devices/mos-self-heat.json','utf8');
const spec=parse(fixture),run=p=>solve(JSON.stringify(p));
assert.throws(()=>run({...spec,mobilityExponent:undefined}),{message:'mobilityExponent'});
assert.throws(()=>run({...spec,foster:undefined}),{message:'foster'});
assert.throws(()=>run({...spec,foster:[null]}),{message:'foster.0.resistanceKW'});
const r=solve(fixture),cold=run({...spec,heatingEnabled:false});
assert.equal(cold.activeResistanceKW,0);
assert(cold.grid.flat().every(p=>p.hotA===p.coldA&&p.temperatureK===300&&p.balanceK===0));
assert.equal(cold.summary.coldA,12);
assert.equal(r.packageResistanceKW,2);
assert.equal(r.summary.status,'limit');
assert.equal(r.summary.temperatureK,null);
assert(r.grid.flat().some(p=>p.status==='off'));
const p=r.rows[r.drains.indexOf(3)];
assert(p.hotA<p.coldA&&p.temperatureK>300&&p.temperatureK<375);
assert(Math.abs(p.temperatureK-300-2*p.powerW)<1e-10);
assert(r.grid.flat().filter(p=>p.status==='ok').every(p=>Math.abs(p.balanceK)<1e-10));
assert(r.impedance.every((p,i)=>!i||p.impedanceKW>r.impedance[i-1].impedanceKW));

// For mobility proportional to 1/T the stationary heat balance is quadratic.
const reference=run({...spec,mobilityExponent:1,maxTemperatureK:500}),pt=reference.summary;
const exact=(300+Math.sqrt(300**2+4*300*2*5*12))/2;
assert(Math.abs(pt.temperatureK-exact)<1e-10);
assert(Math.abs(pt.hotA-12*300/exact)<1e-12);
assert(Math.abs(reference.poles[0].capacitanceJK-.0007/.6)<1e-14);
console.log('MOS self-heating analytic equilibrium, isothermal limit and applicability map passed');

if(process.argv.includes('--spice')){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vlsi-mos-spice-'));
 const file=path.join(dir,'check.cir');
 try{
  function circuit(result,source,control){
   fs.writeFileSync(file,'VLSI MOS self-heating check\n'+result.spice+source+
    '\n.control\n'+control+'\nquit\n.endc\n.end\n');
   return execFileSync('ngspice',['-b',file],{encoding:'utf8',timeout:15000});
  }
  function read(out,label){
   const match=out.match(new RegExp(label+'\\s*=\\s*([-+.\\deE]+)'));
   assert(match,out);
   return Number(match[1]);
  }
  for(const result of [reference,cold]){
   const output=circuit(result,'VDS d 0 5\nVGS g 0 6\nXD d g 0 tj VLSI_MOS_HEAT','op\nprint v(tj) i(vds)');
   assert(Math.abs(read(output,'v\\(tj\\)')-result.summary.temperatureK)<.001,output);
   assert(Math.abs(read(output,'i\\(vds\\)')+result.summary.hotA)<1e-5,output);
  }
  const pulse=run({...spec,mobilityExponent:0,maxTemperatureK:500});
  const output=circuit(pulse,'VDS d 0 3\nVGS g 0 PULSE(0 6 0 1n 1n .4 1)\nXD d g 0 tj VLSI_MOS_HEAT',
   'tran 20u 30m uic\nmeas tran thermal_sample find v(tj) at=20m');
  const expected=300+3*11.25*spec.foster.reduce((s,p)=>s-p.resistanceKW*Math.expm1(-.02/p.timeS),0);
  assert(Math.abs(read(output,'thermal_sample')-expected)<.01,output);
  console.log('ngspice DC temperature and current, cold limit and Foster transient passed');
 }finally{
  fs.rmSync(file,{force:true});
  fs.rmdirSync(dir);
 }
}
