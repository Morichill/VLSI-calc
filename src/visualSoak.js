'use strict';

const visualSoakFormat='VLSI.visualization-soak/1';
const visualSoakReport='VLSI.visualization-soak-report/1';
const visualSoakLimit=2400000;
const visualSoakWindows=['mesh','pareto','section'];
const visualSoakPhases=['before','open','closed'];

function analyzeVisualSoak(raw){
 const schema=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const {check,list,number,uniqueId,read}=schema;
 const p=read(raw,visualSoakFormat,visualSoakReport,'conditions',visualSoakLimit),source=p.source;
 check(['example','desktop'].includes(source?.kind),'source.kind');
 check(typeof source.revision==='string'&&/^[A-Za-z0-9._-]{1,48}$/.test(source.revision),'source.revision');
 const cyclePeriodMs=number(p.cyclePeriodMs,250,3600000,'cyclePeriodMs');
 const warmupCycles=number(p.warmupCycles,0,30,'warmupCycles');
 check(Number.isInteger(warmupCycles),'warmupCycles');
 const selected=new Set();
 const windows=list(p.windows,1,3,'windows').map((id,i)=>{
  const field='windows['+i+']';
  check(visualSoakWindows.includes(id),field);
  return uniqueId(id,selected,field);
 });
 check(Array.isArray(p.samplePoints)&&p.samplePoints.length===3&&
  p.samplePoints.every((phase,i)=>phase===visualSoakPhases[i]),'samplePoints');
 const limits={growthMiB:number(p.limits?.growthMiB,0,8192,'limits.growthMiB'),
  growthNodes:number(p.limits.growthNodes,0,10000000,'limits.growthNodes')};
 const conditions={format:visualSoakFormat,source:{kind:source.kind,revision:source.revision},cyclePeriodMs,warmupCycles,
  windows,samplePoints:[...visualSoakPhases],limits};
 if(!Object.hasOwn(p,'samples'))return {format:visualSoakReport,conditions,summary:[],rows:[]};
 const perCycle=windows.length*visualSoakPhases.length;
 const samples=list(p.samples,(3+warmupCycles)*perCycle,900*perCycle,'samples');
 check(samples.length%perCycle===0,'samples.length');
 let previous=-1;
 conditions.samples=samples.map((sample,i)=>{
  const field='samples['+i+']';
  const cycle=Math.floor(i/perCycle)+1,window=windows[Math.floor((i%perCycle)/visualSoakPhases.length)];
  const phase=visualSoakPhases[i%visualSoakPhases.length];
  check(sample?.cycle===cycle,field+'.cycle');
  check(sample.window===window,field+'.window');
  check(sample.phase===phase,field+'.phase');
  const elapsedMs=number(sample.elapsedMs,0,1e10,field+'.elapsedMs');
  check(elapsedMs>previous,field+'.elapsedMs');previous=elapsedMs;
  const domNodes=number(sample.domNodes,0,10000000,field+'.domNodes');
  const workers=number(sample.workers,0,1024,field+'.workers');
  check(Number.isInteger(domNodes),field+'.domNodes');check(Number.isInteger(workers),field+'.workers');
  return {cycle,window,phase,elapsedMs,privateMiB:number(sample.privateMiB,0,32768,field+'.privateMiB'),domNodes,workers};
 });
 const byWindow=new Map(windows.map(name=>[name,[]])),rows=[];
 for(let i=0;i<conditions.samples.length;i+=3){
  const [before,open,closed]=conditions.samples.slice(i,i+3);
  const row={window:closed.window,cycle:closed.cycle,elapsedMs:closed.elapsedMs,
   openedMiB:open.privateMiB,closedMiB:closed.privateMiB,closedNodes:closed.domNodes,
   openedWorkers:open.workers,closedWorkers:closed.workers,workersRemained:Math.max(0,closed.workers-before.workers)};
  byWindow.get(row.window).push(row);rows.push(row);
 }
 const median=values=>{
  values.sort((a,b)=>a-b);
  const mid=Math.floor(values.length/2);
  return values.length%2?values[mid]:(values[mid-1]+values[mid])/2;
 };
 const summary=[...byWindow].map(([window,items])=>{
  const stable=items.slice(warmupCycles),n=stable.length;
  const chunk=Math.min(Math.floor(n/2),Math.max(1,Math.ceil(n/5)));
  const early=stable.slice(0,chunk),late=stable.slice(-chunk);
  const growthMiB=median(late.map(r=>r.closedMiB))-median(early.map(r=>r.closedMiB));
  const growthNodes=median(late.map(r=>r.closedNodes))-median(early.map(r=>r.closedNodes));
  const peakOpenMiB=Math.max(...items.map(r=>r.openedMiB));
  const peakCycleDeltaMiB=Math.max(...items.map(r=>r.openedMiB-r.closedMiB));
  const unreleased=items.filter(r=>r.workersRemained>0).length;
  return {window,cycles:items.length,warmupCycles,growthMiB,growthNodes,peakOpenMiB,peakCycleDeltaMiB,unreleased,
   passed:growthMiB<=limits.growthMiB&&growthNodes<=limits.growthNodes&&unreleased===0};
 });
 return {format:visualSoakReport,conditions,summary,rows};
}

if(typeof module!=='undefined')module.exports={analyzeVisualSoak};
