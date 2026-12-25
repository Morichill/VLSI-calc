'use strict';

function readMosSelfHeat(raw){
 if(typeof raw!=='string'||raw.length>48000)throw Error('size');
 const p=JSON.parse(raw);
 if(p?.format!=='VLSI.mos-self-heat/1')throw Error('format');
 function field(value,min,max,key,integer=false){
  if(!Number.isFinite(value)||value<min||value>max||(integer&&!Number.isInteger(value)))throw Error(key);
  return value;
 }
 const ambientK=field(p.ambientK,150,700,'ambientK');
 const maxTemperatureK=field(p.maxTemperatureK,ambientK+.01,900,'maxTemperatureK');
 const thresholdV=field(p.thresholdV,.05,30,'thresholdV');
 const beta300AV2=field(p.beta300AV2,1e-9,1000,'beta300AV2');
 const mobilityExponent=field(p.mobilityExponent,0,5,'mobilityExponent');
 if(typeof p.heatingEnabled!=='boolean')throw Error('heatingEnabled');
 if(!Array.isArray(p.foster)||p.foster.length>12)throw Error('foster');
 const foster=p.foster.map((pole,i)=>({
  resistanceKW:field(pole?.resistanceKW,1e-6,1e5,'foster.'+i+'.resistanceKW'),
  timeS:field(pole?.timeS,1e-8,1e4,'foster.'+i+'.timeS')
 }));
 function range(key,max,maxPoints){
  const sweep=p[key],minV=field(sweep?.minV,0,max,key+'.minV');
  const maxV=field(sweep?.maxV,minV+1e-6,max,key+'.maxV');
  return {minV,maxV,points:field(sweep?.points,3,maxPoints,key+'.points',true)};
 }
 return {format:p.format,ambientK,maxTemperatureK,thresholdV,beta300AV2,mobilityExponent,
  heatingEnabled:p.heatingEnabled,foster,gate:range('gate',50,21),drain:range('drain',200,81)};
}

function mosSelfHeatSpice(conditions){
 const {ambientK,maxTemperatureK,thresholdV,beta300AV2,mobilityExponent,heatingEnabled,foster}=conditions;
 const poles=heatingEnabled?foster:[];
 const over='max(v(g,s)-'+thresholdV+',0)',drain='max(v(d,s),0)',v='min('+drain+','+over+')';
 const current=beta300AV2+'*exp('+mobilityExponent+'*ln(300/max(v(tj),'+ambientK+')))*'+v+'*('+over+'-0.5*'+v+')';
 const lines=['* VLSI Studio MOSFET thermal model',
  '* Forward strong inversion, fixed threshold; V(TJ) in K relative to ground.',
  '* Ambient '+ambientK+' K. Check Tj <= '+maxTemperatureK+' K at the intended bias.',
  '* Thermal analogue: 1 V/K, 1 A/W, ohm = K/W, farad = J/K.',
  '.subckt VLSI_MOS_HEAT D G S TJ','BID D S I={'+current+'}',
  'BTJ TJ 0 V={'+ambientK+poles.map((_,i)=>'+v(th'+(i+1)+')').join('')+'}'];
 for(const [i,pole] of poles.entries()){
  const j=i+1,node='th'+j;
  lines.push('BPOWER'+j+' 0 '+node+' I={'+drain+'*('+current+')}',
   'RTH'+j+' '+node+' 0 '+pole.resistanceKW,'CTH'+j+' '+node+' 0 '+pole.timeS/pole.resistanceKW);
 }
 return [...lines,'.ends VLSI_MOS_HEAT',''].join('\n');
}

function solveMosSelfHeat(raw){
 const conditions=readMosSelfHeat(raw);
 const {ambientK,maxTemperatureK,thresholdV,beta300AV2,mobilityExponent,heatingEnabled,foster,gate,drain}=conditions;
 const poles=foster.map(p=>({...p,capacitanceJK:p.timeS/p.resistanceKW}));
 const packageResistanceKW=poles.reduce((sum,p)=>sum+p.resistanceKW,0);
 const activeResistanceKW=heatingEnabled?packageResistanceKW:0;
 const axis=({points,minV,maxV})=>Array.from({length:points},(_,i)=>i===points-1?maxV:minV+(maxV-minV)*i/(points-1));
 const gates=axis(gate),drains=axis(drain);
 function at(gateV,drainV){
  const overdrive=Math.max(0,gateV-thresholdV),v=Math.min(drainV,overdrive);
  const channel=beta300AV2*v*(overdrive-v/2);
  const current=T=>channel*(300/T)**mobilityExponent;
  const coldA=current(ambientK);
  const balance=T=>T-ambientK-activeResistanceKW*drainV*current(T);
  if(balance(maxTemperatureK)<0)return {gateV,drainV,coldA,hotA:null,temperatureK:null,powerW:null,balanceK:null,status:'limit'};
  const temperatureK=activeResistanceKW&&coldA?phRoot(balance,ambientK,maxTemperatureK):ambientK;
  const hotA=current(temperatureK);
  return {gateV,drainV,coldA,hotA,temperatureK,powerW:drainV*hotA,balanceK:balance(temperatureK),
   status:overdrive?'ok':'off'};
 }
 const grid=gates.map(gateV=>drains.map(drainV=>at(gateV,drainV)));
 const rows=grid.at(-1),summary=rows.at(-1);
 const tMin=poles.length?Math.min(...poles.map(p=>p.timeS))*.01:1e-6;
 const tMax=poles.length?Math.max(...poles.map(p=>p.timeS))*10:1;
 const impedance=Array.from({length:81},(_,i)=>{
  const timeS=tMin*(tMax/tMin)**(i/80);
  return {timeS,impedanceKW:poles.reduce((sum,p)=>sum-p.resistanceKW*Math.expm1(-timeS/p.timeS),0)};
 });
 return {format:'VLSI.mos-self-heat-result/1',conditions,
  units:{gateV:'V',drainV:'V',hotA:'A',temperatureK:'K',powerW:'W',impedanceKW:'K/W',timeS:'s'},
  packageResistanceKW,activeResistanceKW,poles,gates,drains,grid,rows,summary,impedance,
  spice:mosSelfHeatSpice(conditions)};
}
