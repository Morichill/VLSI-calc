'use strict';

function solveTemperatureIV(raw){
 if(typeof raw!=='string'||raw.length>48000)throw new RangeError('size');
 let p;
 try{p=JSON.parse(raw)}catch{throw new RangeError('JSON')}
 if(p?.format!=='VLSI.temperature-iv/1')throw new RangeError('format');
 const number=(v,min,max,key)=>{
  if(!Number.isFinite(v)||v<min||v>max)throw new RangeError(key);
  return v===0?0:v;
 };
 const warmupSeconds=number(p.warmupSeconds,0,1e6,'warmupSeconds');
 const absoluteErrorA=number(p.instrument?.absoluteErrorA,0,100,'instrument.absoluteErrorA');
 const relativeError=number(p.instrument?.relativeError,0,1,'instrument.relativeError');
 if(!Array.isArray(p.excludeVoltage)||p.excludeVoltage.length>16)throw new RangeError('excludeVoltage');
 const excludeVoltage=p.excludeVoltage.map((range,i)=>{
  const key='excludeVoltage.'+i;
  if(!Array.isArray(range)||range.length!==2)throw new RangeError(key);
  const min=number(range[0],-1e4,1e4,key+'.0');
  return [min,number(range[1],min,1e4,key+'.1')];
 });
 if(!Array.isArray(p.series)||!p.series.length||p.series.length>12)throw new RangeError('series');
 function readPass(pass,key){
  if(!Array.isArray(pass)||pass.length<2||pass.length>128)throw new RangeError(key);
  const rows=pass.map((point,i)=>{
   const path=key+'.'+i;
   if(!Array.isArray(point)||point.length!==3)throw new RangeError(path);
   return [number(point[0],-1e4,1e4,path+'.0'),number(point[1],-100,100,path+'.1'),
    number(point[2],0,1e6,path+'.2')];
  });
  const direction=Math.sign(rows[1][0]-rows[0][0]);
  for(let i=1;i<rows.length;i++){
   if(!direction||Math.sign(rows[i][0]-rows[i-1][0])!==direction)throw new RangeError(key+'.'+i+'.0');
  }
  return rows;
 }
 const series=p.series.map((s,i)=>{
  const key='series.'+i;
  if(typeof s?.id!=='string'||!/^[A-Za-z0-9_-]{1,32}$/.test(s.id))throw new RangeError(key+'.id');
  return {id:s.id,ambientK:number(s.ambientK,1,2000,key+'.ambientK'),
   forward:readPass(s.forward,key+'.forward'),reverse:readPass(s.reverse,key+'.reverse')};
 });
 if(new Set(series.map(s=>s.id)).size!==series.length)throw new RangeError('series.id');
 const conditions={format:p.format,warmupSeconds,instrument:{absoluteErrorA,relativeError},excludeVoltage,series};
 const ascending=pass=>pass[0][0]<pass[1][0]?pass:pass.slice().reverse();
 function sample(pass,voltage){
  const upper=pass.findIndex(point=>point[0]>=voltage);
  const b=pass[upper],a=b[0]===voltage?b:pass[upper-1];
  const f=a===b?0:(voltage-a[0])/(b[0]-a[0]);
  const mix=(x,y)=>(1-f)*x+f*y;
  return {current:mix(a[1],b[1]),error:absoluteErrorA+relativeError*mix(Math.abs(a[1]),Math.abs(b[1])),
   warm:a[2]>=warmupSeconds&&b[2]>=warmupSeconds};
 }
 const rows=[],summary=[];
 for(const {id,ambientK,forward,reverse} of series){
  const a=ascending(forward),b=ascending(reverse);
  const min=Math.max(a[0][0],b[0][0]),max=Math.min(a.at(-1)[0],b.at(-1)[0]);
  const grid=[...new Set([...a,...b,...excludeVoltage.flatMap(([lo,hi])=>[[lo],[hi]])].map(row=>row[0])
   .filter(v=>v>=min&&v<=max))].sort((x,y)=>x-y);
  const intervals=[];
  let eligible=0,peakHysteresisA=null;
  for(const voltageV of grid){
   const first=sample(a,voltageV),second=sample(b,voltageV);
   const hysteresisA=second.current-first.current,hysteresisErrorA=first.error+second.error;
   const reasons=[];
   if(!first.warm||!second.warm)reasons.push('warmup');
   if(excludeVoltage.some(([lo,hi])=>voltageV>=lo&&voltageV<=hi))reasons.push('voltage');
   const exclusion=reasons.join('+');
   if(!exclusion){
    eligible++;
    peakHysteresisA=Math.max(peakHysteresisA??0,Math.abs(hysteresisA));
   }
   const previous=rows.at(-1);
   if(exclusion){
    if(previous?.seriesId===id&&previous.exclusion===exclusion)intervals.at(-1).endV=voltageV;
    else intervals.push({startV:voltageV,endV:voltageV,reason:exclusion});
   }
   rows.push({seriesId:id,ambientK,voltageV,forwardA:first.current,reverseA:second.current,
    forwardErrorA:first.error,reverseErrorA:second.error,hysteresisA,hysteresisErrorA,
    eligible:!exclusion,exclusion});
  }
  summary.push({id,ambientK,overlap:grid.length?[min,max]:null,points:grid.length,eligible,peakHysteresisA,intervals});
 }
 return {format:'VLSI.temperature-iv-result/1',method:'common-voltage-piecewise-linear/1',conditions,
  units:{voltage:'V',current:'A',temperature:'K',elapsed:'s'},summary,rows};
}
