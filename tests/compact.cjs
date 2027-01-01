'use strict';
// node --max-old-space-size=96 tests/compact.cjs
const assert=require('node:assert/strict');
const simulate=require('../src/engine'), make=require('../src/kernel');
const src='GRID DXSI=.01 XMAX=3\nSUBSTR ELEM=B CONC=1e15\nIMPLANT ELEM=P ENERGY=50 DOSE=1e13\nPLOT';
const oxide=src+'\nOXIDIZE MODE="Dry oxidation" TEMP=1050 TIME=10\nPLOT';
// Exercise both sides of the timeline limit without a very slow thermal process.
// Repeat identical time callbacks only, without changing the solver's state.
function dense(){
 const k=make();
 // Both renders include a Win386 clock label. Keep the two inputs identical.
 k.io.now=new Date(1998,0,21,9,46,59);
 return {...k,invoke(name,args){
  if(name==='OXIDI'){
   const emit=k.io.timeStep;
   k.io.timeStep=(...a)=>{for(let j=0;j<2050;j++)emit(...a)};
  }
  return k.invoke(name,args);
 }};
}
const run=compact=>simulate(oxide,{},undefined,dense,null,null,compact);
const full=run(false),small=run(true);
assert.equal(small.frames.filter(f=>f.kind==='OXID2').length,2048);
assert(small.truncated&&full.frames.length>small.frames.length);
assert.deepEqual(small.frames.at(-1),full.frames.at(-1));
const numeric=r=>r.plots.map(({frameCount,...plot})=>plot);
assert.deepEqual(numeric(full),numeric(small));
const slice=Int32Array.prototype.slice;
let bytes=0;
Int32Array.prototype.slice=function(...args){
 const v=slice.apply(this,args);bytes+=v.byteLength;return v;
};
try{
 for(let i=0;i<100;i++){
  const r=simulate(src,{},undefined,make,null,null,true);
  assert.equal(r.plots[0].electric.sheet[0],257.8597412109375);
 }
 const repeated=simulate(src+' PAPER=TRUE'+'\nPLOT PAPER=TRUE NEW=TRUE'.repeat(19),{},undefined,make,null,null,true);
 assert.equal(repeated.plots.length,20);
 for(const plot of repeated.plots)assert.deepEqual(plot.electric,full.plots[0].electric);
}finally{Int32Array.prototype.slice=slice}
assert(bytes<1024*1024);
console.log('100 runs, Int32Array.slice MiB',bytes/1048576,'max RSS KiB',process.resourceUsage().maxRSS);

const {solverInputs,packThermalFrames,restoreThermalFrames}=require('../src/solverWire');
const attachments={'route.mac':src,'unused.txt':'x'.repeat(4096)};
for(const name of ['DATA FILE=a','PARAMS REFFIL=b','MACRO FILE=route.mac','{{arg}}'])
  assert.equal(solverInputs(name,attachments),attachments);
assert.deepEqual(solverInputs(src,attachments),{});
const long=src+'\nOXIDIZE MODE="Dry oxidation" TEMP=1050 TIME=5'.repeat(110)+'\nPLOT';
for(const compact of [true,false]){
  const report=simulate(long,{},undefined,make,null,null,compact);
  const expected=structuredClone(report);
  const packed=packThermalFrames(report);
  assert(packed&&packed.byteLength<=1600000);
  const copy=structuredClone({report,packed},{transfer:[packed.buffer]});
  assert.equal(packed.byteLength,0);
  restoreThermalFrames(copy.report,copy.packed);
  assert.deepEqual(copy.report,expected);
}
console.log('Lossless thermal frame transfer and attachment selection passed');
