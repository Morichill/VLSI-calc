'use strict';
// Only small, language-independent bookmarks belong in project files.
function readNavigation(raw={}){
 const index=v=>Number.isSafeInteger(v)&&v>=0&&v<1e7;
 const page=v=>v==='all'||(typeof v==='string'&&/^\d{1,7}$/.test(v));
 const nav={errors:[]};
 if(!raw)return nav;
 if(page(raw.page))nav.page=raw.page;
 if(page(raw.previous))nav.previous=raw.previous;
 const b=raw.point;
 if(index(b?.line)&&index(b.limit)&&b.limit>b.line&&typeof b.label==='string')
   nav.point={line:b.line,limit:b.limit,label:b.label.slice(0,256),out:b.out===true};
 if(raw.stopped===true)nav.stopped=true;
 if(index(raw.until))nav.until=raw.until;
 const w=raw.watch;
 if(index(w?.node)&&w.node>0&&w.node<=400&&['B','P','Sb','As','Ga','Al'].includes(w.element)&&
    (w.threshold===null||Number.isFinite(w.threshold)&&w.threshold>=0))
   nav.watch={node:w.node,element:w.element,threshold:w.threshold};
 if(Array.isArray(raw.errors))nav.errors=raw.errors.slice(-16).filter(e=>index(e?.line)&&
   ['error','origin','source'].every(k=>typeof e[k]==='string')).map(e=>({
    line:e.line,error:e.error.slice(0,512),origin:e.origin.slice(0,512),source:e.source.slice(0,512)}));
 if(index(raw.cursor)&&raw.cursor<nav.errors.length)nav.cursor=raw.cursor;
 return nav;
}
function navigation(){return recState().nav??=readNavigation()}
function navLog(code){
 recLog(code,!!recording,!!recording,recording?.join('\n').length||0);
}
function invalidateNavigation(){
 const nav=navigation();
 delete nav.point;delete nav.until;delete nav.watch;delete nav.page;delete nav.previous;delete nav.stopped;
}
function plotChange(){
 const nav=navigation(),next=$('stage').value;
 nav.previous=nav.page??(result?.plots.length>1?'all':'0');
 nav.page=next;
 navLog('PLOT_PAGE');
}
function plotKeys(e){
 const list=e.currentTarget;
 if(!['PageDown','PageUp','Escape'].includes(e.key)||!result)return;
 const index=e.key==='Escape'?[...list.options].findIndex(o=>o.value===navigation().previous):
    list.selectedIndex+(e.key==='PageDown'?1:-1);
 e.preventDefault();
 if(index<0||index>=list.options.length||index===list.selectedIndex)return;
 list.selectedIndex=index;list.onchange();
}
function rememberRun(until,stop,watch){
 const nav=navigation();
 if(nav.stopped)navLog('RESTART');
 nav.stopped=false;nav.until=until;nav.watch=watch;
 if(stop&&stop!==nav.point)navLog(nav.point&&stop.line<nav.point.line?'BREAK_BACK':'BREAK_SET');
 nav.point=stop;
}
function interruptRun(){
 if(!worker)return;
 if(docs[active].trace)docs[active].trace.reason=tr('stop');
 cancel();
 navigation().stopped=true;
 navLog('INTERRUPT');
 statusText();refreshProgress();draw();
}
function restoreRun(){
 const nav=navigation();
 if(nav.stopped){
  lastOrigin=liveStep=debugStop=result=null;lastError='';runUntil=null;
  statusText();stages();draw();return;
 }
 run(null,nav.until??null,nav.point??null,nav.watch??null);
}
function saveRunError(){
 if(!lastError)return;
 const line=lastOrigin?.rootLine||Number(lastError.split('|')[0])||0;
 const item={error:lastError.slice(0,512),line,origin:lastOrigin?(originLabel(lastOrigin)+'\n'+lastOrigin.text).slice(0,512):'',
   source:($('editor').value.split('\n')[line-1]||'').slice(0,512)};
 const entries=navigation().errors;
 if(Object.keys(item).every(k=>entries.at(-1)?.[k]===item[k]))return;
 delete navigation().cursor;
 entries.push(item);if(entries.length>16)entries.shift();
 navLog(lastError.endsWith('|LIMIT|STEPS 1000')?'STEPS_LIMIT':'RUN_ERROR');
}
function errorMessage(error){
 const [l,key,info,reason]=error.split('|');
 if(!key)return error;
 const title=tr(key==='FILE'?'fileError':key==='GRID'?'gridError':key);
 const solver=key==='MODEL'&&info==='OXIDI'&&
   ['negativeSolution','oxideNoGrowth','siliconConsumed','oxidationTemperature','invalidOxidationStep'].includes(reason);
 const overdetermined=key==='VALUE'&&reason==='oxidationPair';
 const detail=solver||overdetermined?tr(reason):'';
 return [tr('line')+' '+l,title,info,detail].filter(Boolean).join(' · ');
}
function errorHistory(latest=false){
 const list=navigation().errors;
 if(!list.length)return dialog(tr('errorsBack'),esc(tr('noIssues')));
 let i=latest===true?list.length-1:navigation().cursor??list.length-1;
 function show(){
  navigation().cursor=i;
  const e=list[i],lines=sourceLines(),match=s=>s===e.source&&!!s;
  let line=e.line-1;
  if(!match(lines[line])){
   line=lines.findIndex(match);
   if(line!==lines.findLastIndex(match))line=-1;
  }
  const context=e.origin.endsWith('\n'+e.source)?e.origin:[e.origin,e.source].filter(Boolean).join('\n');
  dialog(tr('errorsBack'),'<div class="actions"><button id="olderError">← '+tr('olderError')+'</button>'+
    (i+1)+' / '+list.length+'<button id="newerError">'+tr('newerError')+' →</button></div><p>'+
    esc(errorMessage(e.error))+'</p><pre id="errorSource">'+esc(context)+'</pre>'+
    btn('goError','fix')+(line<0?'<p>'+tr('staleError')+'</p>':''));
  $('olderError').disabled=!i;$('newerError').disabled=i===list.length-1;
  $('olderError').onclick=()=>{i--;navLog('ERROR_BACK');show()};
  $('newerError').onclick=()=>{i++;navLog('ERROR_NEXT');show()};
  if(i===list.length-1&&lastError===e.error)bindLimit(e);
  $('goError').disabled=line<0;
  $('goError').onclick=()=>{
   $('dialog').close();switchView('code');
   const token=e.error.split('|')[2]?.split(' ')[0]||'',issue=findIssues().find(v=>v.line===line);
   if(issue)jumpToken(line,issue.start,issue.length);
   else jumpToken(line,Math.max(0,e.source.toUpperCase().indexOf(token.toUpperCase())),token.length||e.source.length);
   navLog('ERROR_GO');
  };
 }
 show();
}
function navigationReport(){
 return '<details id="navProof"><summary>Win386 · PLOTWNDPROC / StepTo_ / CancelTest_ / ERRTXTDLGPROC / DATA</summary><p>'+
 labText('Обе клавиши передают WM_COMMAND 16. Перелистывание и журнал ошибок добавлены в Studio.|Both keys send WM_COMMAND 16. Paging and error history are Studio extensions.|两个键都发送 WM_COMMAND 16。翻页和错误历史由 Studio 提供。')+
 '</p><pre style="white-space:pre-wrap">'+esc(JSON.stringify(navigationReference,null,2))+'</pre></details>';
}
