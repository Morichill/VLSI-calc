'use strict';

const cvdDepletionFormat='VLSI.cvd-depletion/1';
const cvdGasR=8.314462618,cvdDepletionKB=8.617333262e-5;

function readCvdDepletion(raw){
 if(typeof raw!=='string'||raw.length>48000)throw Error('size');
 const p=JSON.parse(raw);
 if(p?.format!==cvdDepletionFormat)throw Error('format');
 function fields(object,prefix,bounds){
  return Object.fromEntries(bounds.map(([key,lo,hi,integer])=>{
   const v=object?.[key];
   if(!Number.isFinite(v)||v<lo||v>hi||(integer&&!Number.isInteger(v)))throw Error(prefix+key);
   return [key,v];
  }));
 }
 const inlet=fields(p,'',[
  ['flowM3S',1e-10,10],['pressurePa',1,1e6],['inletMoleFraction',0,.05],['temperatureK',250,1800],
  ['durationS',0,1e6],['samples',2,1001,true]
 ]);
 const channel=fields(p.channel,'channel.',[
  ['lengthM',1e-4,10],['widthM',1e-4,5],['heightM',1e-5,1],['reactiveWalls',1,2,true]
 ]);
 const reaction=fields(p.reaction,'reaction.',[
  ['referenceK',250,1800],['surfaceRefMS',0,10],['activationEv',0,6],['transferMS',1e-10,100],
  ['filmYield',0,10],['filmMolarVolumeM3Mol',1e-8,1e-3]
 ]);
 return {format:cvdDepletionFormat,...inlet,channel,reaction};
}

function solveCvdDepletion(raw){
 const conditions=readCvdDepletion(raw);
 const {flowM3S,pressurePa,inletMoleFraction,temperatureK,durationS,samples,channel,reaction}=conditions;
 const {lengthM,widthM,heightM,reactiveWalls}=channel;
 const {referenceK,surfaceRefMS,activationEv,transferMS,filmYield,filmMolarVolumeM3Mol}=reaction;
 const surfaceMS=surfaceRefMS*Math.exp(activationEv/cvdDepletionKB*(1/referenceK-1/temperatureK));
 const effectiveMS=surfaceMS===0?0:1/(1/surfaceMS+1/transferMS);
 const area=widthM*heightM,perimeter=widthM*reactiveWalls,velocityMS=flowM3S/area;
 const C0=inletMoleFraction*pressurePa/(cvdGasR*temperatureK);
 const slope=perimeter*effectiveMS/flowM3S,exponent=slope*lengthM,inletMolS=C0*flowM3S;
 const outletMolS=inletMolS*Math.exp(-exponent),reactedMolS=-inletMolS*Math.expm1(-exponent);
 const rows=Array.from({length:samples},(_,i)=>{
  const xM=lengthM*i/(samples-1),fraction=Math.exp(-slope*xM);
  const bulkMolM3=C0*fraction,fluxMolM2S=effectiveMS*bulkMolM3;
  const rateNmS=fluxMolM2S*filmYield*filmMolarVolumeM3Mol*1e9;
  return {xM,moleFraction:inletMoleFraction*fraction,bulkMolM3,fluxMolM2S,rateNmS,thicknessNm:rateNmS*durationS};
 });
 return {format:'VLSI.cvd-depletion-result/1',conditions,
  units:{xM:'m',moleFraction:'1',bulkMolM3:'mol/m^3',fluxMolM2S:'mol/(m^2 s)',rateNmS:'nm/s',thicknessNm:'nm',balance:'mol/s'},
  transport:{velocityMS,residenceS:lengthM/velocityMS,surfaceMS,effectiveMS,exponent},
  balance:{inletMolS,outletMolS,reactedMolS,residualMolS:inletMolS-outletMolS-reactedMolS,filmMolS:reactedMolS*filmYield},rows};
}

if(typeof module!=='undefined')module.exports={readCvdDepletion,solveCvdDepletion};
