'use strict';

const modelCornerParameters=['thresholdV','betaAV2','loadPf'];
const modelCornerOutputs=['currentA','delayS','energyJ'];

function readModelCorners(raw){
 if(typeof raw!=='string'||raw.length>48000)throw Error('size');
 const p=JSON.parse(raw);
 if(p?.format!=='VLSI.model-corners/1')throw Error('format');
 function field(value,min,max,key,integer=false){
  if(!Number.isFinite(value)||value<min||value>max||(integer&&!Number.isInteger(value)))throw Error(key);
  return value;
 }
 if(typeof p.revision!=='string'||!/^[a-zA-Z][a-zA-Z0-9_]{0,20}$/.test(p.revision))throw Error('revision');
 const seed=field(p.seed,0,4294967295,'seed',true);
 const samples=field(p.samples,32,1024,'samples',true),maxCorners=field(p.maxCorners,1,7,'maxCorners',true);
 const supplyV=field(p.supplyV,.2,25,'supplyV');
 const bounds=[[.01,supplyV-.001],[1e-8,100],[.001,1e5]];
 const distributions=Object.fromEntries(modelCornerParameters.map((key,i)=>{
  const d=p.distributions?.[key],prefix='distributions.'+key;
  if(!['fixed','uniform','triangular'].includes(d?.type))throw Error(prefix+'.type');
  const nominal=field(d.nominal,...bounds[i],prefix+'.nominal');
  if(d.type==='fixed')return [key,{type:d.type,nominal}];
  const min=field(d.min,bounds[i][0],nominal,prefix+'.min'),max=field(d.max,nominal,bounds[i][1],prefix+'.max');
  if(max<=min)throw Error(prefix+'.max');
  return [key,{type:d.type,min,nominal,max}];
 }));
 if(!Array.isArray(p.targets)||!p.targets.length||p.targets.length>6)throw Error('targets');
 const targets=p.targets.map((t,i)=>{
  const key='targets.'+i;
  if(!modelCornerOutputs.includes(t?.metric))throw Error(key+'.metric');
  if(!['low','high'].includes(t.tail))throw Error(key+'.tail');
  return {metric:t.metric,tail:t.tail,probability:field(t.probability,.001,.49,key+'.probability'),
   tolerance:field(t.tolerance,0,.25,key+'.tolerance')};
 });
 if(new Set(targets.map(t=>t.metric+':'+t.tail)).size!==targets.length)throw Error('targets');
 return {format:p.format,revision:p.revision,seed,samples,maxCorners,supplyV,distributions,targets};
}

function modelCornerDevice(parameters,supplyV){
 const {thresholdV,betaAV2,loadPf}=parameters;
 const currentA=.5*betaAV2*(supplyV-thresholdV)**2,C=loadPf*1e-12;
 return {currentA,delayS:C*supplyV/currentA,energyJ:C*supplyV*supplyV};
}

function selectModelCorners(groups,baseline,maxCount){
 // At most six target bits. Keep the least costly choice for each exact union and size.
 const dp=Array.from({length:maxCount+1},()=>new Map());
 dp[0].set(baseline,{entries:[],cost:0});
 for(const candidate of groups){
  for(let n=maxCount;n>=1;n--)for(const [mask,state] of dp[n-1]){
   const union=mask|candidate.mask;
   if(union===mask)continue;
   const cost=state.cost+candidate.cost;
   if(!dp[n].has(union)||dp[n].get(union).cost>cost)dp[n].set(union,{entries:[...state.entries,candidate],cost});
  }
 }
 const population=mask=>mask.toString(2).replaceAll('0','').length;
 let best={entries:[],mask:baseline,cost:0};
 for(const states of dp)for(const [mask,state] of states){
  const gain=population(mask)-population(best.mask),size=state.entries.length-best.entries.length;
  if(gain>0||gain===0&&(size<0||size===0&&state.cost<best.cost))best={mask,...state};
 }
 return best;
}

