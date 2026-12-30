'use strict';

const routeHistoryFormat='VLSI.route-history/1';
const routeHistoryDefaultBudget=Object.freeze({states:100,bytes:4*1024*1024});
const routeHistoryLimit=24*1024*1024;
const routeHistoryBytes=value=>new TextEncoder().encode(value).length;

function routeHistoryBudget(value=routeHistoryDefaultBudget){
 if(!Number.isInteger(value?.states)||value.states<2||value.states>100)throw new RangeError('budget.states');
 if(!Number.isInteger(value.bytes)||value.bytes<128||value.bytes>16*1024*1024)throw new RangeError('budget.bytes');
 return {states:value.states,bytes:value.bytes};
}

function compactRouteHistory(states,sizes,pointer,policy){
 let remaining=sizes.reduce((a,b)=>a+b,0),removed=0,end=states.length;
 while(end-removed>1&&(end-removed>policy.states||remaining>policy.bytes)){
  if(removed<pointer)remaining-=sizes[removed++];
  else remaining-=sizes[--end];
 }
 const removedRedo=states.length-end;
 if(removedRedo){states.splice(end);sizes.splice(end)}
 if(removed){states.splice(0,removed);sizes.splice(0,removed)}
 return {pointer:pointer-removed,removed,removedRedo,bytes:remaining};
}

function readRouteHistory(raw){
 if(typeof raw!=='string'||routeHistoryBytes(raw)>routeHistoryLimit)throw new RangeError('size');
 let p;
 try{p=JSON.parse(raw.replace(/^\uFEFF/,''))}catch{throw new RangeError('JSON')}
 if(p?.format!==routeHistoryFormat)throw new RangeError('format');
 if(p.budget===undefined)throw new RangeError('budget');
 const budget=routeHistoryBudget(p.budget);
 if(typeof p.name!=='string'||!p.name.trim()||p.name.length>160||/[\x00-\x1f]/.test(p.name))throw new RangeError('name');
 if(!Number.isSafeInteger(p.folded)||p.folded<0)throw new RangeError('folded');
 if(!Number.isSafeInteger(p.redoDiscarded)||p.redoDiscarded<0)throw new RangeError('redoDiscarded');
 if(!Array.isArray(p.states)||!p.states.length||p.states.length>budget.states)throw new RangeError('states');
 const sizes=p.states.map((value,i)=>{
  if(typeof value!=='string')throw new RangeError('states['+i+']');
  return routeHistoryBytes(value);
 });
 if(sizes.length>1&&sizes.reduce((a,b)=>a+b)>budget.bytes)throw new RangeError('states.budget');
 if(!Number.isInteger(p.pointer)||p.pointer<0||p.pointer>=sizes.length)throw new RangeError('pointer');
 if(!p.files||typeof p.files!=='object'||Array.isArray(p.files)||Object.values(p.files).some(v=>typeof v!=='string')){
  throw new RangeError('files');
 }
 return {format:routeHistoryFormat,name:p.name.trim(),budget,folded:p.folded,redoDiscarded:p.redoDiscarded,
  states:p.states,pointer:p.pointer,files:p.files};
}

if(typeof module!=='undefined')module.exports={routeHistoryBudget,routeHistoryBytes,compactRouteHistory,readRouteHistory};
