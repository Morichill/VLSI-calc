'use strict';

const teachingChainNames={
 deposit:'Осаждение|Deposit|沉积',etch:'Травление|Etch|刻蚀'
};
const teachingChainOutcomes={
 complete:'Критерий выполнен|Criterion met|满足判据',
 'in-progress':'Нужны обязательные этапы|Required steps remain|尚有必做步骤',
 'outside-tolerance':'Толщина вне допуска|Thickness outside tolerance|厚度超出容差',
 blocked:'Опыт остановлен|Experiment stopped|实验已停止'
};

function teachingChainReason(row){
 const t=labText;
 const labels={
  'missing-layer':'Нет слоя|Missing layer|缺少层',
  'layer-covered':'Слой закрыт верхним слоем|Target is covered by|目标层被覆盖',
  'layer-exists':'Слой уже есть|Layer already exists|该层已存在',
  'missing-step':'Сначала выполните этап|Complete the prerequisite|先完成前置步骤',
  'already-completed':'Этап уже выполнен|Step already completed|步骤已完成',
  'etch-too-deep':'Задано больше толщины слоя|Etch exceeds the layer thickness|刻蚀量超过层厚'
 };
 return row.allowed?t('Разрешено|Available|允许'):t(labels[row.reason])+' · '+row.reference;
}

function teachingChainTransitions(report,variant){
 const t=labText;
 return '<ol id="teachingChainTransitions" style="padding-inline-start:24px">'+report.transitions.map((row,i)=>{
  const step=report.conditions.steps[i],required=variant.required.includes(step.id);
  const from=[step.on,step.type==='etch'?step.layer:null,...row.requires].filter(Boolean);
  const dependency=from.length?from.join(' + '):t('Текущее состояние|Current state|当前状态');
  return '<li data-step="'+esc(step.id)+'" data-allowed="'+row.allowed+'" style="margin-block:8px">'+
   '<span>'+esc(dependency)+' → <b>'+esc(step.id)+'</b> · '+t(teachingChainNames[step.type])+
   ' '+esc(step.layer)+' · '+labNumber(variant.parameters[step.id])+' nm'+
   (required?' · '+t('обязательный|required|必做'):'')+'</span><br>'+
   '<button type="button" data-teaching-step="'+esc(step.id)+'"'+(row.allowed?'':' disabled')+'>'+
    t('Выполнить|Apply|执行')+'</button> <small>'+esc(teachingChainReason(row))+'</small></li>';
 }).join('')+'</ol>';
}

