'use strict';
// Keys are virtual paths relative to a recipe. Never access the host filesystem.
function icePath(path){
  const parts=[];
  for(const piece of String(path).replaceAll('\\','/').toLowerCase().split('/')){
    if(!piece||piece==='.')continue;
    if(piece==='..'&&parts.length&&parts.at(-1)!=='..')parts.pop();
    else parts.push(piece);
  }
  return parts.join('/');
}
function iceKey(path){
  // Legacy drive-qualified paths are matched against explicitly supplied local files.
  return icePath(/^(?:\w:|[\\/])/.test(path)?path.replace(/^.*[\\/]/,''):path);
}
function iceDependencies(text,fs,stack=[],created=new Set(),budget={remaining:500}){
  const nodes=[];
  let cmd,block,line;
  function emit(){
    if(!cmd||cmd==='COMMENT')return;
    const fields=Object.fromEntries([...block.matchAll(/([\w/-]+)\s*=\s*(?:"([^"]*)"|(\S+))/g)].map(m=>[m[1].toUpperCase(),m[2]??m[3]]));
    const input=cmd==='PARAMS'?fields.REFFIL:cmd==='STAT-R'||cmd==='MACRO'||(/^load:/i.test(fields.MODE)&&['DATA','STAT-R/W'].includes(cmd))?fields.FILE:null;
    if(fields.FILE&&(cmd==='STAT-W'||/^save:/i.test(fields.MODE)))created.add(iceKey(fields.FILE));
    if(!input)return;
    const key=iceKey(input),cycle=stack.includes(key)||stack.length>=16;
    const generated=created.has(key)&&cmd!=='MACRO',missing=!generated&&!Object.hasOwn(fs,key);
    const nested=cmd==='MACRO'&&!cycle&&!missing;
    if(nested&&budget.remaining--<=0){nodes.push({key,line,cmd,missing,cycle:true,generated,children:[]});return}
    const children=nested?iceDependencies(fs[key],fs,[...stack,key],created,budget):[];
    nodes.push({key,line,cmd,missing,cycle,generated,children});
  }
  for(const [i,row] of text.split(/\r?\n/).entries()){
    if(budget.remaining<0)return nodes;
    const s=row.trim();
    if(!s||/^[#!*]/.test(s))continue;
    if(/^[\w/-]+\s*=/.test(s)){block+=' '+s;continue}
    emit();cmd=s.split(/\s/)[0].toUpperCase();line=i;block=s;
    if(cmd==='END')return nodes;
  }
  emit();return nodes;
}
if(typeof module!=='undefined')module.exports={icePath,iceKey,iceDependencies};
