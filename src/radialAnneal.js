'use strict';

const radialAnnealFormat='VLSI.radial-anneal/1';
const radialAnnealUnits={radiusMm:'mm',timeS:'s',temperatureK:'K',referenceK:'K',activationEv:'eV',equivalentS:'s'};
const radialKB=8.617333262e-5;

function readRadialAnneal(raw){
 if(typeof raw!=='string'||raw.length>48000)throw Error('size');
 const p=JSON.parse(raw);
 const need=(valid,key)=>{if(!valid)throw Error(key)};
 const range=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
 need(p?.format===radialAnnealFormat,'format');
 need(range(p.radiusMm,1,300),'radiusMm');
 need(range(p.activationEv,0,6),'activationEv');
 need(range(p.referenceK,250,1800),'referenceK');
 need(Number.isInteger(p.rings)&&range(p.rings,2,96),'rings');
 need(Array.isArray(p.profile)&&range(p.profile.length,2,64),'profile');
 const profile=p.profile.map((row,i)=>{
  const key='profile.'+i;
  need(range(row?.timeS,0,100000)&&(i?row.timeS>p.profile[i-1].timeS:row.timeS===0),key+'.timeS');
  need(range(row.centerK,250,1800),key+'.centerK');
  need(range(row.edgeK,250,1800),key+'.edgeK');
  return {timeS:row.timeS,centerK:row.centerK,edgeK:row.edgeK};
 });
 const {radiusMm,activationEv,referenceK,rings}=p;
 return {format:radialAnnealFormat,radiusMm,activationEv,referenceK,rings,profile};
}

// Integrate a linear temperature ramp with composite 4-point Gauss–Legendre.
function annealBudget(a,b,duration,rate,activationEv){
 if(a===b||activationEv===0)return duration*rate(a);
 // Resolve steep cold ramps by bounding the change of the Arrhenius exponent.
 const lo=Math.min(a,b),hi=Math.max(a,b);
 let sum=0;
 for(let left=lo;left<hi;){
  const right=Math.min(hi,left+Math.min(10,radialKB*left**2/activationEv));
  const h=right-left,m=left+.5*h;
  sum+=h*(.3478548451374539*(rate(m-.4305681557970263*h)+rate(m+.4305681557970263*h))+
   .6521451548625461*(rate(m-.1699905217924281*h)+rate(m+.1699905217924281*h)));
  left=right;
 }
 return duration*sum/(2*(hi-lo));
}

function solveRadialAnneal(raw){
 const conditions=readRadialAnneal(raw),{radiusMm,activationEv,referenceK,rings,profile}=conditions;
 const rate=T=>Math.exp(activationEv/radialKB*(1/referenceK-1/T));
 const radius=Array.from({length:rings+1},(_,i)=>radiusMm*i/rings);
 const maps=profile.map(({timeS,centerK,edgeK})=>({timeS,temperatureK:radius.map((_,i)=>{
  const w=(i/rings)**2;
  return centerK+(edgeK-centerK)*w;
 })}));
 const rows=radius.map((radiusMm,i)=>{
  let equivalentS=0;
  for(let j=1;j<maps.length;j++){
   const a=maps[j-1],b=maps[j];
   equivalentS+=annealBudget(a.temperatureK[i],b.temperatureK[i],b.timeS-a.timeS,rate,activationEv);
  }
  return {radiusMm,temperatureK:maps.at(-1).temperatureK[i],equivalentS};
 });
 return {format:'VLSI.radial-anneal-result/1',units:radialAnnealUnits,conditions,radiusMm:radius,temperatureMaps:maps,rows};
}

if(typeof module!=='undefined')module.exports={readRadialAnneal,solveRadialAnneal,annealBudget,radialKB};
