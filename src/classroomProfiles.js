'use strict';

const classroomProfileFormat='VLSI.classroom-profile/1';
const classroomProfileRoles=['student','teacher','researcher'];
const classroomProfileLocales=['ru','en','zh'];
const classroomProfileLimit=16000;
const classroomActiveKey='vlsi.classroom.active';
const classroomMetaPrefix='vlsi.classroom.profile.';

function readClassroomProfile(raw){
 function requireField(condition,field){if(!condition)throw new RangeError(field)}
 requireField(typeof raw==='string'&&new TextEncoder().encode(raw).length<=classroomProfileLimit,'size');
 let p;
 try{p=JSON.parse(raw.replace(/^\uFEFF/,''))}catch{throw new RangeError('JSON')}
 requireField(p?.format===classroomProfileFormat,'format');
 requireField(typeof p.id==='string'&&/^[a-z][a-z0-9-]{0,31}$/.test(p.id)&&p.id!=='default','id');
 requireField(typeof p.label==='string'&&p.label.trim()&&p.label.length<=70&&!/[\x00-\x1f]/.test(p.label),'label');
 requireField(classroomProfileRoles.includes(p.role),'role');
 requireField(classroomProfileLocales.includes(p.locale),'locale');
 requireField(p.resume==='ask'||p.resume==='workspace','resume');
 requireField(typeof p.autosave==='boolean','autosave');
 requireField(typeof p.contrast==='boolean','contrast');
 return {format:classroomProfileFormat,id:p.id,label:p.label.trim(),role:p.role,locale:p.locale,
  resume:p.resume,autosave:p.autosave,contrast:p.contrast};
}

function classroomProfileById(storage,id){
 if(typeof id!=='string'||!id)return null;
 const raw=storage.getItem(classroomMetaPrefix+id);
 if(raw===null)return null;
 try{
  const p=readClassroomProfile(raw);
  return p.id===id?p:null;
 }catch{return null}
}

function classroomProfiles(storage){
 const result=[];
 for(let i=0;i<storage.length;i++){
  const key=storage.key(i);
  if(!key?.startsWith(classroomMetaPrefix))continue;
  const profile=classroomProfileById(storage,key.slice(classroomMetaPrefix.length));
  if(profile)result.push(profile);
 }
 return result.sort((a,b)=>a.id.localeCompare(b.id));
}

function addClassroomProfile(storage,raw){
 const p=readClassroomProfile(raw),key=classroomMetaPrefix+p.id;
 if(storage.getItem(key)!==null)throw new RangeError('profile.exists');
 if(classroomProfiles(storage).length>=50)throw new RangeError('profile.limit');
 storage.setItem(key,JSON.stringify(p));
 return p;
}

function classroomStorageFor(withStorage,id){
 const prefix=id?'vlsi.classroom.data.'+id+'.':'';
 const keyOf=key=>prefix+key;
 const keys=()=>{
  const storage=withStorage(),names=[];
  for(let i=0;i<storage.length;i++){
   const key=storage.key(i);
   if(key?.startsWith(prefix))names.push(key.slice(prefix.length));
  }
  return names;
 };
 return {keyOf,getItem:key=>withStorage().getItem(keyOf(key)),
  setItem:(key,value)=>withStorage().setItem(keyOf(key),value),removeItem:key=>withStorage().removeItem(keyOf(key)),
  get length(){return keys().length},key:i=>keys()[i]??null};
}

function currentClassroomProfile(){
 try{return classroomProfileById(localStorage,localStorage.getItem(classroomActiveKey))}catch{return null}
}

const classroomProfile=typeof module==='undefined'?currentClassroomProfile():null;
const classroomStore=classroomStorageFor(()=>localStorage,classroomProfile?.id);

if(typeof module!=='undefined')module.exports={
 readClassroomProfile,classroomProfileById,addClassroomProfile,classroomProfiles,classroomStorageFor
};
