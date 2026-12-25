'use strict';

function readPhotodiodeAC(raw){
 if(typeof raw!=='string'||raw.length>48000)throw Error('size');
 const p=JSON.parse(raw);
 if(p?.format!=='VLSI.photodiode-ac/1')throw Error('format');
 function field(value,min,max,key,integer=false){
  if(!Number.isFinite(value)||value<min||value>max||(integer&&!Number.isInteger(value)))throw Error(key);
  return value;
 }
 if(!Array.isArray(p.cv)||p.cv.length<2||p.cv.length>100)throw Error('cv');
 const cv=p.cv.map((row,i)=>{
  const key='cv.'+i,reverseBiasV=field(row?.reverseBiasV,0,5000,key+'.reverseBiasV');
  if(i&&reverseBiasV<=p.cv[i-1].reverseBiasV)throw Error(key+'.reverseBiasV');
  return {reverseBiasV,junctionPf:field(row?.junctionPf,0,1e9,key+'.junctionPf')};
 });
 const reverseBiasV=field(p.reverseBiasV,cv[0].reverseBiasV,cv.at(-1).reverseBiasV,'reverseBiasV');
 const loadOhm=field(p.loadOhm,.001,1e10,'loadOhm'),seriesOhm=field(p.seriesOhm,0,1e10,'seriesOhm');
 const shuntOhm=p.shuntOhm===null?null:field(p.shuntOhm,.001,1e14,'shuntOhm');
 if(!Array.isArray(p.parasitics)||p.parasitics.length>5)throw Error('parasitics');
 const parasitics=p.parasitics.map((v,i)=>{
  const key='parasitics.'+i;
  if(typeof v?.id!=='string'||!/^[a-zA-Z][a-zA-Z0-9_-]{0,15}$/.test(v.id))throw Error(key+'.id');
  if(v.node!=='junction'&&v.node!=='output')throw Error(key+'.node');
  return {id:v.id,node:v.node,capacitancePf:field(v.capacitancePf,0,1e9,key+'.capacitancePf')};
 });
 if(new Set(parasitics.map(v=>v.id)).size!==parasitics.length)throw Error('parasitics.id');
 const sweep=p.sweep,minHz=field(sweep?.minHz,1e-3,1e13,'sweep.minHz');
 const maxHz=field(sweep?.maxHz,minHz,1e13,'sweep.maxHz');
 if(maxHz-minHz<=1e-10*maxHz)throw Error('sweep.maxHz');
 const probeHz=field(p.probeHz,minHz,maxHz,'probeHz');
 return {format:p.format,reverseBiasV,cv,seriesOhm,shuntOhm,loadOhm,parasitics,probeHz,
  sweep:{minHz,maxHz,points:field(sweep?.points,3,601,'sweep.points',true)}};
}

function solvePhotodiodeAC(raw){
 const conditions=readPhotodiodeAC(raw);
 const {reverseBiasV,cv,seriesOhm:Rs,shuntOhm,loadOhm,parasitics,probeHz,sweep}=conditions;
 const junctionPf=trInterpolate(cv.map(p=>[p.reverseBiasV,p.junctionPf]),reverseBiasV,1);
 const Gj=shuntOhm===null?0:1/shuntOhm,Go=1/loadOhm;
 const dcOhm=1/(Gj+Go+Rs*Gj*Go);
 function circuit(omit=-1){
  let Cj=junctionPf,Co=0;
  for(const [i,p] of parasitics.entries()){
   if(i===omit)continue;
   if(p.node==='junction')Cj+=p.capacitancePf;else Co+=p.capacitancePf;
  }
  Cj*=1e-12;Co*=1e-12;
  // Z = 1 / (Yj + Yo + Rs Yj Yo).
  const t1=dcOhm*(Cj*(1+Rs*Go)+Co*(1+Rs*Gj)),t2=dcOhm*Rs*Cj*Co;
  const d=t1*t1-2*t2;
  const bandwidthHz=t1?Math.sqrt(2/(d+Math.hypot(d,2*t2)))/(2*Math.PI):null;
  function at(frequencyHz){
   const w=2*Math.PI*frequencyHz,real=1-w*w*t2,imag=w*t1;
   const norm=Math.hypot(real,imag),magnitudeOhm=dcOhm/norm;
   return {frequencyHz,realOhm:magnitudeOhm*(real/norm),imagOhm:-magnitudeOhm*(imag/norm),
    magnitudeOhm,relativeDb:-20*Math.log10(norm),phaseDeg:-Math.atan2(imag,real)*180/Math.PI};
  }
  return {at,bandwidthHz,t1,t2};
 }
 const full=circuit(),alternatives=parasitics.map((_,i)=>circuit(i));
 const point=full.at(probeHz);
 const contributions=parasitics.map((p,i)=>{
  const alternative=alternatives[i];
  return {...p,lossDb:alternative.at(probeHz).relativeDb-point.relativeDb,
   bandwidthWithoutHz:alternative.bandwidthHz};
 });
 const rows=Array.from({length:sweep.points},(_,i)=>{
  const frequencyHz=i===sweep.points-1?sweep.maxHz:sweep.minHz*(sweep.maxHz/sweep.minHz)**(i/(sweep.points-1));
  const row=full.at(frequencyHz);
  for(const [j,p] of parasitics.entries())row['lossDb_'+p.id]=alternatives[j].at(frequencyHz).relativeDb-row.relativeDb;
  return row;
 });
 return {format:'VLSI.photodiode-ac-result/1',conditions,
  units:{frequencyHz:'Hz',realOhm:'ohm',imagOhm:'ohm',magnitudeOhm:'ohm',phaseDeg:'deg',relativeDb:'dB',lossDb:'dB',junctionPf:'pF'},
  junctionPf,dcOhm,bandwidthHz:full.bandwidthHz,denominator:{linearS:full.t1,quadraticS2:full.t2},
  point,contributions,rows};
}
