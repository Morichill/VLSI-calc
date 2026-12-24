'use strict';

const adaptiveAdvance=typeof module==='undefined'?trAdvance:require('./transport').trAdvance;
const adaptiveFormat='VLSI.adaptive-diffusion/1';
const adaptiveUnits={depth:'um',concentration:'cm^-3',diffusivity:'cm^2/s',time:'s',dose:'cm^-2',density:'um^-1'};

function readAdaptiveDiffusion(raw){
 if(typeof raw!=='string'||raw.length>48000)throw Error('size');
 const data=JSON.parse(raw);
 const need=(valid,key)=>{if(!valid)throw Error(key)};
 const range=(v,lo,hi)=>Number.isFinite(v)&&v>=lo&&v<=hi;
 need(data?.format===adaptiveFormat,'format');
 need(typeof data.species==='string'&&/^[A-Z][a-z]?$/.test(data.species),'species');
 need(range(data.tolerance,.0001,.25),'tolerance');
 need(range(data.seconds,0,10000),'seconds');
 need(Number.isInteger(data.steps)&&range(data.steps,1,256),'steps');
 need(Number.isInteger(data.maxCells)&&range(data.maxCells,2,4096),'maxCells');
 need(Array.isArray(data.layers)&&data.layers.length>0&&data.layers.length<=16,'layers');
 let start=0,segments=0;
 const layers=data.layers.map((layer,i)=>{
  const key='layers.'+i;
  need(typeof layer?.material==='string'&&/^[a-zA-Z0-9_-]{1,24}$/.test(layer.material),key+'.material');
  need(range(layer.endUm,start+1e-8,1000),key+'.endUm');
  need(range(layer.dCm2S,0,1e-5),key+'.dCm2S');
  const points=layer.points;
  need(Array.isArray(points)&&points.length>=2&&points[0]?.[0]===start&&points.at(-1)?.[0]===layer.endUm,key+'.points');
  for(const [j,p] of points.entries()){
   need(Array.isArray(p)&&p.length===2&&range(p[0],start,layer.endUm)&&range(p[1],0,1e25)&&
    (!j||p[0]-points[j-1][0]>=1e-8),key+'.points.'+j);
  }
  segments+=points.length-1;start=layer.endUm;
  return {material:layer.material,endUm:layer.endUm,dCm2S:layer.dCm2S,points:points.map(p=>p.slice())};
 });
 need(segments>=2&&segments<=data.maxCells,'maxCells');
 const {species,tolerance,seconds,steps,maxCells}=data;
 return {format:adaptiveFormat,species,tolerance,seconds,steps,maxCells,layers};
}

function adaptiveMesh(spec,adapt){
 const peak=Math.max(0,...spec.layers.flatMap(layer=>layer.points.map(p=>p[1])));
 const cells=[];
 for(const [layer,part] of spec.layers.entries()){
  for(let i=1;i<part.points.length;i++){
   const [a,c]=part.points[i-1],[b,d]=part.points[i],gradient=d-c;
   const count=adapt&&peak?Math.max(1,Math.ceil(Math.abs(gradient)/(4*peak*spec.tolerance))):1;
   if(cells.length+count>spec.maxCells)throw Error('maxCells');
   let left=a;
   for(let j=0;j<count;j++){
    const right=j+1===count?b:a+(b-a)*(j+1)/count;
    const width=right-left;
    const initial=c*(1-(j+.5)/count)+d*(j+.5)/count;
    const error=Math.abs(gradient)/(4*count);
    cells.push({layer,material:part.material,leftUm:left,rightUm:right,initialCm3:initial,
     errorCm3:error,relativeError:peak?error/peak:0,cellsPerUm:1/width});
    left=right;
   }
  }
 }
 return cells;
}

function adaptiveEvolution(cells,spec){
 const widths=cells.map(c=>c.rightUm-c.leftUm);
 const d=cells.map(c=>spec.layers[c.layer].dCm2S*1e8);
 const face=widths.slice(1).map((w,i)=>d[i]&&d[i+1]?2/(widths[i]/d[i]+w/d[i+1]):0);
 const dose=c=>c.reduce((sum,v,i)=>sum+v*widths[i],0)*1e-4;
 let c=cells.map(row=>row.initialCm3);
 const initialDose=dose(c);
 if(spec.seconds){
  const dt=spec.seconds/spec.steps;
  for(let i=0;i<spec.steps;i++)c=adaptiveAdvance(c,widths,dt,face);
 }
 const finalDose=dose(c);
 if(!c.every(v=>Number.isFinite(v)&&v>=0)||Math.abs(finalDose-initialDose)>initialDose*1e-7){
  throw Error('numerical.dose');
 }
 return {initialDose,finalDose,cells:cells.map((row,i)=>({...row,finalCm3:c[i]}))};
}

function solveAdaptiveDiffusion(raw){
 const conditions=readAdaptiveDiffusion(raw);
 const before=adaptiveEvolution(adaptiveMesh(conditions,false),conditions);
 const after=adaptiveEvolution(adaptiveMesh(conditions,true),conditions);
 return {format:'VLSI.adaptive-diffusion-result/1',units:adaptiveUnits,conditions,before,after};
}

if(typeof module!=='undefined')module.exports={readAdaptiveDiffusion,solveAdaptiveDiffusion};
