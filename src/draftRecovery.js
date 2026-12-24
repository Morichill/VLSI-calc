'use strict';

const draftArchiveFormat='VLSI.draft-recovery/1';
const draftLegacyKey='vlsi.session.1';
const draftHeadKey='vlsi.draft.2.head';
const draftRecordPrefix='vlsi.draft.2.record.';
const draftArchiveLimit=10*1024*1024;
const draftIdPattern=/^[a-zA-Z0-9_-]{1,80}$/;
const draftObject=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const draftFileKey=typeof module==='undefined'?iceKey:require('./paths').iceKey;

function readDraftRecord(record,index){
 const need=(valid,key)=>{if(!valid)throw Error('records.'+index+'.'+key)};
 need(draftObject(record),'record');
 need(typeof record.id==='string'&&draftIdPattern.test(record.id),'id');
 need(Number.isSafeInteger(record.generation)&&record.generation>0,'generation');
 need(record.savedAt===null||(typeof record.savedAt==='string'&&Number.isFinite(Date.parse(record.savedAt))),'savedAt');
 const p=record.project;
 need(p?.format==='VLSI-Studio'&&p.version===1,'project.format');
 need(typeof p.name==='string','project.name');
 need(Array.isArray(p.routes)&&p.routes.length>0,'project.routes');
 need(Number.isInteger(p.active)&&p.active>=0&&p.active<p.routes.length,'project.active');
 for(const [i,d] of p.routes.entries()){
  const key='project.routes.'+i;
  need(typeof d?.name==='string'&&d.name.length>0,key+'.name');
  need(typeof d.source==='string',key+'.source');
  need(draftObject(d.files),key+'.files');
  const keys=new Set();
  for(const [name,text] of Object.entries(d.files)){
   const path=draftFileKey(name);
   need(path&&!keys.has(path)&&typeof text==='string',key+'.files.'+name);
   keys.add(path);
  }
 }
 return record;
}

function readDraftArchive(raw){
 if(typeof raw!=='string'||raw.length>draftArchiveLimit)throw Error('size');
 const doc=JSON.parse(raw);
 if(doc?.format!==draftArchiveFormat)throw Error('format');
 if(!Array.isArray(doc.records)||!doc.records.length||doc.records.length>2)throw Error('records');
 const records=doc.records.map(readDraftRecord);
 if(records.length===2&&records[0].id===records[1].id&&records[0].generation<=records[1].generation){
  throw Error('records.1.generation');
 }
 return {format:draftArchiveFormat,records};
}

function draftRefs(raw){
 if(!raw)return [];
 const refs=JSON.parse(raw);
 if(!Array.isArray(refs)||!refs.length||refs.length>2||new Set(refs).size!==refs.length||!refs.every(ref=>
  typeof ref==='string'&&(ref===draftLegacyKey||ref.startsWith(draftRecordPrefix)&&draftIdPattern.test(ref.slice(draftRecordPrefix.length))))){
  throw Error('draft head');
 }
 return refs;
}

function draftCopies(storage,rawHead=storage.getItem(draftHeadKey),limit=2){
 let refs,damaged=false;
 try{refs=draftRefs(rawHead)}catch{refs=[];damaged=true}
 if(!refs.includes(draftLegacyKey)&&storage.getItem(draftLegacyKey)!==null)refs.push(draftLegacyKey);
 const copies=[];
 for(const ref of refs){
  try{
   const raw=storage.getItem(ref);
   if(raw===null)throw Error('missing record');
   const data=JSON.parse(raw);
   copies.push({ref,record:readDraftRecord(ref===draftLegacyKey?
    {id:'legacy',generation:1,savedAt:null,project:data}:data,copies.length)});
  }catch{damaged=true}
  if(copies.length===limit)break;
 }
 return {copies,damaged};
}

function storeDraft(storage,project,nonce,now,known){
 if(typeof nonce!=='string'||!draftIdPattern.test(nonce))throw Error('nonce');
 const head=storage.getItem(draftHeadKey);
 const base=known?.head===head?known:draftCopies(storage,head,1).copies[0];
 const prior=base?.record;
 const record=readDraftRecord({
  id:prior?.savedAt?prior.id:nonce,generation:prior?.savedAt?prior.generation+1:1,savedAt:now,project
 },0);
 const raw=JSON.stringify(record),ref=draftRecordPrefix+nonce;
 if(raw.length>draftArchiveLimit/2||storage.getItem(ref)!==null)throw Error('draft size or key');
 const nextHead=JSON.stringify(base?[ref,base.ref]:[ref]);
 let committed=false;
 try{
  storage.setItem(ref,raw);
  if(storage.getItem(draftHeadKey)!==head)throw Error('draft changed');
  storage.setItem(draftHeadKey,nextHead);
  committed=true;
 }finally{
  // Only immutable records reachable from a committed head can be recovered.
  if(!committed){try{storage.removeItem(ref)}catch{}}
 }
 let obsolete=[];
 try{obsolete=draftRefs(head)}catch{}
 for(const key of obsolete){
  if(key!==base?.ref){try{storage.removeItem(key)}catch{}}
 }
 const {id,generation,savedAt}=record;
 return {head:nextHead,ref,record:{id,generation,savedAt}};
}

function clearDraftCopies(storage){
 storage.removeItem(draftHeadKey);
 storage.removeItem(draftLegacyKey);
 for(let i=storage.length-1;i>=0;i--){
  const key=storage.key(i);
  if(key?.startsWith(draftRecordPrefix))storage.removeItem(key);
 }
}

if(typeof module!=='undefined')module.exports={
 draftArchiveFormat,draftLegacyKey,draftHeadKey,draftRecordPrefix,readDraftArchive,draftCopies,storeDraft,clearDraftCopies
};
