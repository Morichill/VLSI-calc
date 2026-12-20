'use strict';
async function replayHash(s){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));
 return Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');
}
function replayDifference(expected,actual,path='result'){
 if(expected===actual)return null;
 if(!expected||!actual||typeof expected!=='object'||typeof actual!=='object'||Array.isArray(expected)!==Array.isArray(actual))
  return {path,expected,actual};
 for(const k of new Set([...Object.keys(expected),...Object.keys(actual)])){
  const where=path+(Array.isArray(expected)?'['+k+']':'.'+k);
  if(!Object.hasOwn(expected,k)||!Object.hasOwn(actual,k))return {path:where,missing:true};
  const diff=replayDifference(expected[k],actual[k],where);if(diff)return diff;
 }
 return null;
}
function replayRun(data,signal){
 return new Promise((resolve,reject)=>{
  const url=URL.createObjectURL(new Blob([$('worker').textContent],{type:'text/javascript'}));
  const w=new Worker(url);URL.revokeObjectURL(url);
  const done=(error,result)=>{clearTimeout(timer);w.terminate();error?reject(Error(error)):resolve(result)};
  const timer=setTimeout(()=>done('Timeout'),180000);
  signal.addEventListener('abort',()=>done('Stop'),{once:true});
  w.onerror=e=>done(e.message);
  w.onmessage=({data})=>{if(data.error||data.result)done(data.error,data.result)};
  w.postMessage([data.source,data.files,null,null,data.legacy,data.stamp]);
 });
}
async function replayEnvironment(){
 return {version:'VLSI Studio 0.28.0',solver:'ICECREM 4.3',core:await replayHash($('worker').textContent),
  constants:await replayHash(JSON.stringify([impGrid,oxidationRef,thermalRef,epiRef])),
  platform:window.studioDesktop?.platform||navigator.userAgentData?.platform||'browser',
  arch:window.studioDesktop?.architecture||'?',lang:['ru','en','zh'][lang]};
}
async function replayDigest(input){
 const hashes={source:await replayHash(input.source),settings:await replayHash(JSON.stringify([input.legacy,input.seeds,input.stamp]))};
 for(const k of Object.keys(input.files).sort())hashes['files/'+k]=await replayHash(input.files[k]);
 return hashes;
}
courseLab({name:'replayLab',title:'Архив опыта|Reproduction archive|复现实验',
 hint:'Архив содержит активный маршрут и его входные файлы. При открытии они проверяются и исполняются в отдельном процессе без замены проекта. Хеши проверяют целостность, подписи нет.|Archive includes active recipe and inputs. Opening verifies and replays in an isolated worker without replacing the project. Integrity hashes only, no signature.|保存当前工艺和输入。打开后验证并在独立线程中运行，不替换项目。仅校验完整性，无签名。',
 fields:[courseField('environment','Среда|Environment|环境',[['compare','Сравнить|Compare|比较'],['strict','Требовать совпадения|Require match|要求一致']])],
 run({environment}){
  const source=draftSource(),deps=flattenDeps(iceDependencies(source,files)).filter(d=>!d.generated);
  return {environment,rows:[{file:'main.ice',length:source.length},...deps.map(v=>({file:v.key,length:files[v.key]?.length??null}))]};
 },
 view:r=>rsTable(r.rows),
 setup({id}){
  const root=$('sheetRoot'),report=document.createElement('pre');report.style.whiteSpace='pre-wrap';report.id='replayStatus';root.append(report);
  const file=document.createElement('input');file.type='file';file.accept='.json';file.id='replayFile';root.append(file);
  let ctrl,log;
  const save=courseLink('replaySave','Создать архив ↓|Create archive ↓|创建归档 ↓',()=>work());
  const protocol=courseLink('replayLog','Протокол ↓|Report ↓|报告 ↓',()=>download('verification.json',JSON.stringify(log,null,2),'application/json'));
  protocol.disabled=true;
  const cancel=courseLink('replayStop','Стоп|Stop|停止',()=>ctrl?.abort());cancel.disabled=true;
  root.addEventListener('input',e=>{if(e.target===file)e.stopPropagation();else if(!ctrl){report.textContent='';protocol.disabled=true}});
  const watcher=new MutationObserver(()=>{if(!root.isConnected||!$('dialog').open){ctrl?.abort();watcher.disconnect()}});
  watcher.observe($('dialog'),{subtree:true,childList:true,attributes:true,attributeFilter:['open']});
  file.onchange=()=>{if(file.files[0])work(file.files[0])};
  async function work(f){
   if(ctrl)return;
   ctrl=new AbortController();
   save.disabled=file.disabled=protocol.disabled=$(id('environment')).disabled=true;cancel.disabled=false;
   log={match:false};report.textContent='…';
   try{
    const environment=await replayEnvironment();
    let archive;
    if(f){
     labCheck(f.size<=64*1024*1024,'64 MiB');
     archive=JSON.parse(await f.text());
     labCheck(archive.format==='VLSI.replay/1'&&typeof archive.input?.source==='string'&&typeof archive.input.legacy==='boolean','VLSI.replay/1');
     const {input}=archive;validFS(input.files);labCheck(Array.isArray(input.stamp)&&input.stamp.length===6&&input.stamp.every(Number.isInteger));
     log.environment=replayDifference(archive.environment,environment,'environment');
     log.integrity=replayDifference(archive.hashes,await replayDigest(input),'hashes');
     if(log.integrity||log.environment&&$(id('environment')).value==='strict')return;
    }else{
     const source=draftSource(),deps=flattenDeps(iceDependencies(source,files)).filter(d=>!d.generated);
     labCheck(deps.every(v=>!v.missing&&!v.cycle),'MACRO / FILE');
     const d=new Date(),stamp=[d.getFullYear(),d.getMonth(),d.getDate(),d.getHours(),d.getMinutes(),d.getSeconds()];
     const input={source,stamp,files:Object.fromEntries(deps.map(v=>[v.key,files[v.key]])),legacy:!!strictICE,seeds:{...docs[active].seeds}};
     archive={format:'VLSI.replay/1',environment,input,hashes:await replayDigest(input)};
    }
    ctrl.signal.throwIfAborted();
    const output=JSON.parse(JSON.stringify(await replayRun(archive.input,ctrl.signal)));
    if(f){
     log.difference=replayDifference(archive.output,output);
     log.match=!log.difference;
    }else{
     archive.output=output;
     archive.outputHash=await replayHash(JSON.stringify(output));
     const text=JSON.stringify(archive);
     labCheck(new Blob([text]).size<=64*1024*1024,'64 MiB');
     download('experiment.replay.json',text,'application/json');log.match=true;
    }
    log.outputHash=await replayHash(JSON.stringify(output))===archive.outputHash;
    log.match&&=log.outputHash;
   }catch(e){log.error=e.message}
   finally{
    ctrl=null;report.textContent=JSON.stringify(log,null,2);cancel.disabled=true;
    save.disabled=file.disabled=protocol.disabled=false;
    if(root.isConnected)$(id('environment')).disabled=false;
    file.value='';
   }
  }
 }
});
