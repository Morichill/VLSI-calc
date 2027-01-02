'use strict';

const deferredLabFormat='VLSI.deferred-labs/1';
const deferredLabReport='VLSI.deferred-labs-report/1';
const deferredLabAssets={kernelFixtures:'kernel-check',thermalTemplate:'hdf5-export'};
const deferredLabPhases=['startup','load','shared','cache','evict','cancel'];

function readDeferredLabs(raw){
 const schema=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const {check,list,number,uniqueId}=schema;
 check(typeof raw==='string'&&new TextEncoder().encode(raw).length<=48000,'size');
 let p;
 try{p=JSON.parse(raw.replace(/^\uFEFF/,''))}catch{throw new RangeError('JSON')}
 const report=p?.format===deferredLabReport?p:null;
 if(report)p=report.conditions;
 check(p?.format===deferredLabFormat,'format');
 check(Array.isArray(p.startup)&&p.startup.length===1&&p.startup[0]==='workspace','startup');
 check(p.keep===1||p.keep===2,'keep');
 const modules=new Set();
 const assets=list(p.assets,1,2,'assets').map((asset,i)=>{
  const field='assets['+i+']',id=uniqueId(asset?.id,modules,field+'.id');
  check(Object.hasOwn(deferredLabAssets,id),field+'.id');
  check(asset.activation===deferredLabAssets[id],field+'.activation');
  check(Array.isArray(asset.requires)&&asset.requires.length===1&&asset.requires[0]==='workspace',field+'.requires');
  return {id,activation:asset.activation,requires:['workspace']};
 });
 const requests=list(p.requests,1,8,'requests').map((id,i)=>{
  check(modules.has(id),'requests['+i+']');return id;
 });
 const conditions={format:deferredLabFormat,startup:['workspace'],keep:p.keep,assets,requests};
 const rows=report?list(report.rows,1,64,'rows').map((row,i)=>{
  const field='rows['+i+']';
  check(deferredLabPhases.includes(row?.phase),field+'.phase');
  check(row.phase==='startup'?row.id==='workspace':modules.has(row.id),field+'.id');
  return {id:row.id,phase:row.phase,atMs:number(row.atMs,0,1e9,field+'.atMs'),
   heapBytes:row.heapBytes===null?null:number(row.heapBytes,0,1e12,field+'.heapBytes'),
   payloadBytes:number(row.payloadBytes,0,16000000,field+'.payloadBytes'),
   cachedAssets:number(row.cachedAssets,0,p.keep,field+'.cachedAssets')};
 }):null;
 return {conditions,rows};
}

function deferredAssetStore({read,keep=1,schedule=()=>new Promise(resolve=>setTimeout(resolve,0)),
 clock=()=>performance.now(),heap=()=>performance.memory?.usedJSHeapSize??null}){
 const retained=new Map(),pending=new Map(),events=[];
 const log=(id,phase,payloadBytes=0)=>{
  if(events.length===64)events.shift();
  events.push({id,phase,atMs:clock(),heapBytes:heap(),payloadBytes,cachedAssets:retained.size});
 };
 log('workspace','startup');
 async function load(id,signal){
  if(!Object.hasOwn(deferredLabAssets,id))throw new RangeError('asset');
  signal?.throwIfAborted();
  const cached=retained.get(id);
  if(cached){
   retained.delete(id);retained.set(id,cached);
   log(id,'cache',cached.bytes);
   return cached.value;
  }
  let task=pending.get(id);
  if(task?.listeners>0)log(id,'shared');
  else{
   task={listeners:0};
   pending.set(id,task);
   const current=task;
   current.promise=Promise.resolve().then(schedule).then(()=>{
    if(!current.listeners)throw new DOMException('Cancelled','AbortError');
    const raw=read(id),value=JSON.parse(raw),bytes=new TextEncoder().encode(raw).length;
    if(retained.size===keep){
     const oldest=retained.keys().next().value;
     retained.delete(oldest);log(oldest,'evict');
    }
    retained.set(id,{value,bytes});log(id,'load',bytes);
    return value;
   }).finally(()=>{if(pending.get(id)===current)pending.delete(id)});
  }
  task.listeners++;
  let handleAbort;
  try{
   if(!signal)return await task.promise;
   const interruption=new Promise((_,reject)=>{
    handleAbort=()=>{log(id,'cancel');reject(signal.reason)};
    signal.addEventListener('abort',handleAbort,{once:true});
   });
   return await Promise.race([task.promise,interruption]);
  }finally{
   task.listeners--;
   if(handleAbort)signal.removeEventListener('abort',handleAbort);
  }
 }
 return {load,rows:()=>events.map(row=>({...row}))};
}

function readDeferredAsset(id){
 const node=document.getElementById('deferred-'+id);
 if(!node)throw new RangeError(id);
 return node.textContent;
}

// These tables are needed only by the scientific sheets and replay passport.
const legacyReferenceCache=new Map();
function legacyReference(id){
 if(!legacyReferenceCache.has(id))
  legacyReferenceCache.set(id,JSON.parse(readDeferredAsset(id)));
 return legacyReferenceCache.get(id);
}

const deferredAssets=typeof module==='undefined'?deferredAssetStore({read:readDeferredAsset}):null;

if(typeof module!=='undefined')module.exports={readDeferredLabs,deferredAssetStore};
