'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {solveCompetingRisks}=require('../src/competingRisks');
const demo=require('../examples/exchange/competing-risks.json');
const solve=input=>solveCompetingRisks(JSON.stringify(input));
const report=solve(demo);
const close=(actual,expected)=>assert(Math.abs(actual-expected)<1e-14,[actual,expected].toString());
close(report.horizonSurvival,7/18);
assert.deepEqual(report.counts,{observations:8,failed:4,censored:4,unknown:1});
assert.deepEqual(report.rows.map(r=>r.atRisk),[8,6,4,3,2]);
const [bond,oxide,unknown]=report.summary;
close(bond.cif,23/72);
close(oxide.cif,7/48);
close(unknown.cif,7/48);
close(bond.upper,67/144);
close(report.summary.reduce((sum,c)=>sum+c.share,0),1);
assert.deepEqual(solve({...demo,observations:[...demo.observations].reverse()}).rows,report.rows);
assert.deepEqual(solve(report),report);
const sample=(time,status,cause,i)=>({id:'U'+i,time,status,cause});
const single={...demo,horizon:3,observations:[
 sample(1,'failure','bond',1),sample(1,'censored',null,2),
 sample(3,'failure','bond',3),sample(4,'censored',null,4)
]};
const singleReport=solve(single);
close(singleReport.horizonSurvival,3/8);
close(singleReport.summary[0].cif,5/8);
assert.equal(singleReport.summary[0].share,1);
assert(singleReport.summary.slice(1).every(c=>c.cif===0&&c.share===0));
const allCensored=solve({...single,observations:single.observations.map(o=>({...o,status:'censored',cause:null}))});
assert.equal(allCensored.horizonSurvival,1);
assert(allCensored.summary.every(c=>c.cif===0&&c.share===null));
const tiedDeaths=solve({...demo,horizon:1,observations:[
 sample(1,'failure','bond',1),sample(1,'failure',null,2),sample(1,'failure','oxide',3)
]});
assert.equal(tiedDeaths.horizonSurvival,0);
tiedDeaths.summary.forEach(c=>close(c.cif,1/3));
const before=solve({...demo,horizon:1});
assert.equal(before.horizonSurvival,1);
assert(before.summary.every(c=>c.share===null));
for(const [field,mutate] of [
 ['source.revision',d=>delete d.source.revision],
 ['causes[1].id',d=>{d.causes[1].id='bond'}],
 ['causes[0].id',d=>{d.causes[0].id='unknown'}],
 ['observations[1].cause',d=>delete d.observations[1].cause],
 ['observations[1].cause',d=>{d.observations[1].cause='bond'}],
 ['observations[0].cause',d=>{d.observations[0].cause='absent'}],
 ['observations[0].cause',d=>{d.observations[0].cause='unknown'}],
 ['observations[1].status',d=>{d.observations[1].status='other'}],
 ['observations[1].id',d=>{d.observations[1].id=d.observations[0].id}],
 ['observations[0].time',d=>{d.timeUnit='cycles';d.observations[0].time=1.5}],
 ['horizon',d=>{d.horizon=11}]
]){
 const input=structuredClone(demo);
 mutate(input);
 assert.throws(()=>solve(input),{name:'RangeError',message:field});
}
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify([report,singleReport,allCensored,tiedDeaths,before]));
console.log('Competing risk input, ties, unknown cause and single-mechanism regression checks passed');