function solveModelCorners(raw){
 const conditions=readModelCorners(raw),{revision,seed,samples,maxCorners,supplyV,distributions,targets}=conditions;
 const rng=rsRandom(seed);
 const strata=modelCornerParameters.map(()=>rsShuffle(Array.from({length:samples},(_,i)=>i),rng));
 function quantile(d,u){
  if(d.type==='fixed')return d.nominal;
  const width=d.max-d.min;
  if(d.type==='uniform')return d.min+u*width;
  const mid=(d.nominal-d.min)/width;
  return u<mid?d.min+Math.sqrt(u*width*(d.nominal-d.min)):
   d.max-Math.sqrt((1-u)*width*(d.max-d.nominal));
 }
 const pack=(parameters,index)=>({index,parameters,outputs:modelCornerDevice(parameters,supplyV)});
 const ensemble=Array.from({length:samples},(_,i)=>pack(Object.fromEntries(modelCornerParameters.map((key,j)=>
  [key,quantile(distributions[key],(strata[j][i]+rng())/samples)])),i+1));
 const nominal=pack(Object.fromEntries(modelCornerParameters.map(key=>[key,distributions[key].nominal])),0);
 const scenarios=targets.map(target=>{
  const ordered=ensemble.slice().sort((a,b)=>a.outputs[target.metric]-b.outputs[target.metric]||a.index-b.index);
  const p=target.tail==='low'?target.probability:1-target.probability;
  const reference=ordered[Math.round(p*(ordered.length-1))];
  const span=ordered.at(-1).outputs[target.metric]-ordered[0].outputs[target.metric];
  return {...target,reference:reference.outputs[target.metric],referenceIndex:reference.index,toleranceValue:span*target.tolerance};
 });
 function coverage(entry){
  let mask=0,cost=0;
  for(const [i,s] of scenarios.entries()){
   const error=Math.abs(entry.outputs[s.metric]-s.reference);
   if(error>s.toleranceValue)continue;
   mask|=1<<i;
   if(s.toleranceValue)cost+=error/s.toleranceValue;
  }
  return {mask,cost,entry};
 }
 const bestByMask=new Map(),base=coverage(nominal);
 for(const sample of ensemble){
  const state=coverage(sample);
  if(!state.mask||(state.mask&~base.mask)===0)continue;
  if(!bestByMask.has(state.mask)||bestByMask.get(state.mask).cost>state.cost)bestByMask.set(state.mask,state);
 }
 const choice=selectModelCorners(bestByMask.values(),base.mask,maxCorners-1);
 const rows=[base,...choice.entries.sort((a,b)=>a.entry.index-b.entry.index)].map(({entry,mask},i)=>({
  id:i?'C'+String(i).padStart(2,'0'):'TT',sampleIndex:entry.index,...entry.parameters,...entry.outputs,coverageMask:mask
 }));
 const references=scenarios.map((scenario,i)=>({...scenario,coveredBy:rows.filter(r=>r.coverageMask&(1<<i)).map(r=>r.id)}));
 const spice=['* VLSI Studio model corners '+revision,
  '* NMOS Level 1, W/L = 1, VGS = VDS = VLSI_VDD for the reference current.',
  '* VLSI_CLOAD is in farads. Delay and energy in Studio are charge-based estimates.',
  ...rows.flatMap(row=>{
   const section=revision+'_'+row.id;
   return ['.lib '+section,'.param VLSI_VDD='+supplyV+' VLSI_CLOAD='+row.loadPf*1e-12,
    '.model VLSI_CORNER NMOS (LEVEL=1 VTO='+row.thresholdV+' KP='+row.betaAV2+' LAMBDA=0)', '.endl '+section];
  }),''].join('\n');
 return {format:'VLSI.model-corners-result/1',conditions,
  units:{supplyV:'V',thresholdV:'V',betaAV2:'A/V^2',loadPf:'pF',currentA:'A',delayS:'s',energyJ:'J'},
  references,covered:references.filter(r=>r.coveredBy.length).length,rows,ensemble,spice};
}
