'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const [parse,solve]=Function(fs.readFileSync('src/piezoresistiveBridge.js','utf8')+
 '\nreturn [readPiezoresistiveBridge,solvePiezoresistiveBridge]')();
const raw=fs.readFileSync('examples/devices/piezoresistive-bridge.json','utf8');
const spec=parse(raw),run=p=>solve(JSON.stringify(p));
assert.throws(()=>run({...spec,crystalAngleDeg:undefined}),{message:'crystalAngleDeg'});
assert.throws(()=>run({...spec,response:undefined}),{message:'response'});
assert.throws(()=>run({...spec,field:undefined}),{message:'field.xUm'});
assert.throws(()=>run({...spec,arms:spec.arms.map(a=>({...a,lengthUm:500}))}),{message:'arms.0.trace'});
const r=solve(raw);
const close=(a,b)=>assert(Math.abs(a-b)<1e-12,[a,b]);
close(r.signalV,5*(997-1010)/2007);
assert.equal(r.baselineV,0);
assert.equal(r.frame.strainOrder[2],'engineering_xy');
assert.equal(r.orientation.length,91);
for(const row of r.rows){
 close(row.fractionalChange,row.angleDeg===0?.01:-.003);
 close(row.loadedOhm,1000*(1+row.fractionalChange));
}
const common=run({...spec,response:[[100,0,0],[100,0,0],[0,0,0]],
 arms:spec.arms.map((a,i)=>({...a,resistanceOhm:1000+100*i}))});
close(common.signalV,0);
assert.notEqual(common.baselineV,0);
close(common.outputV,common.baselineV);

// For exx = k*x*y the exact average on a straight diagonal includes E(t²)=1/3.
const diagonal=run({...spec,field:{
 xUm:[0,40,55,100],yUm:[0,100],
 strain:[0,100].map(y=>[0,40,55,100].map(x=>[1e-4*x*y/1e4,0,0]))
},crystalAngleDeg:45,response:[[100,0,0],[0,0,0],[0,0,50]],
 arms:spec.arms.map(a=>({...a,xUm:50,yUm:50,lengthUm:40,angleDeg:45}))});
const exact=1e-4*(.25+.02/3);
close(diagonal.rows[0].exx,exact);
close(diagonal.rows[0].fractionalChange,50*exact);
close(diagonal.orientation[0].fractionalChanges[0],75*exact);
console.log('Piezoresistive projection, diagonal field integration and bridge balance passed',r.signalV);
