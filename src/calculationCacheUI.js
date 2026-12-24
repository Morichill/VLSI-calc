'use strict';

Object.assign(strings,{
 calculationCache:'Кэш расчёта|Calculation cache|计算缓存',
 cacheDisabled:'Кэш выключен|Cache is disabled|缓存已关闭',
 cachePending:'Нет завершённого расчёта|No completed calculation|没有已完成的计算',
 cacheHit:'Повторно использован результат|Result reused|已复用结果',
 cacheMiss:'Выполнен новый расчёт|Calculated again|已重新计算',
 cacheBypass:'Кэш пропущен|Cache bypassed|已跳过缓存',
 cacheError:'Расчёт не завершён|Calculation failed|计算失败'
});
const cacheReasons={
 empty:'Нет сохранённого результата|No saved result|没有已保存的结果',
 same:'Все зависимости совпали|All dependencies matched|所有依赖一致',
 model:'Изменился решатель|Solver changed|求解器已更改',
 grid:'Изменилась сетка|Grid changed|网格已更改',
 accuracy:'Изменился режим решателя|Solver mode changed|求解模式已更改',
 inputs:'Изменился рецепт или вложения|Recipe or attachments changed|配方或附件已更改',
 unsupported:'Сценарий вне области кэша|Scenario is outside the cache scope|情景超出缓存范围',
 large:'Превышен лимит памяти|Memory budget exceeded|超过内存预算',
 failed:'Ошибка решателя|Solver error|求解器错误'
};
let useCalculationCache=false,calculationCacheEntry=null,currentCacheEvent=null;
const calculationCacheLog=[];
function clearCalculationCacheStatus(){currentCacheEvent=null}
function cacheCandidate(payload,attachments,expanded,limited){
 if(!useCalculationCache)return null;
 if(limited)return {status:'bypass',reason:'unsupported',signature:null};
 if(!cacheFits({payload,attachments},128*1024)||expanded.lines.length>1000){
  return {status:'bypass',reason:'large',signature:null};
 }
 const ops=parseOperations(expanded.text);
 const commands=new Set('GRID SUBSTR DMODEL PDMODEL XMODEL IMPLANT OXIDIZE EPITAXY DEPOSIT ETCH TITLE PLOT'.split(' '));
 if(!ops.length||ops.some(op=>!commands.has(op.cmd)||op.cmd==='PLOT'&&
    (op.p.PLOTFIL||/^true$/i.test(op.p.PAPER))))return {status:'bypass',reason:'unsupported',signature:null};
 const signature=calculationCacheSignature(calculationBuild.engineSHA256,{source:payload,files:attachments},
  ops.filter(op=>op.cmd==='GRID').map(op=>op.raw),{strict:strictICE,frameLimit:compactMode?2048:50000});
 const reason=cacheDifference(calculationCacheEntry?.signature,signature);
 return {status:reason==='same'?'hit':'miss',reason,signature};
}

function recordCacheEvent(candidate,data){
 if(!candidate||!useCalculationCache)return;
 let {status,reason,signature}=candidate;
 if(!data.result){status='error';reason='failed'}
 else if(status==='miss'){
  if(data.result.saved?.length){status='bypass';reason='unsupported'}
  else if(!cacheFits(data,512*1024)){status='bypass';reason='large'}
  else calculationCacheEntry={signature,data:structuredClone(data)};
 }
 const value=data.result?.plots.at(-1)?.ox;
 const event={format:'VLSI.cache/1',status,reason,accuracy:signature?JSON.parse(signature.accuracy):null,
  oxide:Number.isFinite(value)?{value,unit:'µm'}:null};
 currentCacheEvent={event,result:data.result};
 // Hash each completed event without retaining recipe text or attachments in
 // the journal. Limit queued work and preserve the original event order.
 if(calculationCacheLog.length===40)calculationCacheLog.shift();
 const record=signature?Promise.all(Object.entries(signature).map(async ([key,s])=>
  [key,key==='model'?s:await cacheHash(s)])):Promise.resolve(null);
 calculationCacheLog.push(record.then(fields=>({...event,signature:fields?Object.fromEntries(fields):null}))
  .catch(()=>({...event,signature:null})));
}

function calculationCacheDialog(){
 const t=labText;
 dialog(tr('calculationCache'),checkBox('cacheEnable',t('Включить на этот сеанс|Enable for this session|在本会话中启用'),useCalculationCache)+
  '<p>'+t('Один численный результат, до 512 КиБ. Печать, оптимизация и пошаговый режим не кэшируются.|One numerical result, up to 512 KiB. Printing, optimisation and step mode are excluded.|仅缓存一个数值结果，最多 512 KiB。打印、优化和单步模式不使用缓存。')+
  '</p><p id="cacheStatus" role="status"></p><button id="cacheExport">cache.jsonl ↓</button>');
 const status=$('cacheStatus'),save=$('cacheExport');
 function refresh(){
  const current=currentCacheEvent?.event;
  const applies=current&&(result?currentCacheEvent.result===result:current.status==='error');
  const label={hit:'cacheHit',miss:'cacheMiss',bypass:'cacheBypass',error:'cacheError'};
  status.textContent=!useCalculationCache?tr('cacheDisabled'):!applies?tr('cachePending'):
   tr(label[current.status])+' · '+t(cacheReasons[current.reason])+
    (current.oxide?' · SiO₂ '+labNumber(current.oxide.value)+' '+current.oxide.unit:'');
  save.disabled=!calculationCacheLog.length;
 }
 $('cacheEnable').onchange=e=>{
  useCalculationCache=e.target.checked;calculationCacheEntry=null;clearCalculationCacheStatus();refresh();
 };
 save.onclick=async()=>{
  const rows=await Promise.all(calculationCacheLog.slice());
  if(save.isConnected)download('cache.jsonl',rows.map(row=>JSON.stringify(row)).join('\n')+'\n','application/x-ndjson');
 };
 refresh();
}
