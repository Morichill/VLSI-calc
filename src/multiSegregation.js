'use strict';

const multiSegAdvance=typeof module==='undefined'?trAdvance:require('./transport').trAdvance;
const multiSegFormat='VLSI.multi-segregation/1';
const multiSegUnits={time:'s',position:'um',concentration:'cm^-3',dose:'cm^-2',flux:'cm^-2 s^-1',
 velocity:'um/s',diffusivity:'cm^2/s',ratio:'1'};

function readMultiSegregation(raw){
 if(typeof raw!=='string'||raw.length>48000)throw Error('size');
 const input=JSON.parse(raw);
 const need=(valid,key)=>{if(!valid)throw Error(key)};
 const range=(value,min,max)=>Number.isFinite(value)&&value>=min&&value<=max;
 need(input?.format===multiSegFormat,'format');
 need(range(input.seconds,.01,10000),'seconds');
 need(Number.isInteger(input.steps)&&range(input.steps,1,256),'steps');
 need(Array.isArray(input.layers)&&range(input.layers.length,2,8),'layers');
 const layers=input.layers.map((l,i)=>{
  const key='layers.'+i;
  need(typeof l?.material==='string'&&/^[a-zA-Z0-9_-]{1,24}$/.test(l.material),key+'.material');
  need(range(l.thicknessUm,.001,100),key+'.thicknessUm');
  need(range(l.dCm2S,1e-22,1e-5),key+'.dCm2S');
  need(range(l.initialCm3,0,1e25),key+'.initialCm3');
  need(Number.isInteger(l.cells)&&range(l.cells,2,80),key+'.cells');
  const {material,thicknessUm,dCm2S,initialCm3,cells}=l;
  return {material,thicknessUm,dCm2S,initialCm3,cells};
 });
 const depth=layers.reduce((sum,l)=>sum+l.thicknessUm,0);
 need(Array.isArray(input.interfaces)&&input.interfaces.length===layers.length-1,'interfaces');
 let start=0;
 const interfaces=input.interfaces.map((v,i)=>{
  const key='interfaces.'+i;
  need(range(v?.ratio,.01,100),key+'.ratio');
  need(range(v.finalUm,start+.001,depth-.001),key+'.finalUm');
  start=v.finalUm;
  return {ratio:v.ratio,finalUm:v.finalUm};
 });
 return {format:multiSegFormat,seconds:input.seconds,steps:input.steps,layers,interfaces};
}

function solveMultiSegregation(raw){
 const conditions=readMultiSegregation(raw),{layers,interfaces,steps,seconds}=conditions;
 const positions=[0],offsets=[0],material=[],delta=[];
 let c=[];
 for(const [i,l] of layers.entries()){
  positions.push(positions.at(-1)+l.thicknessUm);
  offsets.push(offsets.at(-1)+l.cells);
  for(let j=0;j<l.cells;j++){
   c.push(l.initialCm3);material.push(i);delta.push(l.dCm2S*1e8);
  }
 }
 const ends=[0,...interfaces.map(v=>v.finalUm),positions.at(-1)];
 const target=positions.map((start,i)=>ends[i]-start);
 function grid(fraction){
  const boundaries=positions.map((start,i)=>start+target[i]*fraction),faces=[0],widths=[];
  for(const [i,l] of layers.entries()){
   for(let j=1;j<=l.cells;j++){
    const end=j===l.cells?boundaries[i+1]:boundaries[i]+(boundaries[i+1]-boundaries[i])*j/l.cells;
    widths.push(end-faces.at(-1));faces.push(end);
   }
  }
  return {boundaries,faces,widths};
 }
 const dt=seconds/steps,n=c.length,history=[],transferred=Array(interfaces.length).fill(0);
 let old=grid(0);
 const dose=(values,widths)=>{
  const totals=layers.map(()=>0);
  for(let i=0;i<n;i++)totals[material[i]]+=values[i]*widths[i]*1e-4;
  return totals;
 };
 const initial=dose(c,old.widths);
 for(let k=1;k<=steps;k++){
  const next=grid(k/steps),{widths,faces,boundaries}=next,forward=[],backward=[],conductance=[],velocities=[];
  for(let i=0;i<n-1;i++){
   const layer=material[i],K=layer===material[i+1]?1:interfaces[layer].ratio;
   const velocity=(faces[i+1]-old.faces[i+1])/dt;
   const g=1/(widths[i]/(2*delta[i])+widths[i+1]/(2*delta[i+1]*K));
   forward.push(g+Math.max(0,-velocity));backward.push(g/K+Math.max(0,velocity));
   conductance.push(g);velocities.push(velocity);
  }
  // Solve the implicit balance on the new volumes with the old amounts as the source.
  c=multiSegAdvance(c.map((v,i)=>v*old.widths[i]/widths[i]),widths,dt,forward,backward);
  if(!c.every(v=>Number.isFinite(v)&&v>=0))throw Error('numerical.concentration');
  for(const [j,{ratio}] of interfaces.entries()){
   const i=offsets[j+1]-1,v=velocities[i];
   const J=conductance[i]*(c[i]-c[i+1]/ratio);
   const rL=widths[i]/(2*delta[i]),rR=widths[i+1]/(2*delta[i+1]*ratio);
   const left=(rR*c[i]+rL*c[i+1]/ratio)*conductance[i],right=ratio*left;
   const diffusionFlux=J*1e-4,motionFlux=-v*(v>=0?c[i+1]:c[i])*1e-4,flux=diffusionFlux+motionFlux;
   transferred[j]+=flux*dt;
   history.push({interface:j+1,timeS:k*dt,positionUm:boundaries[j+1],velocityUmS:v,
    leftCm3:left,rightCm3:right,jumpCm3:right-left,ratio,diffusionFlux,motionFlux,flux});
  }
  old=next;
 }
 const final=dose(c,old.widths),total=initial.reduce((a,b)=>a+b,0);
 const balance=layers.map(({material},i)=>{
  const transfer=(transferred[i-1]??0)-(transferred[i]??0);
  return {layer:i+1,material,initialDose:initial[i],finalDose:final[i],transfer,residual:final[i]-initial[i]-transfer};
 });
 if(balance.some(row=>!Number.isFinite(row.residual)||Math.abs(row.residual)>Math.max(total,1)*1e-7)){
  throw Error('numerical.dose');
 }
 const cells=c.map((concentrationCm3,i)=>({layer:material[i]+1,leftUm:old.faces[i],rightUm:old.faces[i+1],concentrationCm3}));
 return {format:'VLSI.multi-segregation-result/1',units:multiSegUnits,conditions,initialBoundariesUm:positions,
  finalBoundariesUm:old.boundaries,balance,history,cells,totalInitialDose:total,totalFinalDose:final.reduce((a,b)=>a+b,0)};
}

if(typeof module!=='undefined')module.exports={readMultiSegregation,solveMultiSegregation};
