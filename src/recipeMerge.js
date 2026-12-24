'use strict';

const recipeFields=typeof module==='undefined'?iceFields:require('./recipeFields');
const recipePath=typeof module==='undefined'?iceKey:require('./paths').iceKey;
const recipeCanonical=typeof module==='undefined'?passportCanonical:require('./calculationPassport').passportCanonical;
const recipeHash=typeof module==='undefined'?passportSHA:require('./calculationPassport').passportSHA;
const sameRecipeValue=(a,b)=>recipeCanonical(a)===recipeCanonical(b);

function readRecipeVersion(version,label='version'){
 const requireField=(ok,key)=>{if(!ok)throw Error(label+'.'+key)};
 const id=value=>typeof value==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(value);
 requireField(version&&typeof version==='object','object');
 requireField(id(version.id),'id');
 requireField(version.parent===null||id(version.parent),'parent');
 requireField(Array.isArray(version.operations)&&version.operations.length<=1000,'operations');
 const seen=new Set();
 for(const [i,op] of version.operations.entries()){
  requireField(id(op?.id)&&!seen.has(op.id),'operations.'+i+'.id');
  requireField(typeof op.text==='string'&&op.text.trim().length>0,'operations.'+i+'.text');
  seen.add(op.id);
 }
 requireField(version.files&&typeof version.files==='object'&&!Array.isArray(version.files),'files');
 for(const [name,text] of Object.entries(version.files)){
  requireField(name&&recipePath(name)===name&&typeof text==='string','files.'+name);
 }
 return {id:version.id,parent:version.parent,operations:version.operations.map(({id,text})=>({id,text})),files:version.files};
}

function readRecipeBranches(doc){
 if(doc?.format!=='VLSI.recipe-branches/1')throw Error('format');
 const base=readRecipeVersion(doc.base,'base'),left=readRecipeVersion(doc.left,'left'),
  right=readRecipeVersion(doc.right,'right');
 if(left.parent!==base.id)throw Error('left.parent');
 if(right.parent!==base.id)throw Error('right.parent');
 if(new Set([base.id,left.id,right.id]).size!==3)throw Error('id');
 return {format:doc.format,base,left,right};
}

function mergeRecipeBranches(doc,choices={}){
 const {base,left,right}=readRecipeBranches(doc),conflicts=[],decisions=[];
 function choose(key,a,b,c){
  if(sameRecipeValue(b,c)||sameRecipeValue(a,c))return b;
  if(sameRecipeValue(a,b))return c;
  const choice=Object.hasOwn(choices,key)?choices[key]:null;
  const issue={key,base:a,left:b,right:c};
  decisions.push(issue);
  if(!['left','right'].includes(choice))conflicts.push(issue);
  return choice==='right'?c:b;
 }
 function parameterMerge(id,a,b,c){
  if([a,b,c].some(x=>x===undefined)||sameRecipeValue(a,b)||sameRecipeValue(a,c)||sameRecipeValue(b,c)){
   return choose(id,a,b,c);
  }
  const texts=[a,b,c],lists=texts.map(recipeFields);
  // Only merge values when the command, comments, whitespace and field
  // layout agree. A structural edit remains visible as an operation conflict.
  const layout=(text,list)=>list.reduceRight((s,f)=>s.slice(0,f.start)+'\0'+s.slice(f.end),text);
  const shape=layout(a,lists[0]);
  if(!lists[0].length||new Set(lists[0].map(f=>f.key)).size!==lists[0].length||
     !texts.every((text,i)=>layout(text,lists[i])===shape))return choose(id,a,b,c);
  return lists[0].reduceRight((text,f,i)=>{
   const values=lists.map((list,j)=>texts[j].slice(list[i].start,list[i].end));
   return text.slice(0,f.start)+choose(id+':'+f.key,...values)+text.slice(f.end);
  },a);
 }
 const maps=[base,left,right].map(v=>new Map(v.operations.map(op=>[op.id,op.text])));
 const combined=new Map();
 for(const id of new Set(maps.flatMap(m=>[...m.keys()]))){
  const merged=parameterMerge(id,...maps.map(m=>m.get(id)));
  if(merged!==undefined)combined.set(id,merged);
 }
 const orders=[base,left,right].map(v=>v.operations.map(op=>op.id).filter(id=>combined.has(id)));
 const order=choose('$order',...orders);
 const operations=[...new Set([...order,...combined.keys()])].map(id=>({id,text:combined.get(id)}));
 const files=Object.create(null);
 for(const name of new Set([base,left,right].flatMap(v=>Object.keys(v.files)))){
  const value=choose('file:'+name,...[base,left,right].map(v=>Object.hasOwn(v.files,name)?v.files[name]:undefined));
  if(value!==undefined)files[name]=value;
 }
 return {operations,files,conflicts,decisions};
}

async function makeRecipePatch(doc,choices){
 const {base}=readRecipeBranches(doc),merged=mergeRecipeBranches(doc,choices);
 if(merged.conflicts.length)throw Error('conflicts');
 const previous=new Map(base.operations.map(op=>[op.id,op.text]));
 const edited=new Map(merged.operations.map(op=>[op.id,op.text]));
 const delta=(old,next)=>Object.fromEntries([...new Set([...old.keys(),...next.keys()])]
  .filter(key=>old.get(key)!==next.get(key)).map(key=>[key,next.get(key)??null]));
 return {format:'VLSI.recipe-patch/1',baseId:base.id,baseSHA256:await recipeHash(recipeCanonical(base)),
  operations:delta(previous,edited),order:[...edited.keys()],
  files:delta(new Map(Object.entries(base.files)),new Map(Object.entries(merged.files)))};
}

async function applyRecipePatch(version,patch){
 const base=readRecipeVersion(version,'base');
 if(patch?.format!=='VLSI.recipe-patch/1')throw Error('format');
 if(patch.baseId!==base.id||patch.baseSHA256!==await recipeHash(recipeCanonical(base)))throw Error('baseSHA256');
 const apply=(old,edits)=>{
  if(!edits||typeof edits!=='object'||Array.isArray(edits))throw Error('edits');
  for(const [key,value] of Object.entries(edits)){
   if(value===null)old.delete(key);
   else if(typeof value==='string')old.set(key,value);
   else throw Error('edits.'+key);
  }
  return old;
 };
 const next=apply(new Map(base.operations.map(op=>[op.id,op.text])),patch.operations);
 if(!Array.isArray(patch.order)||patch.order.length!==next.size||new Set(patch.order).size!==next.size||
    patch.order.some(id=>!next.has(id)))throw Error('order');
 const files=Object.fromEntries(apply(new Map(Object.entries(base.files)),patch.files));
 const operations=patch.order.map(id=>({id,text:next.get(id)}));
 const checked=readRecipeVersion({id:'merged',parent:base.id,operations,files});
 return {source:checked.operations.map(op=>op.text).join('\n'),files:checked.files};
}

if(typeof module!=='undefined')module.exports={readRecipeBranches,mergeRecipeBranches,makeRecipePatch,applyRecipePatch};
