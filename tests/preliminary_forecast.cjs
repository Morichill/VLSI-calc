'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const {readPreliminaryForecast:read,solvePreliminaryForecast:solve}=require('../src/preliminaryForecast');
const demo=require('../examples/training/preliminary-forecast.json');
const report=solve(JSON.stringify(demo));
assert.deepEqual(report.conditions,demo);
assert.deepEqual(report.comparison,{observedTrend:'peak',matches:false,changed:[]});
assert.deepEqual(report.model.units,{x:'µm',y:'%'});
assert.equal(report.rows.length,17);
assert.equal(report.rows[0].x,-1);
assert.deepEqual(report.rows[8],{x:0,y:90,xUnit:'µm',yUnit:'%'});
assert.equal(report.rows[16].y,report.rows[0].y);
assert.deepEqual(solve(JSON.stringify(report)),report);

const changed=structuredClone(report);
changed.conditions.experiment.start=0;
const half=solve(JSON.stringify(changed));
assert.equal(half.rows[0].x,0);
assert.deepEqual(half.comparison,{observedTrend:'decreasing',matches:true,changed:['start']});
assert.deepEqual(half.conditions.prediction,report.conditions.prediction);
const tampered=structuredClone(report);
tampered.comparison.observedTrend='flat';
tampered.rows[8].y=0;
assert.deepEqual(solve(JSON.stringify(tampered)),report);

const evaluate=experiment=>solve(JSON.stringify({...demo,experiment}));
assert.equal(evaluate({mode:3,start:-1,end:0,intervals:32}).comparison.observedTrend,'increasing');
assert.equal(evaluate({mode:17,start:0,end:20,intervals:32}).comparison.observedTrend,'flat');
assert.equal(evaluate({mode:0,start:0,end:120,intervals:128}).rows.length,129);
assert.throws(()=>evaluate({mode:3,start:0,end:1.02,intervals:16}),{message:'experiment.end'});
assert.throws(()=>evaluate({mode:3,start:1,end:0,intervals:16}),{message:'experiment.end'});
assert.throws(()=>evaluate({mode:3,start:-1,end:1,intervals:8.5}),{message:'experiment.intervals'});

const starter={...demo,prediction:null};
assert.deepEqual(read(JSON.stringify(starter)),starter);
assert.throws(()=>solve(JSON.stringify(starter)),{message:'prediction'});
for(const key of ['hypothesis','trend','experiment']){
 const broken=structuredClone(demo);
 delete broken.prediction[key];
 const field='prediction.'+key+(key==='experiment'?'.mode':'');
 assert.throws(()=>solve(JSON.stringify(broken)),{message:field});
}
assert.throws(()=>solve(JSON.stringify({...demo,question:'  '})),{message:'question'});
assert.throws(()=>solve(JSON.stringify({...demo,prediction:{...demo.prediction,hypothesis:'x'.repeat(1501)}})),
 {message:'prediction.hypothesis'});

if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(report));
console.log('Sampling, trend detection, stored prediction and report replay passed');
