'use strict';
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {solveThermalCycling}=require('../src/thermalCycling');
const example=require('../examples/exchange/thermal-cycling.json');
function run(samples=example.samples,options={}){
 return solveThermalCycling(JSON.stringify({...example,samples,...options}));
}
const result=run();
assert.equal(result.counts.totalCycles,5);
assert.deepEqual(result.histogram.map(bin=>bin.count),[1,4,0,0]);
assert.deepEqual(result.histogram.map(bin=>bin.share),[.2,.8,0,0]);
assert.equal(result.dwells.length,3);
assert.equal(result.rows.find(c=>c.count===1).rangeK,20);
assert.deepEqual(solveThermalCycling(JSON.stringify(result)),result);
for(let n=1;n<14;n++){
 const points=Array.from({length:2*n+1},(_,i)=>[i,i%2?80:20]);
 const r=run(points);
 assert.equal(r.counts.totalCycles,n);
 assert(r.rows.every(c=>c.rangeK===60&&c.amplitudeK===30&&c.meanK===323.15));
}
assert.deepEqual(run([[0,40],[1,40],[2,40]]).rows,[]);
const split=run([[0,20],[1,20],[20,80],[21,80]]);
assert.equal(split.counts.gapSplits,1);
assert.deepEqual(split.rows,[]);
const absent=run([[0,20],[1,null],[2,80]]);
assert.equal(absent.counts.segments,2);
assert.deepEqual(absent.rows,[]);
const boundary=run([[0,20],[1,60],[2,20],[3,140],[4,20]]);
assert.deepEqual(boundary.histogram.map(b=>b.count),[0,1,0,1]);
assert.deepEqual(run(example.samples,{dwell:{...example.dwell,mode:'none'}}).rows,result.rows);
assert.equal(run([[0,20],[1,20.2],[2,20.6],[3,20.7]],
 {dwell:{mode:'plateau',toleranceK:.3,minSeconds:1}}).dwells.length,2);
const minutes=run([[0,300],[.1,360],[.2,300]],{units:{time:'min',temperature:'K'}});
assert.equal(minutes.rows[0].meanK,330);
assert.equal(minutes.rows.at(-1).secondS,12);
for(const [options,field] of [
 [{source:{id:'series'}},'source.revision'],[{units:{time:'s'}},'units.temperature'],
 [{dwell:{mode:'plateau',toleranceK:0}},'dwell.minSeconds'],[{maxGapSeconds:undefined},'maxGapSeconds'],
 [{amplitudeEdgesK:[0,20,20]},'amplitudeEdgesK[2]']
])assert.throws(()=>run(example.samples,options),{message:field});
for(const [samples,field] of [
 [[[0,20],[0,30]],'samples[1][0]'], [[[0,null],[1,30]],'samples.observed'],
 [[[0,20],[1]],'samples[1]'], [[[0,20],[1,-300]],'samples[1][1]']
])assert.throws(()=>run(samples),{message:field});
let seed=47519;
function next(n){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n}
const cases=[result,minutes];
for(let i=0;i<80;i++){
 let t=0;
 const samples=Array.from({length:20+i%15},(_,j)=>{
  t+=1+next(14);
  return [t,j<2||next(11)?next(12)*10:null];
 });
 cases.push(run(samples));
}
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(cases));
console.log('Rainflow, gaps, equivalent cycles, dwell detection and unit conversion passed');
