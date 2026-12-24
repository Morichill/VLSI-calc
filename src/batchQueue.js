'use strict';

const batchFormat='VLSI.batch-queue/1',batchCheckpointFormat='VLSI.batch-checkpoint/1';
const batchLimit=256*1024;
const batchKey=typeof module==='undefined'?iceKey:require('./paths').iceKey;
const batchObject=v=>!!v&&typeof v==='object'&&!Array.isArray(v);

function readBatch(raw){
 if(typeof raw!=='string'||raw.length>batchLimit)throw Error('size');
 const data=JSON.parse(raw);
 if(data?.format!==batchFormat)throw Error('format');
 if(![1,2].includes(data.parallel))throw Error('parallel');
 if(!Array.isArray(data.jobs)||!data.jobs.length||data.jobs.length>24)throw Error('jobs');
 const ids=new Set();
 const jobs=data.jobs.map((j,i)=>{
  const key='jobs.'+i;
  if(typeof j?.id!=='string'||!/^[a-zA-Z0-9_-]{1,48}$/.test(j.id)||ids.has(j.id))throw Error(key+'.id');
  ids.add(j.id);
  if(!Number.isInteger(j.priority)||Math.abs(j.priority)>100)throw Error(key+'.priority');
  if(!Array.isArray(j.after)||new Set(j.after).size!==j.after.length)throw Error(key+'.after');
  if(typeof j.source!=='string'||!j.source.trim())throw Error(key+'.source');
  if(!batchObject(j.files))throw Error(key+'.files');
  const files=Object.create(null);
  for(const [path,value] of Object.entries(j.files)){
   const k=batchKey(path);
   if(!k||Object.hasOwn(files,k)||typeof value!=='string')throw Error(key+'.files.'+path);
   files[k]=value;
  }
  return {id:j.id,priority:j.priority,after:j.after.slice(),source:j.source,files};
 });
 if(jobs.some(j=>j.after.some(id=>!ids.has(id))))throw Error('jobs.after');
 const visited=new Set();
 while(visited.size<jobs.length){
  const ready=jobs.filter(j=>!visited.has(j.id)&&j.after.every(id=>visited.has(id)));
  if(!ready.length)throw Error('jobs.after.cycle');
  ready.forEach(j=>visited.add(j.id));
 }
 return {format:batchFormat,parallel:data.parallel,jobs};
}

function createBatch(spec,{launch,update,save,limit},saved={}){
 const jobs=spec.jobs.slice().sort((a,b)=>b.priority-a.priority);
 const states=new Map(spec.jobs.map(j=>[j.id,Object.hasOwn(saved,j.id)?saved[j.id]:{state:'queued'}]));
 const active=new Map();
 let started=false;
 const snapshot=()=>Object.fromEntries(states);
 function publish(){save(snapshot());update()}
 function pump(){
  if(!started)return;
  for(const j of jobs){
   if(active.size>=Math.min(limit,spec.parallel))break;
   if(states.get(j.id).state!=='queued'||!j.after.every(id=>states.get(id).state==='done'))continue;
   const token={};active.set(j.id,token);states.set(j.id,{state:'running'});publish();
   function finish(outcome){
    if(active.get(j.id)!==token)return;
    active.delete(j.id);states.set(j.id,outcome);publish();pump();
   }
   try{token.stop=launch(j,finish)}catch(e){finish({state:'failed',error:String(e.message).slice(0,240)})}
  }
  if(!active.size)started=false;
 }
 function cancelOne(id,next){
  const token=active.get(id);
  active.delete(id);token?.stop?.();states.set(id,{state:next});
 }
 function stateFor(id){
  const state=states.get(id);
  if(state.state!=='queued')return state;
  const failed=new Set([...states].filter(([,v])=>['failed','cancelled'].includes(v.state)).map(([key])=>key));
  for(let i=0;i<jobs.length;i++){
   for(const j of jobs)if(j.after.some(key=>failed.has(key)))failed.add(j.id);
  }
  return failed.has(id)?{state:'blocked'}:state;
 }
 return {
  snapshot,stateFor,
  run(){started=true;pump();update()},
  pause(){started=false;for(const id of active.keys())cancelOne(id,'queued');publish()},
  cancel(id){if(['queued','running'].includes(states.get(id)?.state)){cancelOne(id,'cancelled');publish();pump()}},
  retry(id){if(['failed','cancelled'].includes(states.get(id)?.state)){states.set(id,{state:'queued'});publish();this.run()}},
  get running(){return active.size>0}
 };
}

function readBatchCheckpoint(raw,engine){
 if(typeof raw!=='string'||raw.length>batchLimit*2)throw Error('size');
 const doc=JSON.parse(raw);
 if(doc?.format!==batchCheckpointFormat||doc.engine!==engine)throw Error('checkpoint.engine');
 const spec=readBatch(JSON.stringify(doc.spec));
 if(!batchObject(doc.states)||Object.keys(doc.states).length!==spec.jobs.length)throw Error('checkpoint.states');
 const states=Object.create(null);
 for(const {id,after} of spec.jobs){
  const v=doc.states[id],key='checkpoint.states.'+id;
  if(!['queued','running','done','failed','cancelled'].includes(v?.state))throw Error(key);
  if(v.state==='done'){
   const {stages,oxideUm,nodes}=v.result??{};
   if(!Number.isInteger(stages)||stages<0||!Number.isInteger(nodes)||nodes<0||
      (stages?!Number.isFinite(oxideUm):oxideUm!==null)||!after.every(k=>doc.states[k]?.state==='done'))throw Error(key+'.result');
   states[id]={state:'done',result:{stages,oxideUm,nodes}};
  }else if(v.state==='failed'){
   if(typeof v.error!=='string')throw Error(key+'.error');
   states[id]={state:'failed',error:v.error.slice(0,240)};
  }else states[id]={state:v.state==='running'?'queued':v.state};
 }
 return {spec,states};
}

function batchJSONL(spec,queue,engine){
 return spec.jobs.map(job=>JSON.stringify({format:'VLSI.batch-result/1',engine,units:{oxideUm:'um',nodes:'1',stages:'1'},
  job,...queue.stateFor(job.id)})).join('\n')+'\n';
}

if(typeof module!=='undefined')module.exports={readBatch,createBatch,readBatchCheckpoint,batchJSONL,batchCheckpointFormat};
