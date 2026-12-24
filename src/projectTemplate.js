'use strict';

const projectTemplateFormat='VLSI.project-template/1';
const projectTemplateModel='ICECREM/4.3';
const templatePaths=typeof module==='undefined'?{iceKey,iceDependencies}:require('./paths');
const templateObject=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const templateFieldId=/^[a-z][a-zA-Z0-9_]{0,39}$/;
const templateMarker=/\{\{([a-z][a-zA-Z0-9_]{0,39})\}\}/g;
const templateValueValid=(field,value)=>Number.isFinite(value)&&value>=field.min&&value<=field.max;

function readProjectTemplate(doc,model=projectTemplateModel){
 const need=(valid,key)=>{if(!valid)throw Error(key)};
 need(doc?.format===projectTemplateFormat,'format');
 need(doc.model===model,'model');
 need(typeof doc.id==='string'&&/^[a-z0-9][a-z0-9-]{0,79}$/.test(doc.id),'id');
 need(Number.isSafeInteger(doc.revision)&&doc.revision>0,'revision');
 need(typeof doc.name==='string'&&doc.name.trim()&&doc.name.length<=120,'name');
 need(typeof doc.source==='string'&&doc.source.trim(),'source');
 need(Array.isArray(doc.fields)&&doc.fields.length>0&&doc.fields.length<=64,'fields');
 const fields=new Map();
 for(const [i,field] of doc.fields.entries()){
  const key='fields.'+i;
  need(templateObject(field)&&typeof field.id==='string'&&templateFieldId.test(field.id)&&!fields.has(field.id),key+'.id');
  need(typeof field.unit==='string'&&field.unit.trim()&&field.unit.length<=24,key+'.unit');
  need(Number.isFinite(field.min),key+'.min');
  need(Number.isFinite(field.max)&&field.max>=field.min,key+'.max');
  if(Object.hasOwn(field,'default'))need(templateValueValid(field,field.default),key+'.default');
  fields.set(field.id,field);
 }
 need(templateObject(doc.files),'files');
 const used=new Set();
 function checkText(text,key){
  need(!/[{}]{2}/.test(text.replace(templateMarker,(_,id)=>{
   need(fields.has(id),key+'.'+id);
   used.add(id);
   return '';
  })),key);
 }
 checkText(doc.source,'source');
 for(const [path,text] of Object.entries(doc.files)){
  need(templatePaths.iceKey(path)===path&&/^(?:[a-z0-9_-]+\/)*[a-z0-9_.-]+\.(?:ice|mac|dat|txt|csv|sta)$/.test(path),
   'files.'+path);
  need(typeof text==='string'&&!text.includes('\0'),'files.'+path);
  checkText(text,'files.'+path);
 }
 for(const id of fields.keys())need(used.has(id),'fields.'+id);
 function checkOverrides(values,prefix){
  need(templateObject(values),prefix);
  for(const [id,value] of Object.entries(values)){
   need(fields.has(id)&&templateValueValid(fields.get(id),value),prefix+'.'+id);
  }
 }
 checkOverrides(doc.values,'values');
 if(Object.hasOwn(doc,'sample')){
  need(templateObject(doc.sample),'sample');
  checkOverrides(doc.sample.values,'sample.values');
  for(const field of fields.values())need(Object.hasOwn(field,'default')||Object.hasOwn(doc.sample.values,field.id),'sample.values.'+field.id);
  need(Number.isFinite(doc.sample.oxideUm)&&doc.sample.oxideUm>=0,'sample.oxideUm');
  need(Number.isFinite(doc.sample.toleranceUm)&&doc.sample.toleranceUm>0,'sample.toleranceUm');
 }
 return doc;
}

function templateValues(doc,overrides=doc.values){
 const values=Object.create(null),invalid=[];
 for(const field of doc.fields){
  const value=Object.hasOwn(overrides,field.id)?overrides[field.id]:field.default;
  if(templateValueValid(field,value))values[field.id]=value;
  else invalid.push(field.id);
 }
 return {values,invalid};
}

function materializeProjectTemplate(raw,overrides){
 const doc=readProjectTemplate(raw);
 const {values,invalid}=templateValues(doc,overrides);
 if(invalid.length)throw Error('values.'+invalid[0]);
 const replace=text=>text.replace(templateMarker,(_,id)=>String(values[id]));
 const source=replace(doc.source),files=Object.fromEntries(Object.entries(doc.files).map(([path,text])=>[path,replace(text)]));
 const queue=templatePaths.iceDependencies(source,files).slice();
 for(const dep of queue){
  if(dep.missing||dep.cycle)throw Error('files.'+dep.key);
  queue.push(...dep.children);
 }
 return {name:doc.id+'.ice',source,files};
}

function updateProjectTemplate(old,next){
 readProjectTemplate(old);
 readProjectTemplate(next);
 if(next.id!==old.id)throw Error('id');
 if(next.revision<=old.revision)throw Error('revision');
 for(const [id,value] of Object.entries(old.values)){
  const field=next.fields.find(item=>item.id===id);
  if(!field||field.unit!==old.fields.find(item=>item.id===id).unit||!templateValueValid(field,value)){
   throw Error('values.'+id);
  }
 }
 return {...next,values:{...next.values,...old.values}};
}

if(typeof module!=='undefined')module.exports={
 projectTemplateModel,readProjectTemplate,templateValues,materializeProjectTemplate,updateProjectTemplate
};
