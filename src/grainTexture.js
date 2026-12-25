'use strict';

const grainHeat=typeof module==='undefined'?{annealBudget,radialKB}:require('./radialAnneal');
const grainTextureFormat='VLSI.grain-texture/1';

function readGrainTexture(raw){
 if(typeof raw!=='string'||raw.length>48000)throw Error('size');
 const p=JSON.parse(raw);
 if(p?.format!==grainTextureFormat)throw Error('format');
 function field(v,lo,hi,key,integer=false){
  if(!Number.isFinite(v)||v<lo||v>hi||(integer&&!Number.isInteger(v)))throw Error(key);
  return v;
 }
 const referenceK=field(p.referenceK,250,1800,'referenceK'),activationEv=field(p.activationEv,0,6,'activationEv');
 const stepsPerInterval=field(p.stepsPerInterval,1,24,'stepsPerInterval',true),sizeBins=field(p.sizeBins,4,36,'sizeBins',true);
 if(!Array.isArray(p.orientations)||p.orientations.length<1||p.orientations.length>8)throw Error('orientations');
 const ids=new Set();
 const orientations=p.orientations.map((v,i)=>{
  const key='orientations.'+i;
  if(typeof v?.id!=='string'||!/^o[0-9]{1,6}$/.test(v.id)||ids.has(v.id))throw Error(key+'.id');
  ids.add(v.id);
  return {id:v.id,growthNm2S:field(v.growthNm2S,0,1e6,key+'.growthNm2S')};
 });
 if(!Array.isArray(p.cohorts)||p.cohorts.length<1||p.cohorts.length>80)throw Error('cohorts');
 const cohorts=p.cohorts.map((v,i)=>{
  const key='cohorts.'+i;
  if(!ids.has(v?.orientation))throw Error(key+'.orientation');
  return {orientation:v.orientation,diameterNm:field(v.diameterNm,.1,1e6,key+'.diameterNm'),
   countFraction:field(v.countFraction,0,1,key+'.countFraction')};
 });
 const total=cohorts.reduce((sum,c)=>sum+c.countFraction,0);
 if(Math.abs(total-1)>1e-8)throw Error('cohorts.countFraction');
 if(!Array.isArray(p.profile)||p.profile.length<2||p.profile.length>24)throw Error('profile');
 const profile=p.profile.map((v,i)=>{
  const key='profile.'+i,timeS=field(v?.timeS,0,86400,key+'.timeS');
  if(i?timeS<=p.profile[i-1].timeS:timeS!==0)throw Error(key+'.timeS');
  return {timeS,temperatureK:field(v.temperatureK,250,1800,key+'.temperatureK')};
 });
 return {format:grainTextureFormat,referenceK,activationEv,orientations,cohorts,profile,stepsPerInterval,sizeBins};
}

function solveGrainTexture(raw){
 const conditions=readGrainTexture(raw),{referenceK,activationEv,orientations,cohorts,profile,stepsPerInterval,sizeBins}=conditions;
 const {annealBudget,radialKB}=grainHeat;
 const rate=T=>Math.exp(activationEv/radialKB*(1/referenceK-1/T));
 const growth=Object.fromEntries(orientations.map(o=>[o.id,o.growthNm2S]));
 const sum=a=>a.reduce((s,v)=>s+v,0);
 const population=sum(cohorts.map(c=>c.countFraction));
 const initialVolume=sum(cohorts.map(c=>c.countFraction*c.diameterNm**3));
 const program=[{timeS:0,temperatureK:profile[0].temperatureK,equivalentS:0}];
 let equivalentS=0;
 for(let i=1;i<profile.length;i++){
  const a=profile[i-1],b=profile[i],dt=(b.timeS-a.timeS)/stepsPerInterval;
  let prior=a.temperatureK;
  for(let j=1;j<=stepsPerInterval;j++){
   const temperatureK=j===stepsPerInterval?b.temperatureK:a.temperatureK+(b.temperatureK-a.temperatureK)*j/stepsPerInterval;
   equivalentS+=annealBudget(prior,temperatureK,dt,rate,activationEv);
   program.push({timeS:j===stepsPerInterval?b.timeS:a.timeS+j*dt,temperatureK,equivalentS});
   prior=temperatureK;
  }
 }
 const diameter=(c,t)=>Math.sqrt(c.diameterNm**2+growth[c.orientation]*t);
 const binWidth=Math.max(...cohorts.map(c=>diameter(c,equivalentS)))/sizeBins;
 const rows=[],distribution=[];
 let textureBoundary={},finalCohorts=[];
 for(const point of program){
  const volumes=Object.fromEntries(orientations.map(o=>[o.id,0])),areas={...volumes},bins=Array(sizeBins).fill(0);
  let mean=0;
  finalCohorts=cohorts.map(c=>{
   const diameterNm=diameter(c,point.equivalentS),n=c.countFraction;
   volumes[c.orientation]+=n*diameterNm**3;
   areas[c.orientation]+=n*diameterNm**2;
   mean+=n*diameterNm/population;
   bins[Math.min(sizeBins-1,Math.floor(diameterNm/binWidth))]+=n/population;
   return {orientation:c.orientation,diameterNm,countFraction:n/population};
  });
  const volume=sum(Object.values(volumes)),area=sum(Object.values(areas));
  const fractions=Object.fromEntries(orientations.map(o=>[o.id,volumes[o.id]/volume]));
  textureBoundary=Object.fromEntries(orientations.map(o=>[o.id,areas[o.id]/area]));
  rows.push({...point,meanDiameterNm:mean,relativeNumber:initialVolume/volume,boundaryDensityNmInv:3*area/volume,...fractions});
  distribution.push({timeS:point.timeS,countFractions:bins});
 }
 const pairs=orientations.flatMap((a,i)=>orientations.slice(i).map(b=>({
  left:a.id,right:b.id,areaFraction:textureBoundary[a.id]*textureBoundary[b.id]*(a.id===b.id?1:2)
 })));
 return {format:'VLSI.grain-texture-result/1',conditions,
  units:{timeS:'s',temperatureK:'K',equivalentS:'s',diameterNm:'nm',fractions:'1',boundaryDensityNmInv:'nm^-1'},
  rows,finalCohorts,distribution:{binEdgesNm:Array.from({length:sizeBins+1},(_,i)=>i*binWidth),frames:distribution},
  boundary:{assumption:'random-area-mixing',densityNmInv:rows.at(-1).boundaryDensityNmInv,pairs}};
}

if(typeof module!=='undefined')module.exports={readGrainTexture,solveGrainTexture};
