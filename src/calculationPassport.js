'use strict';

function passportCanonical(value){
  if(Array.isArray(value))return '['+value.map(passportCanonical).join(',')+']';
  if(value!==null&&typeof value==='object'){
    return '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+passportCanonical(value[key])).join(',')+'}';
  }
  return JSON.stringify(value);
}

async function passportSHA(text){
  const bytes=typeof text==='string'?new TextEncoder().encode(text):text;
  const digest=await globalThis.crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
}

function passportValidate(doc){
  const requireField=(ok,key)=>{if(!ok)throw Error(key)};
  const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
  const digest=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
  requireField(object(doc),'manifest');
  requireField(doc.format==='VLSI.calculation/1','format');
  requireField(typeof doc.application==='string'&&/^\d+\.\d+\.\d+$/.test(doc.application),'application');
  requireField(doc.model==='ICECREM 4.3 / VLSI Studio','model');
  for(const key of ['engineSHA256','sourceSHA256','id'])requireField(digest(doc[key]),key);
  requireField(doc.seed===null,'seed');
  requireField(object(doc.options),'options');
  for(const key of ['compact','strict'])requireField(typeof doc.options[key]==='boolean','options.'+key);
  requireField(doc.options.watch===null||object(doc.options.watch),'options.watch');
  requireField(object(doc.files),'files');
  for(const [key,value] of Object.entries(doc.files))requireField(digest(value),'files.'+key);
  requireField(object(doc.parameters),'parameters');
  for(const [key,value] of Object.entries(doc.parameters)){
    requireField(object(value)&&Number.isFinite(value.value)&&typeof value.unit==='string'&&value.unit.length>0,
      'parameters.'+key);
  }
  return doc;
}

async function makeCalculationPassport(build,input,parameters){
  const files=Object.create(null);
  for(const name of Object.keys(input.files).sort())files[name]=await passportSHA(input.files[name]);
  const manifest={format:'VLSI.calculation/1',application:build.version,model:'ICECREM 4.3 / VLSI Studio',
    engineSHA256:build.engineSHA256,sourceSHA256:await passportSHA(input.source),seed:null,
    options:{compact:input.compact,strict:input.strict,watch:input.watch},parameters,files};
  return passportValidate({...manifest,id:await passportSHA(passportCanonical(manifest))});
}

async function readCalculationPassport(text){
  const doc=passportValidate(JSON.parse(text));
  const {id,...fields}=doc;
  if(id!==await passportSHA(passportCanonical(fields)))throw Error('id');
  return doc;
}

function passportDifferences(before,after){
  const rows=[];
  for(const key of ['application','model','engineSHA256','sourceSHA256','seed','options','parameters','files']){
    const a=before[key],b=after[key];
    if(a&&b&&typeof a==='object'&&typeof b==='object'){
      for(const field of [...new Set([...Object.keys(a),...Object.keys(b)])].sort()){
        if(passportCanonical(a[field])!==passportCanonical(b[field]))rows.push([key+'.'+field,a[field],b[field]]);
      }
    }else if(a!==b)rows.push([key,a,b]);
  }
  return rows;
}

if(typeof module!=='undefined')module.exports={makeCalculationPassport,passportCanonical,passportSHA,
  readCalculationPassport,passportDifferences};
