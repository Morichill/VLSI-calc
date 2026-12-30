'use strict';

const reliabilityInput=(()=>{
 function check(condition,field){
  if(!condition)throw new RangeError(field);
 }
 function id(value,field){
  check(typeof value==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,47}$/.test(value),field);
  return value;
 }
 function uniqueId(value,seen,field){
  id(value,field);
  check(!seen.has(value),field);
  seen.add(value);
  return value;
 }
 function list(value,min,max,field){
  check(Array.isArray(value)&&value.length>=min&&value.length<=max,field);
  return value;
 }
 function number(value,min,max,field){
  check(Number.isFinite(value)&&value>=min&&value<=max,field);
  return value;
 }
 function duration(value,unit,field){
  check(Number.isFinite(value)&&value>0&&value<=1e12&&(unit!=='cycles'||Number.isInteger(value)),field);
  return value;
 }
 function source(value,path='source'){
  id(value?.id,path+'.id');
  check(Number.isSafeInteger(value.revision)&&value.revision>0,path+'.revision');
  return {id:value.id,revision:value.revision};
 }
 function read(raw,format,resultFormat,resultKey='conditions',maxBytes=48000){
  check(typeof raw==='string'&&new TextEncoder().encode(raw).length<=maxBytes,'size');
  let input;
  try{input=JSON.parse(raw.replace(/^\uFEFF/,''))}catch{throw new RangeError('JSON')}
  if(input?.format===resultFormat)input=input[resultKey];
  check(input?.format===format,'format');
  return input;
 }
 function readReport(raw,format,resultFormat,maxBytes){
  const input=read(raw,format,resultFormat,'conditions',maxBytes);
  check(new TextEncoder().encode(JSON.stringify(input)).length<=48000,'size');
  return input;
 }
 return {check,id,uniqueId,list,number,duration,source,read,readReport};
})();
if(typeof module!=='undefined')module.exports=reliabilityInput;
