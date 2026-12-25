'use strict';

function readMosInterface(raw){
 if(typeof raw!=='string'||raw.length>48000)throw Error('size');
 const p=JSON.parse(raw);
 if(p?.format!=='VLSI.mos-interface/1')throw Error('format');
 function field(v,lo,hi,key,integer=false){
  if(!Number.isFinite(v)||v<lo||v>hi||(integer&&!Number.isInteger(v)))throw Error(key);
  return v;
 }
 const temperatureK=field(p.temperatureK,180,600,'temperatureK'),oxideNm=field(p.oxideNm,.2,500,'oxideNm');
 const dopingCm3=field(p.dopingCm3,-1e20,1e20,'dopingCm3');
 if(Math.abs(dopingCm3)<1e12)throw Error('dopingCm3');
 if(!['Al','n','p'].includes(p.gate))throw Error('gate');
 const fixedChargeCm2=field(p.fixedChargeCm2,-1e13,1e13,'fixedChargeCm2');
 const trapDensityCm2Ev=field(p.trapDensityCm2Ev,0,1e14,'trapDensityCm2Ev'),trapTimeS=field(p.trapTimeS,1e-12,1e4,'trapTimeS');
 if(!Array.isArray(p.frequenciesHz)||p.frequenciesHz.length<1||p.frequenciesHz.length>6)throw Error('frequenciesHz');
 const frequenciesHz=p.frequenciesHz.map((v,i)=>field(v,.1,1e10,'frequenciesHz.'+i));
 if(new Set(frequenciesHz).size!==frequenciesHz.length)throw Error('frequenciesHz');
 const minV=field(p.sweep?.minV,-20,20,'sweep.minV'),maxV=field(p.sweep?.maxV,-20,20,'sweep.maxV');
 if(maxV<=minV)throw Error('sweep.maxV');
 const points=field(p.sweep?.points,3,401,'sweep.points',true);
 const observed=p.observations===undefined?[]:p.observations;
 if(!Array.isArray(observed)||observed.length>200)throw Error('observations');
 const observations=observed.map((v,i)=>{
  const key='observations.'+i;
  if(!frequenciesHz.includes(v?.frequencyHz))throw Error(key+'.frequencyHz');
  return {frequencyHz:v.frequencyHz,voltageV:field(v.voltageV,minV,maxV,key+'.voltageV'),
   capacitanceFcm2:field(v.capacitanceFcm2,0,1,key+'.capacitanceFcm2')};
 });
 return {format:p.format,temperatureK,oxideNm,dopingCm3,gate:p.gate,fixedChargeCm2,trapDensityCm2Ev,trapTimeS,
  frequenciesHz,sweep:{minV,maxV,points},observations};
}

function solveMosInterface(raw){
 const conditions=readMosInterface(raw);
 const {temperatureK,oxideNm,dopingCm3,gate,fixedChargeCm2,trapDensityCm2Ev,trapTimeS,frequenciesHz,sweep,observations}=conditions;
 const input={T:temperatureK,N:dopingCm3,tox:oxideNm,gate,Nf:fixedChargeCm2};
 const base=gateCapModel({...input,Dit:0}),model=trapDensityCm2Ev?gateCapModel({...input,Dit:trapDensityCm2Ev}):base;
 const ox=model.Cox,Cit=phQ*trapDensityCm2Ev;
 function at(voltageV){
  const hf=model.solve(voltageV).HF,baselineFcm2=model===base?hf:base.solve(voltageV).HF;
  const Cs=ox*hf/(ox-hf);
  return frequencyHz=>{
   const omega=2*Math.PI*frequencyHz,w=omega*trapTimeS;
   const a=Cs+Cit/(1+w*w),b=Cit*w/(1+w*w),sum=ox+a,den=sum*sum+b*b;
   return {voltageV,frequencyHz,temperatureK,baselineFcm2,
    capacitanceFcm2:Cit?ox*(a*sum+b*b)/den:hf,conductanceScm2:omega*ox*ox*b/den};
  };
 }
 const rows=Array.from({length:sweep.points},(_,i)=>{
  const voltage=i===sweep.points-1?sweep.maxV:sweep.minV+(sweep.maxV-sweep.minV)*i/(sweep.points-1);
  return frequenciesHz.map(at(voltage));
 }).flat();
 const residuals=observations.map(({voltageV,frequencyHz,capacitanceFcm2})=>{
  const predictedFcm2=at(voltageV)(frequencyHz).capacitanceFcm2;
  return {voltageV,frequencyHz,measuredFcm2:capacitanceFcm2,predictedFcm2,residualFcm2:capacitanceFcm2-predictedFcm2};
 });
 return {format:'VLSI.mos-interface-result/1',conditions,
  units:{voltageV:'V',frequencyHz:'Hz',temperatureK:'K',capacitanceFcm2:'F/cm^2',conductanceScm2:'S/cm^2',residualFcm2:'F/cm^2'},
  oxideCapacitanceFcm2:ox,flatbandV:model.Vfb,rows,residuals};
}
