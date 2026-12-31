'use strict';

const iceLibraryLimit=2000000;
function iceLibraryPath(path,check,field){
 check(typeof path==='string'&&path.length>0&&path.length<=180,field);
 const slash=path.normalize('NFC').replaceAll('\\','/');
 const segments=slash.split('/');
 for(const segment of segments){
  check(segment&&segment!=='.'&&segment!=='..'&&!/[<>:"|?*\x00-\x1f]/.test(segment)&&
   !/^ |[ .]$/.test(segment)&&!/^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i.test(segment),field);
 }
 return segments.join('/');
}

async function planIceLibrary(raw,signal){
 const {iceAuditInput:read,iceAuditReport:report}=typeof module==='undefined'?
  {iceAuditInput,iceAuditReport}:require('./iceAudit');
 const {check,list}=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const hash=typeof module==='undefined'?passportSHA:require('./calculationPassport').passportSHA;
 const dependencies=typeof module==='undefined'?iceDependencies:require('./paths').iceDependencies;
 const packet=read(raw,'library',iceLibraryLimit);
 check(new TextEncoder().encode(JSON.stringify(packet)).length<=640000,'size');
 const kind=['recipes','profiles','dependencies'];
 function canonical(path,field){return iceLibraryPath(path,check,field)}
 const conflicts=[],install=[],undo=[],seen=new Set(),destinationNames=new Map(),assets=new Map();
 async function parseAsset(item,path){
  signal?.throwIfAborted();
  const normalized=canonical(item?.path,path+'.path');
  check(kind.includes(item.kind),path+'.kind');
  check(typeof item.content==='string'&&item.content.length<=120000,path+'.content');
  if(item.sha256!==undefined)check(typeof item.sha256==='string'&&/^[0-9a-f]{64}$/.test(item.sha256),path+'.sha256');
  const digest=await hash(item.content);
  check(item.sha256===undefined||item.sha256===digest,path+'.sha256');
  return {path:normalized,kind:item.kind,content:item.content,sha256:digest};
 }
 const incoming=list(packet.incoming,1,100,'incoming'),installed=list(packet.installed,0,100,'installed');
 const choices=packet.choices;
 check(choices&&typeof choices==='object'&&!Array.isArray(choices),'choices');
 for(const [i,item] of installed.entries()){
  const data=await parseAsset(item,'installed['+i+']'),key=data.path.toLowerCase();
  check(!destinationNames.has(key),'installed['+i+'].path');
  destinationNames.set(key,data);
 }
 for(const [i,item] of incoming.entries()){
  const data=await parseAsset(item,'incoming['+i+']'),key=data.path.toLowerCase();
  check(!seen.has(key),'incoming['+i+'].path');
  seen.add(key);assets.set(key,data);
 }
 const safeChoices=Object.create(null),targets=new Set(destinationNames.keys());
 for(const [name,value] of Object.entries(choices)){
  const key=canonical(name,'choices.path').toLowerCase();
  check(!Object.hasOwn(safeChoices,key)&&seen.has(key)&&destinationNames.has(key),'choices.path');
  check(['keep-both','replace','skip'].includes(value?.action),'choices.action');
  safeChoices[key]={action:value.action};
  if(value.action==='keep-both'){
   const rename=canonical(value.rename,'choices.rename'),renamedKey=rename.toLowerCase();
   check(!targets.has(renamedKey)&&!seen.has(renamedKey),'choices.rename');
   targets.add(renamedKey);safeChoices[key].rename=rename;
  }
 }
 const transfers=[],after=new Map(destinationNames);
 for(const [key,input] of assets){
  const existing=destinationNames.get(key),choice=safeChoices[key];
  const same=existing?.sha256===input.sha256&&existing.kind===input.kind;
  const base={source:input.path,sourceSHA256:input.sha256,previousSHA256:existing?.sha256??null,kind:input.kind};
  if(existing&&!same)conflicts.push({...base,action:choice?.action??'review'});
  if(existing&&(!choice||choice.action==='skip'||same)){
   transfers.push({...base,destination:existing.path,action:same?'identical':choice?.action??'review'});
   continue;
  }
  const action=existing?choice.action:'copy';
  const destination=choice?.rename??existing?.path??input.path;
  const entry={path:destination,kind:input.kind,sha256:input.sha256,content:input.content};
  transfers.push({...base,destination,action});
  install.push(entry);after.set(destination.toLowerCase(),entry);
  undo.unshift(action==='replace'?{action:'restore',...existing,replaceSHA256:entry.sha256}:
   {action:'remove',path:destination,sha256:entry.sha256});
 }
 const prefixes=new Set(after.keys());
 for(const key of prefixes){
  const segments=key.split('/');
  for(let i=1;i<segments.length;i++)check(!prefixes.has(segments.slice(0,i).join('/')),'destination.path-conflict');
 }
 const links=[];
 const byPath=Object.create(null);
 for(const [key,asset] of after)byPath[key]=asset.content;
 for(const asset of install){
  if(asset.kind!=='recipes')continue;
  const folder=asset.path.toLowerCase().split('/').slice(0,-1).join('/');
  const local=Object.assign(Object.create(null),byPath);
  for(const [key,other] of after)if(folder&&key.startsWith(folder+'/'))local[key.slice(folder.length+1)]=other.content;
  const inspect=(nodes,from)=>{
   for(const node of nodes){
    if(node.cycle||node.missing)links.push({recipe:from,reference:node.key,line:node.line+1,
     reason:node.cycle?'cycle':'missing'});
    inspect(node.children,node.key);
   }
  };
  inspect(dependencies(asset.content,local),asset.path);
 }
 return report('library',{format:packet.format,incoming:Array.from(assets.values()),
  installed:Array.from(destinationNames.values()),choices:safeChoices},{transfers,conflicts,links,install,undo,
  ready:!conflicts.some(row=>row.action==='review')&&!links.length});
}

if(typeof module!=='undefined')module.exports={planIceLibrary,iceLibraryPath};
