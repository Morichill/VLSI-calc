'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const src=['furnace','photodiodeAC'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
const [parse,solve]=Function('transportLab',src+'\nreturn [readPhotodiodeAC,solvePhotodiodeAC]')(()=>{});
const raw=fs.readFileSync('examples/devices/photodiode-ac.json','utf8');
const spec=parse(raw),run=p=>solve(JSON.stringify(p));
assert.throws(()=>run({...spec,loadOhm:undefined}),{message:'loadOhm'});
assert.throws(()=>run({...spec,parasitics:undefined}),{message:'parasitics'});
assert.throws(()=>run({...spec,reverseBiasV:10}),{message:'reverseBiasV'});
assert.throws(()=>run({...spec,parasitics:[spec.parasitics[0],spec.parasitics[0]]}),{message:'parasitics.id'});
const r=solve(raw);
const near=(actual,expected,tol=1e-11)=>assert(Math.abs(actual-expected)<=Math.abs(expected)*tol,[actual,expected]);
near(r.junctionPf,1.7);
assert(r.contributions.length===3&&r.contributions.every(p=>p.lossDb>0&&p.bandwidthWithoutHz>r.bandwidthHz));
const one=run({...spec,seriesOhm:0,shuntOhm:null,parasitics:[]});
const tau=1500*1.7e-12;
near(one.bandwidthHz,1/(2*Math.PI*tau));
for(const row of one.rows){
 const w=2*Math.PI*row.frequencyHz;
 near(row.magnitudeOhm,1500/Math.hypot(1,w*tau));
 near(row.phaseDeg,-Math.atan(w*tau)*180/Math.PI);
}
const flat=run({...spec,parasitics:[],cv:spec.cv.map(v=>({...v,junctionPf:0}))});
assert.equal(flat.bandwidthHz,null);
assert(flat.rows.every(row=>row.magnitudeOhm===flat.dcOhm));

// Independently solve the two-node circuit using the output impedance for a 1 A source.
const add=([a,b],[c,d])=>[a+c,b+d];
const mul=([a,b],[c,d])=>[a*c-b*d,a*d+b*c];
const inv=([a,b])=>[a/(a*a+b*b),-b/(a*a+b*b)];
function nodal(f,omit){
 const w=2*Math.PI*f;
 const Cj=(1.7+(omit==='pad'?0:.4))*1e-12;
 const Co=((omit==='package'?0:1.2)+(omit==='input'?0:2.6))*1e-12;
 const Zout=inv([1/1500,w*Co]);
 const Zseries=add([42,0],Zout);
 const Vin=inv(add([1/20e6,w*Cj],inv(Zseries)));
 return mul(mul(Vin,inv(Zseries)),Zout);
}
for(const row of r.rows){
 const [real,imag]=nodal(row.frequencyHz);
 near(row.realOhm,real);
 near(row.imagOhm,imag);
 for(const {id} of spec.parasitics){
  const loss=20*Math.log10(Math.hypot(...nodal(row.frequencyHz,id))/Math.hypot(real,imag));
  assert(Math.abs(loss-row['lossDb_'+id])<1e-12);
 }
}
near(Math.hypot(...nodal(r.bandwidthHz)),r.dcOhm/Math.SQRT2);
console.log('Photodiode analytic RC pole, two-node spectrum and parasitic removal passed',r.bandwidthHz,r.point.phaseDeg);
