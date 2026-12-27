'use strict';

function readSpectrumBackground(raw){
 if(typeof raw!=='string'||raw.length>48000)throw new RangeError('size');
 let p;
 try{p=JSON.parse(raw)}catch{throw new RangeError('JSON')}
 if(p?.format!=='VLSI.spectrum-background/1')throw new RangeError('format');
 const number=(v,min,max,key)=>{
  if(!Number.isFinite(v)||v<min||v>max)throw new RangeError(key);
  return v;
 };
 if(!['1','A/W'].includes(p.sensitivityUnit))throw new RangeError('sensitivityUnit');
 const referenceFloor=number(p.referenceFloor,1e-12,1e18,'referenceFloor');
 function read(key,reference=false){
  const series=p[key],exposureSeconds=number(series?.exposureSeconds,1e-6,1e6,key+'.exposureSeconds');
  if(!Array.isArray(series.samples)||series.samples.length<2||series.samples.length>512)throw new RangeError(key+'.samples');
  const samples=series.samples.map((row,i)=>{
   const path=key+'.samples.'+i;
   if(!Array.isArray(row)||row.length!==(reference?3:2))throw new RangeError(path);
   const nm=number(row[0],1,1e7,path+'.0');
   if(i&&nm<=series.samples[i-1][0])throw new RangeError(path+'.0');
   const counts=number(row[1],0,1e12,path+'.1');
   return reference?[nm,counts,number(row[2],0,1e6,path+'.2')]:[nm,counts];
  });
  return {exposureSeconds,samples};
 }
 return {format:p.format,sensitivityUnit:p.sensitivityUnit,referenceFloor,
  dark:read('dark'),reference:read('reference',true),working:read('working')};
}

function solveSpectrumBackground(raw){
 const conditions=readSpectrumBackground(raw),{dark,reference,working,referenceFloor,sensitivityUnit}=conditions;
 function sample(series,nm,column){
  const rows=series.samples;
  return nm<rows[0][0]||nm>rows.at(-1)[0]?null:trInterpolate(rows,nm,column);
 }
 const rows=working.samples.map(([nm,workingCounts])=>{
  const darkCounts=sample(dark,nm,1),referenceCounts=sample(reference,nm,1);
  const workingRate=workingCounts/working.exposureSeconds;
  const darkRate=darkCounts===null?null:darkCounts/dark.exposureSeconds;
  const referenceRate=referenceCounts===null?null:referenceCounts/reference.exposureSeconds;
  const netWorking=darkRate===null?null:workingRate-darkRate;
  const netReference=darkRate===null||referenceRate===null?null:referenceRate-darkRate;
  const referenceSensitivity=sample(reference,nm,2);
  const status=netReference===null?'outside-range':netReference<referenceFloor?'weak-reference':'valid';
  const relative=status==='valid'?netWorking/netReference:null;
  return {nm,workingCounts,darkCounts,referenceCounts,workingRate,darkRate,referenceRate,
   netWorking,netReference,referenceSensitivity,relative,sensitivity:relative===null?null:relative*referenceSensitivity,status};
 });
 return {format:'VLSI.spectrum-background-result/1',method:'exposure-dark-reference-linear/1',conditions,
  units:{nm:'nm',counts:'count',rate:'count/s',relative:'1',sensitivity:sensitivityUnit},
  valid:rows.filter(row=>row.status==='valid').length,rows};
}
