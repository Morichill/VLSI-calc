'use strict';
// Recalculate measurement reports locally. Never certify provenance from a JSON document.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const ensure=(ok,message)=>{if(!ok)throw Error(message)};
const plans=JSON.parse(read('roadmap/next.json')).filter(a=>a.status==='proposed');
const scenarios='start project oxidation active cancel history wafer section profiles sims gds draft language csv mesh search report macro materials warm'.split(' ');
function solver(light){
 const files=light?['nano','barrierStack','filmLight','photoSpectrum']:['physics','pulseHeat'];
 const body=['labSheet','xrd','transport','observation',...files].map(n=>read('src/'+n+'.js')).join('\n');
 return Function('strings','$',light?'phTemp':'unused',body+'\nreturn ['+
  (light?'nanoSheets.photoSpectrumLab,psModes':'physicsSheets.pulseHeatLab,etDevices')+
  ',observationGrids,labNumericLines]')({},()=>({}));
}
const models=[solver(true),solver(false)];
function compare(a,b){
 if(typeof b==='number')return Number.isFinite(a)&&Math.abs(a-b)<=1e-10*Math.max(1,Math.abs(b));
 if(!b||typeof b!=='object')return a===b;
 return !!a&&typeof a==='object'&&Array.isArray(a)===Array.isArray(b)&&Object.keys(a).length===Object.keys(b).length&&
  Object.keys(b).every(k=>compare(a[k],b[k]));
}
function observation(doc){
 const light=doc.id<5310,[sheet,modes,grids,parse]=models[light?0:1],p=doc.input;
 ensure(doc.format==='VLSI-observation/1'&&doc.source==='user-supplied','format');
 ensure(doc.id===(light?5110:5310)+10*Number(p.mode)&&doc.title===modes[p.mode]?.name,'sample type');
 ensure(doc.units===(light?'λ (nm), EQE (0…1)':'t (µs), T (K)')&&doc.metric===(light?'RMSE (EQE)':'|Δτ| (µs)'),'units');
 ensure([doc.sample,doc.instrument].every(x=>typeof x==='string'&&x.trim())&&/^\d{4}-\d\d-\d\d$/.test(doc.date)&&
  new Date(doc.date).toISOString().slice(0,10)===doc.date,'metadata');
 ensure(Number.isFinite(doc.limit)&&doc.limit>=0,'tolerance');
 for(const [k,,v,lo,hi] of sheet.fields){
  if(['refine','exposure','band'].includes(k)&&p[k]===undefined)continue; // older records
  const x=p[k];
  ensure(Array.isArray(v)?v.some(([key])=>x===key):typeof v==='number'?Number.isFinite(x)&&x>=lo&&x<=hi:
   typeof x==='string'&&x.length<=48000,'input '+k);
 }
 const rows=parse(p.data,2);
 ensure(new Set(rows.map(a=>a[0])).size>=3,'coverage');
 const result=sheet.run(p);
 const score=light?result.rmse:result.delta==null?null:Math.abs(result.delta);
 ensure(Number.isFinite(score)&&compare(doc.score,score)&&compare(doc.comparison,result.comparison),'replay');
 if(light){
  const c=result.comparison;
  ensure(compare(doc.span_nm,[c[0].nm,c.at(-1).nm])&&compare(doc.bias,c.reduce((s,a)=>s+a.residual,0)/c.length),'spectrum');
 }else ensure(compare(doc.model_us,result.cameraTau)&&compare(doc.observed_us,result.observed)&&
  compare(doc.delta_us,result.delta)&&doc.ambient_K===p.T,'cooling');
 if(doc.meshStudy!==undefined)ensure(compare(doc.meshStudy,grids(p,light)),'mesh');
 ensure(doc.within===(score<=doc.limit),'decision');
 return [{id:doc.id,state:doc.within?'review':'outside-tolerance',score,limit:doc.limit}];
}
function benchmark(doc){
 ensure(['restricted-process','hardware-candidate'].includes(doc.kind)&&doc.profile==='compact'&&
  doc.cpuAffinityCount===2&&doc.capMiB===1024&&doc.runs.length===20,'benchmark protocol');
 const h=doc.host;
 const build=/^Windows-10-10\.0\.(\d+)/.exec(h.os);
 const target=h.physicalCores===2&&h.ramMiB>=3072&&h.ramMiB<=4096&&build&&Number(build[1])<22000;
 ensure(doc.kind!=='hardware-candidate'||target,'hardware');
 const digest=crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'ICECREM.html'))).digest('hex');
 ensure(doc.htmlSHA256===digest&&doc.version===JSON.parse(read('desktop/package.json')).version,'build');
 return doc.runs.map((r,j)=>{
  ensure(r.id===2309+10*j&&r.scenario===scenarios[j],'scenario');
  const bounded=(x,n)=>Number.isFinite(x)&&x>=0&&x<n;
  if(!r.failure){
   const series=r.readings;
   ensure(Array.isArray(series)&&series.length===5&&r.samples===series.length,'raw readings');
   const first=series[0],last=series.at(-1);
   for(const a of series){
    ensure(['lagMs','clickMs','heap','nodes','listeners','documents'].every(k=>bounded(a[k],Infinity))&&
     a.documents===r.documents,'reading values');
   }
   for(const [field,key] of [['maxLagMs','lagMs'],['maxClickMs','clickMs'],['maxCancelMs','cancelMs'],['maxInputMs','inputMs']]){
    ensure(r[field]===Math.max(...series.map(a=>a[key]??0)),'reading maximum '+field);
   }
   for(const key of ['heap','nodes','listeners'])ensure(r[key+'Delta']===last[key]-first[key],'reading delta '+key);
  }
  const passed=!r.failure&&r.samples===5&&r.processes>=3&&r.compact===true&&r.cache===0&&bounded(r.recentChars,900001)&&
   r.peakMiB>0&&r.peakMiB<850&&r.commitMiB>0&&r.commitMiB<=1024&&r.launchMs>0&&r.launchMs<15000&&
   [r.maxLagMs,r.maxClickMs,r.maxInputMs].every(x=>bounded(x,3000))&&bounded(r.maxCancelMs,1000)&&
   [r.heapDelta,r.nodesDelta,r.listenersDelta,r.documents,r.blankDocuments].every(Number.isFinite)&&
   r.heapDelta<3*2**20&&r.frameDocuments===1&&r.documents<=r.blankDocuments&&r.nodesDelta<500&&r.listenersDelta<100;
  ensure(r.passed===passed,'performance decision '+r.id);
  return {id:r.id,state:!passed?'failed':doc.kind==='hardware-candidate'?'review':'restricted-only'};
 });
}
function audit(docs){
 const seen=new Map();
 for(const doc of docs)for(const item of doc.format?observation(doc):benchmark(doc)){
  ensure(!seen.has(item.id),'duplicate '+item.id);
  seen.set(item.id,item);
 }
 return plans.map(({id,topic})=>({id,topic,...(seen.get(id)||{state:'missing'})}));
}
module.exports={audit,models};
if(require.main===module){
 const input=process.argv.slice(2);
 const docs=input.flatMap(f=>fs.statSync(f).isDirectory()?fs.readdirSync(f).filter(n=>n.endsWith('.json')).map(n=>path.join(f,n)):[f])
  .map(f=>{ensure(fs.statSync(f).size<8000000,'file size');return JSON.parse(fs.readFileSync(f,'utf8'))});
 const rows=audit(docs);
 console.log(JSON.stringify({automaticApproval:false,rows},null,2));
 if(rows.some(r=>['failed','outside-tolerance'].includes(r.state)))process.exitCode=1;
}
