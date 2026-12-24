'use strict';

const mbeShutterFormat='VLSI.mbe-shutters/1';
const mbeShutterSpecies=['Si','Ge'];
const mbeShutterUnits={time:'s',flux:'ML/s',dose:'ML',geFraction:'1'};

function readMbeShutters(raw){
 if(typeof raw!=='string'||raw.length>48000)throw Error('size');
 const p=JSON.parse(raw);
 const need=(valid,key)=>{if(!valid)throw Error(key)};
 const range=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
 need(p?.format===mbeShutterFormat,'format');
 const sources=Object.fromEntries(mbeShutterSpecies.map(key=>{
  const c=p.sources?.[key],prefix='sources.'+key;
  need(range(c?.fluxMlS,0,100),prefix+'.fluxMlS');
  need(range(c.delayS,0,60),prefix+'.delayS');
  need(range(c.responseS,0,60),prefix+'.responseS');
  const {fluxMlS,delayS,responseS}=c;
  return [key,{fluxMlS,delayS,responseS}];
 }));
 need(Array.isArray(p.layers)&&range(p.layers.length,1,80),'layers');
 let start=0;
 const layers=p.layers.map((v,i)=>{
  const key='layers.'+i;
  need(typeof v?.name==='string'&&v.name.trim()&&v.name.length<=60,key+'.name');
  need(range(v.endS,start+.000001,3600),key+'.endS');
  need(Array.isArray(v.open)&&new Set(v.open).size===v.open.length&&
   v.open.every(s=>mbeShutterSpecies.includes(s)),key+'.open');
  start=v.endS;
  return {name:v.name,endS:v.endS,open:[...v.open]};
 });
 need(range(p.tailS,0,300),'tailS');
 need(Number.isInteger(p.samples)&&range(p.samples,20,800),'samples');
 return {format:mbeShutterFormat,sources,layers,tailS:p.tailS,samples:p.samples};
}

function mbeShutterStep(initial,command,dt,response){
 if(response===0)return {flux:command,dose:command*dt};
 const z=dt/response,decay=-Math.expm1(-z),rise=z<1e-4?z*(.5-z/6+z*z/24):1-decay/z;
 return {flux:initial*Math.exp(-z)+command*decay,dose:dt*(initial*(1-rise)+command*rise)};
}

function solveMbeShutters(raw){
 const conditions=readMbeShutters(raw),{sources,tailS,samples}=conditions;
 const layers=conditions.layers.map((v,i,a)=>({...v,startS:a[i-1]?.endS??0,nominalSi:0,nominalGe:0,actualSi:0,actualGe:0}));
 const stop=layers.at(-1).endS,end=stop+tailS;
 if(tailS)layers.push({name:'',open:[],startS:stop,endS:end,nominalSi:0,nominalGe:0,actualSi:0,actualGe:0});
 const edges=[0,end,...layers.map(l=>l.endS)];
 const events=Object.fromEntries(mbeShutterSpecies.map(species=>{
  const result=[];
  let open=false;
  for(const layer of layers){
   const next=layer.open.includes(species);
   if(next!==open)result.push({at:layer.startS+sources[species].delayS,open:next});
   open=next;
  }
  if(open)result.push({at:stop+sources[species].delayS,open:false});
  for(const event of result)if(event.at<end)edges.push(event.at);
  return [species,result];
 }));
 for(let i=1;i<samples;i++)edges.push(end*i/samples);
 const times=[...new Set(edges)].sort((a,b)=>a-b),flux=[0,0],cursor=[0,0],current=[0,0],history=[];
 const fraction=(si,ge)=>si+ge?ge/(si+ge):null;
 let layerIndex=0;
 for(let i=1;i<times.length;i++){
  const startS=times[i-1],endS=times[i],dt=endS-startS;
  while(startS>=layers[layerIndex].endS)layerIndex++;
  const layer=layers[layerIndex],nominal=[],actual=[];
  for(const [j,key] of mbeShutterSpecies.entries()){
   const src=sources[key],program=events[key];
   while(cursor[j]<program.length&&program[cursor[j]].at<=startS){
    current[j]=program[cursor[j]++].open?src.fluxMlS:0;
   }
   const step=mbeShutterStep(flux[j],current[j],dt,src.responseS);
   flux[j]=step.flux;
   const requested=layer.open.includes(key)?src.fluxMlS:0;
   layer['nominal'+key]+=requested*dt;
   layer['actual'+key]+=step.dose;
   nominal.push(requested);actual.push(step.dose);
  }
  history.push({layer:layerIndex+1,startS,endS,nominalSiMlS:nominal[0],nominalGeMlS:nominal[1],
   actualSiMlS:actual[0]/dt,actualGeMlS:actual[1]/dt,actualSiMl:actual[0],actualGeMl:actual[1],
   nominalGeFraction:fraction(...nominal),actualGeFraction:fraction(...actual)});
 }
 let thickness=0;
 const composition=layers.map(({name,startS,endS,nominalSi,nominalGe,actualSi,actualGe},i)=>{
  const fromMl=thickness;
  thickness+=actualSi+actualGe;
  return {layer:i+1,name,startS,endS,fromMl,toMl:thickness,nominalSi,nominalGe,actualSi,actualGe,
   nominalGeFraction:fraction(nominalSi,nominalGe),actualGeFraction:fraction(actualSi,actualGe)};
 });
 return {format:'VLSI.mbe-shutter-result/1',units:mbeShutterUnits,conditions,layers:composition,history};
}

if(typeof module!=='undefined')module.exports={readMbeShutters,solveMbeShutters};
