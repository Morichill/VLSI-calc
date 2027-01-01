'use strict';
function iceFields(raw,{continuation=false}={}){
  const fields=[];
  const command=continuation?-1:raw.search(/\S/);
  for(const m of raw.matchAll(/^[ \t]*[#!*].*$|"[^"\n]*"|(?<![\w/-])([\w/-]+)([ \t]*=[ \t]*|[ \t]+(?="))("[^"\n]*"|[^\s"]+)/gm)){
    if(!m[1])continue;
    // GRID "note" is a command argument. In TITLE TITLE "old lot" the
    // second TITLE is a field, including when it starts a continued row.
    const implicit=!m[2].includes('=');
    if(implicit&&m.index===command)continue;
    const start=m.index+m[1].length+m[2].length,quoted=m[3].startsWith('"');
    fields.push({key:m[1].toUpperCase(),index:m.index,start,end:start+m[3].length,quoted,implicit,value:quoted?m[3].slice(1,-1):m[3]});
  }
  return fields;
}
iceFields.continues=line=>/^\s*[\w/-]+(?:[ \t]*=|[ \t]+")/.test(line)&&!/^\s*COMMENT[ \t]+"/i.test(line);
if(typeof module!=='undefined')module.exports=iceFields;
