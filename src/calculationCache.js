'use strict';

const cacheCanonical=typeof module==='undefined'?passportCanonical:require('./calculationPassport').passportCanonical;
const cacheHash=typeof module==='undefined'?passportSHA:require('./calculationPassport').passportSHA;

function calculationCacheSignature(model,inputs,grid,accuracy){
 const check=(ok,name)=>{if(!ok)throw Error(name)};
 check(typeof model==='string'&&/^[a-f0-9]{64}$/.test(model),'model');
 check(typeof inputs?.source==='string','inputs.source');
 check(inputs.files&&typeof inputs.files==='object'&&!Array.isArray(inputs.files)&&
   Object.values(inputs.files).every(value=>typeof value==='string'),'inputs.files');
 check(Array.isArray(grid)&&grid.every(value=>typeof value==='string'),'grid');
 check(typeof accuracy?.strict==='boolean','accuracy.strict');
 check([2048,50000].includes(accuracy.frameLimit),'accuracy.frameLimit');
 return {model,inputs:cacheCanonical(inputs),grid:cacheCanonical(grid),accuracy:cacheCanonical(accuracy)};
}

function cacheDifference(previous,next){
 if(!previous)return 'empty';
 for(const key of ['model','grid','accuracy','inputs'])if(previous[key]!==next[key])return key;
 return 'same';
}

// A conservative memory budget rather than serialization of an arbitrarily
// large result. A hit returns an independent copy of the saved result.
function cacheFits(root,limit){
 const seen=new Set();
 function measure(value){
  if(typeof value==='string')limit-=32+2*value.length;
  else if(value===null||typeof value!=='object')limit-=16;
  else if(!seen.has(value)){
   seen.add(value);
   if(ArrayBuffer.isView(value))limit-=64+value.byteLength;
   else if(value instanceof ArrayBuffer)limit-=48+value.byteLength;
   else if(Array.isArray(value)){
    limit-=48+8*value.length;
    for(const child of value){if(limit<0)break;measure(child)}
   }else{
    limit-=64;
    for(const key in value){
     if(!Object.hasOwn(value,key))continue;
     limit-=32+2*key.length;
     if(limit<0)break;
     measure(value[key]);
    }
   }
  }
 }
 measure(root);
 return limit>=0;
}

function readCalculationCacheLog(text){
 return text.trim().split(/\r?\n/).map(line=>{
  const row=JSON.parse(line);
  if(row.format!=='VLSI.cache/1'||!['hit','miss','bypass','error'].includes(row.status)||
     typeof row.reason!=='string'||(row.signature!==null&&
     !['model','inputs','grid','accuracy'].every(key=>typeof row.signature?.[key]==='string'&&
       /^[a-f0-9]{64}$/.test(row.signature[key])))||
     (row.oxide!==null&&(!Number.isFinite(row.oxide?.value)||row.oxide.unit!=='µm')))throw Error('cache journal');
  return row;
 });
}

if(typeof module!=='undefined')module.exports={calculationCacheSignature,cacheDifference,cacheFits,readCalculationCacheLog};