courseLab({
 name:'teachingChain',
 title:'Учебная цепочка операций|Practice process chain|工艺流程练习',
 hint:'Выберите вариант и применяйте операции к образцу. Травление доступно только для открытого слоя. Обязательные этапы и допуск определяют итог опыта.|Choose a variant and apply steps to the specimen. Etching requires an exposed layer. Required steps and thickness tolerance determine the result.|选择变体并对样品执行操作。只能刻蚀暴露层。必做步骤和厚度容差决定实验结果。',
 fields:[['spec','Задание · JSON|Assignment · JSON|任务 · JSON',/*TEACHING_CHAIN_EXAMPLE*/'']],
 file:'spec',fileLimit:teachingChainReportBytes,
 run:({spec})=>({...solveTeachingChain(spec),input:undefined}),
 view(r){
  const t=labText,{assessment:a,conditions:c}=r,variant=c.variants.find(v=>v.id===c.activeVariant);
  const status='<p id="teachingChainStatus" role="status" data-state="'+a.status+'" data-thickness="'+
   (a.measuredNm??'')+'"><b>'+t(teachingChainOutcomes[a.status])+'</b>'+
   (r.blocked?' · '+esc(r.blocked.step)+' · '+esc(teachingChainReason(r.blocked)):'')+'</p>';
  const metrics=labMetrics({
   [t('Образец|Specimen|样品')]:c.initial.id,
   [t('Подложка|Substrate|衬底')]:c.initial.substrate.material+' ('+c.initial.substrate.orientation+')',
   [t('Критерий|Criterion|判据')]:a.layer+' · '+labNumber(a.targetNm)+' ± '+labNumber(a.toleranceNm)+' nm',
   [t('Толщина|Thickness|厚度')+' · nm']:a.measuredNm,
   [t('Остались этапы|Remaining steps|剩余步骤')]:a.pending.join(', ')||'—'
  });
  const options=c.variants.map(item=>opt(item.id,item.id)).join('');
  const layerTable=rsTable(r.layers.map(layer=>({
   [t('Слой|Layer|层')]:layer.id,[t('Материал|Material|材料')]:layer.material,
   [t('Толщина|Thickness|厚度')+' · nm']:layer.thicknessNm
  })),24)||'<p>'+t('Открытая подложка|Bare substrate|裸露衬底')+'</p>';
  const history=r.rows.length?'<details><summary>'+t('Ход опыта|Experiment log|实验记录')+'</summary>'+
   rsTable(r.rows.map(row=>({
    [t('Этап|Step|步骤')]:row.step,[t('До|Before|操作前')+' · nm']:row.beforeNm,
    [t('После|After|操作后')+' · nm']:row.afterNm,
    [t('Итог|Outcome|结果')]:row.allowed?t('Выполнен|Applied|已执行'):teachingChainReason(row)
   })),r.rows.length)+'</details>':'';
  return '<div class="measureTools"><label>'+t('Вариант|Variant|变体')+' <select id="teachingChainVariant">'+options+
   '</select></label><button id="teachingChainRestart"'+(variant.sequence.length?'':' disabled')+'>'+
   t('С начального образца|Start from initial specimen|从初始样品开始')+'</button>'+
   '<button id="teachingChainUndo"'+(variant.sequence.length?'':' disabled')+'>'+
   t('Отменить действие|Undo action|撤销操作')+'</button></div>'+status+metrics+
   '<h3>'+t('Слои снизу вверх|Layers from bottom to top|从下到上的层')+'</h3><div id="teachingChainLayers">'+layerTable+'</div>'+
   '<h3>'+t('Переходы по состоянию образца|Transitions from the current state|当前样品状态的转移')+'</h3>'+
   teachingChainTransitions(r,variant)+history+'<button id="teachingChainAssignment">'+
    t('Сохранить вариант JSON|Save variant JSON|保存变体 JSON')+' ↓</button>';
 },
 mount(r){
  const spec=$('teachingChain_spec'),select=$('teachingChainVariant'),protocol=r.conditions;
  const variant=protocol.variants.find(v=>v.id===protocol.activeVariant);
  select.value=variant.id;
  function render(input,focus){
   spec.value=JSON.stringify(input,null,2);
   $('sheetRun').click();
   const next=focus&&$(focus);
   if(next&&!next.disabled)next.focus();
   else $('teachingChainTransitions')?.querySelector('button:not(:disabled)')?.focus();
  }
  function setSequence(sequence,focus){
   const variants=protocol.variants.map(v=>v===variant?{...v,sequence}:v);
   render({...protocol,variants},focus);
  }
  select.oninput=event=>{
   event.stopPropagation();
   render({...protocol,activeVariant:select.value},'teachingChainVariant');
  };
  $('teachingChainRestart').onclick=()=>setSequence([],null);
  $('teachingChainUndo').onclick=()=>setSequence(variant.sequence.slice(0,r.rows.length-1),'teachingChainUndo');
  for(const button of $('teachingChainTransitions').querySelectorAll('button:not(:disabled)')){
   button.onclick=()=>setSequence([...r.completed,button.dataset.teachingStep],null);
  }
  $('teachingChainAssignment').onclick=()=>download('process-chain-'+variant.id+'.json',
    JSON.stringify({...protocol,variants:[variant]}),'application/json');
 }
});
