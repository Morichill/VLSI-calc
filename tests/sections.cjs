'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({strings:{},$(){return {}},Math});
for(const file of ['labSheet','transport','coatings','growth','filmStructure','sectionStats'])
 vm.runInContext(fs.readFileSync('src/'+file+'.js','utf8'),ctx,{filename:file+'.js'});
const [sheet,measure,reference,summary]=vm.runInContext("[growthModels.get('sectionStats'),sectionMeasure,sectionReference,sectionSummary]",ctx);
const defaults=Object.fromEntries(sheet.fields.map(([k,,v])=>[k,Array.isArray(v)?v[0][0]:v]));
const run=(changes={})=>sheet.run({...defaults,...changes});
const grid=fn=>Array.from({length:12},(_,y)=>Array.from({length:12},(_,x)=>fn(x,y)?255:0));
const bands=grid((x,y)=>(x>=2&&x<=3||x>=7&&x<=8)&&y>=2&&y<10);
const pores=grid((x,y)=>x===2||x===3||x===7&&y>=2&&y<10);
const wave=grid((x,y)=>y>=(x%2===0?4:8));
const angles=bands.map(row=>row.map((v,x)=>v&&x<5?20:v));
const expected={
 open:[pores,100/6],closed:[pores,100/18],throat:[pores,4],path:[pores,1],network:[pores,75],
 interface:[pores,42*1000/(144*2)],bridge:[pores,6],thread:[bands,2e14/576],spacing:[bands,10],
 segment:[bands,14],twin:[bands,32*100/144],fault:[bands,28*1000/576],grain:[bands,64],
 tilt:[bands,0],curve:[bands,0],angle:[angles,50],width:[bands,4],domain:[bands,16],
 corr:[wave,2*(1-1/Math.E)/(1+9/10)],peak:[wave,4]
};
const eq=(a,b)=>assert(a!=null&&Math.abs(a-b)<1e-9*Math.max(1,Math.abs(b)),a+' vs '+b);
assert.equal(sheet.fields[0][2].length,20);
const csv=g=>g.map(row=>row.join(',')).join('\n');
for(const [metric] of sheet.fields[0][2]){
 const [g,value]=expected[metric],data=csv(g);
 const r=run({metric,data:data+'\n\n'+data,count:2});
 eq(r.experiment.mean,value);
 eq(r.experiment.low,value);eq(r.experiment.high,value);
 eq(r.bias,r.model.mean-value);
 assert.equal(r.model.n,2,metric);
 assert.equal(r.rows.length,4);
 assert.equal(r.maps[2].length,12);
 const v=r.rows[2];
 eq(v.lowerCut,value);eq(v.upperCut,value);
 if(v.coarse!=null)eq(v.gridDelta,v.coarse-value);
 console.log(metric,r.unit,value);
}
assert.equal(measure(grid(x=>x===0),'grain',1,128,true).value,null);
eq(measure(grid(x=>x===0),'grain',1,128,false).value,12);
assert.equal(measure(bands,'path',1,128,true).value,null);
const curved=grid((x,y)=>y>=1&&y<11&&Math.abs(x-Math.round(2+.06*y*y))<=1);
assert(measure(curved,'curve',1,128,true).value>0);
assert(measure(curved,'tilt',1,128,true).value>0);
const test=run({metric:'grain',data:csv(bands).replaceAll('255','130')});
assert.equal(test.experiment.low,null);
assert.equal(test.rows.at(-1).upperCut,null);
assert.equal(test.rows.at(-1).lowerCut,64);
const stats=summary([{value:1},{value:2},{value:7}],51);
assert.deepEqual(stats,summary([{value:1},{value:2},{value:7}],51));
assert(stats.low<stats.mean&&stats.high>stats.mean);
for(const data of ['1,2','a',csv(bands).replace('255','256'),csv(bands).replace(',',';,'),csv(bands).split('\n').slice(1).join('\n')])
 assert.throws(()=>run({data}));
console.log('20 calibrated section masks, edge policy, resampling and intervals passed');
