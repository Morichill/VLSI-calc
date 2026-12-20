'use strict';
const assert=require('node:assert/strict');
const {winVector,winCommands,winCurve}=require('../src/vectorPrint');
const ref=require('./vector_gdi.json');
assert.deepEqual(winCommands(),ref.commands);
const moved=winCommands(null,true).slice(-24);
assert(moved.every(([,x,y])=>y>20&&y<22&&x<19));
assert.deepEqual(moved.filter(c=>c[0]==='T').map(c=>c[3]),ref.commands.slice(-24).filter(c=>c[0]==='T').map(c=>c[3]));
for(const {samples,left,right,segments} of ref.curves)
  assert.deepEqual(winCurve(samples.map((_,i)=>i),samples,left,right,18,4),segments);
const clipped=winCurve([0,1,2],[1e10,1e20,1e10],0,2,18,4);
assert(clipped.length===4 && clipped.every(([,x,y])=>x>=2.125&&x<=16.875&&y>=3.5&&y<=19.5));
for(const row of ref.captures){
  const cfg={size:'A4',margin:12,dir:row.landscape?'landscape':'portrait'};
  const job=winVector(winCommands(),cfg,row.dpi,'screen',1);
  assert.deepEqual(job.sheet,row.sheet);
  assert.deepEqual(job.viewport,row.viewport);
  assert.deepEqual(job.primitives.map(p=>p[0]==='TEXTOUT'?p.slice(0,5):p),row.primitives);
  const fit=winVector(winCommands(),cfg,row.dpi,'fit',0);
  assert.deepEqual(fit.sheet.slice(4),ref.zeroPens);
  assert.equal(fit.thickness,25.4/row.dpi);
  assert.equal(fit.sx,fit.sy);
  for(const {point:[x,y]} of fit.shapes)assert(x>=0&&y>=0&&x<=fit.w*fit.dot&&y<=fit.h*fit.dot);
}
console.log('Six viewport traces, seven pens and logarithmic labels passed');

const pair=require('../src/vectorPrint').winOverlaySample();
const overlay=winCommands(pair[0],true,pair[1]);
assert.deepEqual(ref.overlay.counters,[3,0]);
const pens=overlay.flatMap(([op],i)=>op==='P'?[i]:[]);
const strokes=ref.overlay.layers.flatMap((layer,i)=>{
  const lines=overlay.slice(pens[i]+1,pens[i+1]);
  assert.deepEqual(lines,layer);
  return lines;
});
const cfg={size:'A4',margin:12,dir:'portrait'};
for(const dpi of [96,300,600])assert.deepEqual(winVector(strokes,cfg,dpi,'fit',1).primitives,ref.overlay.primitives);

const {winDash}=require('../src/vectorPrint');
for(const [j,ops] of ref.dashes.entries()){
  const path=winDash([['M',0,1],['L',.37,1],['L',1.89,1]],j+1);
  const native=ops.filter(([,x],i)=>!i||Math.abs(ops[i-1][1]-x)>1e-6);
  assert.equal(path.length,native.length);
  path.forEach(([op,x,y],i)=>{
    assert.equal(op,native[i][0]);
    assert(Math.abs(x-native[i][1])<1e-5&&y===native[i][2]);
  });
}
console.log('Eight PENPATH styles and solid reset passed');

const {winPlotter}=require('../src/vectorPrint');
const xy=winPlotter(ref.hpgl.map(([x,y],j)=>[j%2?'L':'M',x,y]));
assert.deepEqual(xy.text.split('\r\n').slice(1,-2).map(s=>s.match(/-?\d+/g).map(Number)),ref.hpgl.map(row=>row.slice(2)));
assert(!winPlotter([['T',1,1,'A\x03SP0;',0]]).text.includes('A\x03SP0;'));
console.log('PMOVE and PDRAW integer coordinates passed');
