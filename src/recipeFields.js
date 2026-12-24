'use strict';
function iceFields(raw){
  const fields=[];
  for(const m of raw.matchAll(/^[ \t]*[#!*].*$|"[^"\n]*"|([\w/-]+)([ \t]*=[ \t]*)("[^"\n]*"|[^\s"]+)/gm)){
    if(!m[1])continue;
    const start=m.index+m[1].length+m[2].length,quoted=m[3].startsWith('"');
    fields.push({key:m[1].toUpperCase(),index:m.index,start,end:start+m[3].length,quoted,value:quoted?m[3].slice(1,-1):m[3]});
  }
  return fields;
}
if(typeof module!=='undefined')module.exports=iceFields;
