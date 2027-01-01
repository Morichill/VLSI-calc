'use strict';

// Keep the v1 JSON on disk. Quote long profiles in pieces, never splitting a
// UTF-16 pair across two independently encoded UTF-8 chunks.
function* projectSlices(text){
 let start=0;
 while(start<text.length){
  let end=Math.min(start+16384,text.length);
  if(end<text.length&&/[\uD800-\uDBFF]/.test(text[end-1]))end--;
  yield text.slice(start,end);
  start=end;
 }
}

function* projectString(value){
 if(typeof value!=='string')throw new TypeError('project.text');
 if(value.length<=16384){yield JSON.stringify(value);return}
 yield '"';
 for(const part of projectSlices(value))yield JSON.stringify(part).slice(1,-1);
 yield '"';
}

function* projectJsonParts(project){
 const {routes,...header}=project;
 yield JSON.stringify(header).slice(0,-1)+',"routes":[';
 for(const [index,route] of routes.entries()){
  yield index?',{':'{';
  let separator='';
  for(const [key,value] of Object.entries(route)){
   if(value===undefined)continue;
   yield separator+JSON.stringify(key)+':';
   separator=',';
   if(key==='files'){
    yield '{';
    let prefix='';
    for(const name of Object.keys(value)){
     yield prefix+JSON.stringify(name)+':';
     yield* projectString(value[name]);
     prefix=',';
    }
    yield '}';
   }else if(typeof value==='string')yield* projectString(value);
   else yield* projectSlices(JSON.stringify(value));
  }
  yield '}';
 }
 yield ']}';
}

function* projectChunks(project){
 let text='';
 for(const token of projectJsonParts(project)){
  if(text&&text.length+token.length>131072){
   yield {text};
   text='';
  }
  text+=token;
 }
 if(text)yield {text};
}

async function writeProjectData({project,desktop,signal,progress,committing,recentLimit=0}){
 // readSession and hydrate cannot restore a macro larger than this.
 for(const {macroDraft,session} of project.routes){
  for(const entry of [macroDraft,session?.partial,session?.preview,session?.draft?.text,session?.draft?.name]){
   if(entry?.length>8e6)throw RangeError('project.macroSize');
  }
 }
 const write=typeof module==='undefined'?writeExportChunks:require('./tabularExport').writeExportChunks;
 const stem=project.name.replace(/[\x00-\x1f<>:"/\\|?*]/g,'-').slice(0,148).trim()||'ICECREM';
 const name=stem+'.vlsi';
 // Drop the recent-project copy as soon as it exceeds the cache budget.
 let recent='';
 function* snapshot(){
  for(const chunk of projectChunks(project)){
   if(recent!==null)recent=recent.length+chunk.text.length<=recentLimit?recent+chunk.text:null;
   yield chunk;
  }
 }
 const limit=desktop?.beginTabularExport?64*1024*1024:Infinity;
 const result=await write({chunks:snapshot(),format:'vlsi',name,signal,progress,committing,desktop,
  type:'application/json;charset=utf-8',limit});
 return {...result,name,recent};
}

if(typeof module!=='undefined')module.exports={projectChunks,writeProjectData};
