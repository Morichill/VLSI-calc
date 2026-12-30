'use strict';

const powerJournalFormat='VLSI.power-journal/1';
const powerJournalReport='VLSI.power-journal-report/1';
const powerJournalLimit=4000000;
const powerEventsKnown=['suspend','resume','on-ac','on-battery','lock-screen','unlock-screen','speed-limit-change'];

function powerJournalConditions(raw){
 let input;
 try{input=JSON.parse(raw)}catch{
  let log;
  try{log=raw.trim().split(/\r?\n/).map(line=>JSON.parse(line))}
  catch{throw new RangeError('journal.JSON')}
  const first=log[0],last=log.at(-1),cycles=log.slice(1,-1);
  if(first?.event!=='start')throw new RangeError('journal.start');
  if(!['pass','fail'].includes(last?.event)||!cycles.length||last.cycle!==cycles.length)throw new RangeError('journal.end');
  if(cycles.some(row=>row?.event!=='cycle'))throw new RangeError('journal.cycle');
  input={format:powerJournalFormat,source:{kind:'recorded',revision:first.revision??'unknown',cpuSource:first.cpuSource},
   thresholdPercentOfCore:5,requestedHours:first.hours,finish:{state:last.event,elapsedMs:last.elapsedMs},cycles};
 }
 return input?.format===powerJournalReport?input.conditions:input;
}

function analyzePowerJournal(raw){
 const schema=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const {check,number,list}=schema;
 check(typeof raw==='string'&&new TextEncoder().encode(raw).length<=powerJournalLimit,'size');
 const p=powerJournalConditions(raw.replace(/^\uFEFF/,''));
 check(p?.format===powerJournalFormat,'format');
 const source=p.source;
 check(['recorded','example'].includes(source?.kind),'source.kind');
 check(typeof source.revision==='string'&&/^[A-Za-z0-9._-]{1,48}$/.test(source.revision),'source.revision');
 check(['windows','electron','example'].includes(source.cpuSource),'source.cpuSource');
 check(source.kind==='example'||source.cpuSource!=='example','source.cpuSource');
 const hours=number(p.requestedHours,0.016,24,'requestedHours');
 const threshold=number(p.thresholdPercentOfCore,0.01,1000,'thresholdPercentOfCore');
 check(['pass','fail'].includes(p.finish?.state),'finish.state');
 const duration=number(p.finish.elapsedMs,1,1e8,'finish.elapsedMs');
 if(p.finish.state==='pass')check(duration>=hours*3600000,'finish.elapsedMs');
 let previousMs=0,previousWall=0;
 const seen=new Set(),counts={native:0,injected:0};
 const groups=Object.fromEntries(['native','injected','noTransition'].map(key=>[key,{windows:0,peakPercent:null,aboveThresholdMs:0}]));
 const transitions=[];
 const cycles=list(p.cycles,1,4096,'cycles').map((sample,i)=>{
  const field='cycles['+i+']';
  check(sample?.cycle===i+1,field+'.cycle');
  const elapsedMs=number(sample.elapsedMs,previousMs+0.001,Math.min(duration,previousMs+120000),field+'.elapsedMs');
  const end=Date.parse(sample.time);
  check(Number.isFinite(end)&&end>previousWall,field+'.time');
  const idleMs=number(sample.idleMs,1,120000,field+'.idleMs');
  check(idleMs<=elapsedMs-previousMs+2000,field+'.idleMs');
  previousMs=elapsedMs;previousWall=end;
  const cpuByProcess=list(sample.cpuByProcess,1,30,field+'.cpuByProcess').map((proc,j)=>{
   const path=field+'.cpuByProcess['+j+']';
   check(typeof proc?.type==='string'&&/^[A-Za-z][A-Za-z /-]{0,36}$/.test(proc.type),path+'.type');
   return {type:proc.type,percent:number(proc.percent,0,3200,path+'.percent')};
  });
  let previousEvent=-1;
  const powerEvents=list(sample.powerEvents,0,256,field+'.powerEvents').map((entry,j)=>{
   const path=field+'.powerEvents['+j+']';
   check(powerEventsKnown.includes(entry?.event),path+'.event');
   check(typeof entry.injected==='boolean',path+'.injected');
   const when=number(entry.when,Math.max(0,previousEvent),end+1000,path+'.when');
   previousEvent=when;
   return {event:entry.event,when,injected:entry.injected};
  });
  const monitored=powerEvents.filter(e=>e.event!=='speed-limit-change');
  const origins=new Set(monitored.map(e=>e.injected?'injected':'native'));
  if(!origins.size)origins.add('noTransition');
  const byType=new Map();
  for(const proc of cpuByProcess)byType.set(proc.type,(byType.get(proc.type)||0)+proc.percent);
  const percent=cpuByProcess.reduce((sum,proc)=>sum+proc.percent,0);
  const topProcess=[...byType].reduce((a,b)=>a[1]>=b[1]?a:b)[0],above=percent>threshold;
  for(const origin of origins){
   const group=groups[origin];
   group.windows++;group.peakPercent=Math.max(group.peakPercent??0,percent);
   if(above)group.aboveThresholdMs+=idleMs;
  }
  for(const entry of monitored){
   const key=entry.event+'|'+entry.when+'|'+entry.injected;
   if(seen.has(key))continue;
   seen.add(key);
   const origin=entry.injected?'injected':'native';
   counts[origin]++;
   transitions.push({...entry,origin,cycle:sample.cycle,percent,topProcess,aboveThresholdMs:above?idleMs:0});
  }
  return {cycle:sample.cycle,time:new Date(end).toISOString(),elapsedMs,idleMs,cpuByProcess,powerEvents};
 });
 check(duration-previousMs<=2000,'finish.elapsedMs');
 transitions.sort((a,b)=>a.when-b.when||a.cycle-b.cycle);
 const conditions={format:powerJournalFormat,source:{kind:source.kind,revision:source.revision,cpuSource:source.cpuSource},
  thresholdPercentOfCore:threshold,requestedHours:hours,finish:{state:p.finish.state,elapsedMs:duration},cycles};
 return {format:powerJournalReport,conditions,counts,groups,rows:transitions};
}

if(typeof module!=='undefined')module.exports={analyzePowerJournal};
