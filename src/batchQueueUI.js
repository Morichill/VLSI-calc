'use strict';

strings.batchQueue='Пакетная очередь|Batch queue|批处理队列';
const batchStorage='vlsi.batch.checkpoint.1';

function batchQueueDialog(){
 const t=labText,engine=calculationBuild.engineSHA256;
 const labels={
  queued:'Ожидает|Queued|排队',running:'Выполняется|Running|运行中',done:'Готово|Done|完成',
  failed:'Ошибка|Failed|失败',cancelled:'Отменено|Cancelled|已取消',blocked:'Заблокировано зависимостью|Blocked by dependency|依赖阻塞'
 };
 dialog(tr('batchQueue'),'<div id="batchPanel"><div class="actions"><button id="batchSeed">'+
  t('Взять текущий маршрут|Use current route|使用当前工艺')+'</button><label>'+
  t('Открыть очередь или контрольную точку|Open queue or checkpoint|打开队列或检查点')+
  ' <input id="batchFile" type="file" accept=".json"></label></div>'+
  '<textarea id="batchText" aria-label="JSON" rows="8" style="width:100%" spellcheck="false"></textarea>'+
  '<div class="actions"><button id="batchValidate">'+t('Проверить|Validate|校验')+'</button>'+
  '<button class="primary" id="batchRun">'+tr('run')+'</button><button id="batchPause">'+
  t('Пауза|Pause|暂停')+'</button><button id="batchCheckpoint">batch-checkpoint.json ↓</button>'+
  '<button id="batchResults">batch-results.jsonl ↓</button></div><p id="batchStatus" role="status"></p><div id="batchJobs"></div></div>');
 const panel=$('batchPanel'),box=$('batchText'),status=$('batchStatus'),list=$('batchJobs'),modal=$('dialog');
 const picker=$('batchFile'),progress=new Map(),cap=compactMode?1:2;
 let spec,queue,note='',ticket=0;
 const checkpoint=states=>JSON.stringify({format:batchCheckpointFormat,engine,spec,states});
 const incomplete=t('Загрузите очередь и проверьте входные данные.|Load and validate a queue.|加载并校验队列。');
 function render(){
  if(!panel.isConnected)return;
  for(const id of ['batchRun','batchCheckpoint','batchResults'])$(id).disabled=!queue;
  $('batchPause').disabled=!queue?.running;
  $('batchRun').disabled=!queue||queue.running;
  box.readOnly=!!queue?.running;picker.disabled=!!queue?.running;$('batchSeed').disabled=!!queue?.running;
  $('batchValidate').disabled=!!queue?.running;
  status.textContent=queue?t('Параллельных заданий|Parallel jobs|并行任务')+' · '+Math.min(cap,spec.parallel)+(note?' · '+note:''):note||incomplete;
  list.innerHTML=spec?spec.jobs.map(job=>{
   const v=queue.stateFor(job.id),percent=progress.get(job.id)??0;
   const info=v.state==='done'?(v.result.oxideUm===null?t('Без этапов PLOT|No PLOT stages|无 PLOT 阶段'):
    fmt(v.result.oxideUm,8)+' µm · '+v.result.stages+' PLOT'):v.error||'';
   const actions=['queued','running'].includes(v.state)?[['cancel',t('Отменить|Cancel|取消')]]:
    ['failed','cancelled'].includes(v.state)?[['retry',t('Повторить|Retry|重试')]]:[];
   return '<div class="branchName" data-job="'+esc(job.id)+'" data-state="'+v.state+'"><b>'+esc(job.id)+'</b> · '+
    esc(t(labels[v.state]))+(v.state==='running'?' <progress max="100" value="'+percent+'"></progress>':'')+
    (info?' · '+esc(info):'')+actions.map(([key,label])=>' <button data-task="'+key+'">'+label+'</button>').join('')+'</div>';
  }).join(''):'';
 }
 function launch(job,finish){
  const task=solverWorker();
  const timeout=setTimeout(()=>complete({state:'failed',error:'TIMEOUT'}),180000);
  const stop=()=>{clearTimeout(timeout);task.terminate();progress.delete(job.id)};
  function complete(outcome){stop();finish(outcome)}
  task.onmessage=({data})=>{
   if(data.cmd){
    const percent=Math.round((data.i+1)/data.n*100);
    progress.set(job.id,percent);
    const bar=list.querySelector('[data-job="'+job.id+'"] progress');
    if(bar)bar.value=percent;
   }else if(data.batch)complete({state:'done',result:data.batch});
   else complete({state:'failed',error:String(data.error||'SOLVER').slice(0,240)});
  };
  task.onerror=e=>complete({state:'failed',error:String(e.message||'WORKER').slice(0,240)});
  try{task.postMessage([job.source,solverInputs(job.source,job.files),null,null,false,null,true,false,false,true])}
  catch(e){stop();throw e}
  return stop;
 }
 function persist(states){
  try{classroomStore.setItem(batchStorage,checkpoint(states));note=''}
  catch{note=t('Автосохранение недоступно. Скачайте контрольную точку.|Autosave unavailable. Download the checkpoint.|无法自动保存，请下载检查点。')}
 }
 function accept(next,states){
  spec=next;
  queue=createBatch(spec,{launch,update:render,save:persist,limit:cap},states);
  box.value=JSON.stringify(spec,null,2);persist(queue.snapshot());render();
 }
 function open(raw){
  if(raw.length>batchLimit*2)throw Error('size');
  if(JSON.parse(raw)?.format===batchCheckpointFormat){
   const saved=readBatchCheckpoint(raw,engine);accept(saved.spec,saved.states);
  }else accept(readBatch(raw));
 }
 function invalidate(){
  ticket++;spec=queue=null;note='';render();
 }
 box.oninput=invalidate;
 picker.onchange=async()=>{
  const file=picker.files[0];
  if(!file)return;
  picker.value='';const before=++ticket;
  try{
   if(file.size>batchLimit*6)throw Error('size');
   const raw=(await file.text()).replace(/^\uFEFF/,'');
   if(panel.isConnected&&modal.open&&before===ticket&&!queue?.running)open(raw);
  }catch(e){if(panel.isConnected&&modal.open&&before===ticket){invalidate();note=e.message;render()}}
 };
 $('batchSeed').onclick=()=>{
  invalidate();
  box.value=JSON.stringify({format:batchFormat,parallel:1,
   jobs:[{id:'route',priority:0,after:[],source:draftSource(),files}]},null,2);
 };
 $('batchValidate').onclick=()=>{try{open(box.value)}catch(e){invalidate();note=e.message;render()}};
 $('batchRun').onclick=()=>{ticket++;queue.run()};
 $('batchPause').onclick=()=>queue.pause();
 $('batchCheckpoint').onclick=()=>download('batch-checkpoint.json',checkpoint(queue.snapshot())+'\n','application/json');
 $('batchResults').onclick=()=>download('batch-results.jsonl',batchJSONL(spec,queue,engine),'application/x-ndjson');
 list.onclick=e=>{
  const btn=e.target.closest('[data-task]');
  if(btn)queue[btn.dataset.task](btn.closest('[data-job]').dataset.job);
 };
 const watcher=new MutationObserver(()=>{
  if(panel.isConnected&&modal.open)return;
  if(queue?.running)queue.pause();
  watcher.disconnect();window.removeEventListener('pagehide',onHide);
 });
 const onHide=()=>{if(queue?.running)queue.pause()};
 window.addEventListener('pagehide',onHide);
 watcher.observe($('content'),{childList:true});
 watcher.observe(modal,{attributes:true,attributeFilter:['open']});
 try{
  const raw=classroomStore.getItem(batchStorage);
  if(raw)open(raw);
 }catch(e){note=e.message}
 render();
}
