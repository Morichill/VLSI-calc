'use strict';

function readSicContactFit(raw){
 if(typeof raw!=='string'||raw.length>48000)throw Error('size');
 const p=JSON.parse(raw);
 if(p?.format!=='VLSI.sic-contact-iv/1')throw Error('format');
 function field(value,min,max,key){
  if(!Number.isFinite(value)||value<min||value>max)throw Error(key);
  return value;
 }
 const areaCm2=field(p.areaCm2,1e-12,10,'areaCm2');
 const temperatureK=field(p.temperatureK,150,700,'temperatureK');
 const richardsonAcm2K2=field(p.richardsonAcm2K2,.001,1000,'richardsonAcm2K2');
 const ideality=field(p.ideality,1,5,'ideality');
 if(!Array.isArray(p.points)||p.points.length<5||p.points.length>500)throw Error('points');
 const points=p.points.map((point,i)=>({
  currentA:field(point?.currentA,1e-15,10,'points.'+i+'.currentA'),
  voltageV:field(point?.voltageV,0,100,'points.'+i+'.voltageV')
 }));
 const currents=new Set(points.map(point=>point.currentA));
 if(currents.size<5||Math.max(...currents)<2*Math.min(...currents))throw Error('current range');
 return {format:p.format,areaCm2,temperatureK,richardsonAcm2K2,ideality,points};
}

function fitSicContact(raw){
 const conditions=readSicContactFit(raw);
 const {areaCm2,temperatureK,richardsonAcm2K2,ideality,points}=conditions;
 const vt=trKB*temperatureK,nvt=ideality*vt;
 const currentScale=Math.max(...points.map(p=>p.currentA));
 const samples=points.map(({currentA,voltageV})=>({currentA,voltageV,x:currentA/currentScale}));
 const xx=samples.reduce((sum,p)=>sum+p.x*p.x,0);
 const saturation=phi=>sicThermionicSaturation(areaCm2,richardsonAcm2K2,temperatureK,phi,vt);
 // Profile out the nonnegative series voltage at the maximum observed current.
 function profile(phi){
  const is=saturation(phi);
  const difference=samples.map(p=>p.voltageV-nvt*Math.log1p(p.currentA/is));
  const drop=Math.max(0,samples.reduce((sum,p,i)=>sum+p.x*difference[i],0)/xx);
  return {phi,is,drop,sse:samples.reduce((sum,p,i)=>sum+(difference[i]-p.x*drop)**2,0)};
 }
 const low=.05,high=3,segments=96,step=(high-low)/segments;
 const grid=Array.from({length:segments+1},(_,i)=>profile(low+i*step));
 let optimum=grid[0];
 for(let i=1;i<grid.length;i++)if(grid[i].sse<optimum.sse)optimum=grid[i];
 const index=grid.indexOf(optimum);
 let a=grid[Math.max(0,index-1)].phi,b=grid[Math.min(segments,index+1)].phi;
 for(let i=0;i<60;i++){
  const left=profile(a+(b-a)/3),right=profile(b-(b-a)/3);
  if(left.sse<right.sse)b=right.phi;else a=left.phi;
 }
 const refined=profile((a+b)/2);
 if(refined.sse<optimum.sse)optimum=refined;
 const {phi,is,drop,sse}=optimum,resistanceOhm=drop/currentScale;
 const rows=samples.map(({currentA,voltageV})=>{
  const junctionV=nvt*Math.log1p(currentA/is),seriesV=currentA*resistanceOhm;
  const fitV=junctionV+seriesV,junctionOhm=nvt/(currentA+is);
  return {currentA,voltageV,fitV,residualV:voltageV-fitV,junctionV,seriesV,junctionOhm,
   dominant:resistanceOhm>junctionOhm?'series':'junction'};
 }).sort((a,b)=>a.currentA-b.currentA);

 // Voltage Jacobian at fixed current. Orthogonalize before computing covariance.
 const j=samples.map(p=>ideality*p.currentA/(p.currentA+is));
 const jj=j.reduce((sum,v)=>sum+v*v,0);
 const xj=samples.reduce((sum,p,i)=>sum+p.x*j[i],0);
 const orth=samples.reduce((sum,p,i)=>sum+(j[i]-p.x*xj/xx)**2,0);
 if(orth<=1e-12*jj)throw Error('unidentifiable');
 const correlation=Math.max(-1,Math.min(1,-xj/Math.sqrt(xx*jj)));
 const degreesOfFreedom=samples.length-2,variance=sse/degreesOfFreedom;
 // Two-sided 95% Student critical values, then an asymptotic expansion.
 const exact=[3.182446,2.776445,2.570582,2.446912,2.364624,2.306004,2.262157,2.228139];
 const d=degreesOfFreedom,z=1.959963985;
 const critical=exact[d-3]??(z+(z**3+z)/(4*d)+(5*z**5+16*z**3+3*z)/(96*d*d));
 const boundary=drop===0||phi-low<1e-8||high-phi<1e-8;
 const interval=(estimate,standardError)=>[estimate-critical*standardError,estimate+critical*standardError];
 const confidence95=boundary?null:{
  barrierEv:interval(phi,Math.sqrt(variance/orth)),
  resistanceOhm:interval(resistanceOhm,Math.sqrt(variance*jj/(xx*orth))/currentScale)
 };
 const crossover=resistanceOhm?nvt/resistanceOhm-is:Infinity;
 return {format:'VLSI.sic-contact-fit/1',conditions,
  units:{currentA:'A',voltageV:'V',barrierEv:'eV',resistanceOhm:'ohm',temperatureK:'K'},
  barrierEv:phi,resistanceOhm,saturationA:is,rmseV:Math.sqrt(sse/samples.length),correlation,
  confidence95,degreesOfFreedom,boundary,crossoverA:Number.isFinite(crossover)&&crossover>0?crossover:null,rows};
}
