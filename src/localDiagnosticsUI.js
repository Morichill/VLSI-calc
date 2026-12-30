'use strict';

courseLab({
 name:'localDiagnostics',title:'Диагностика локальных сбоев|Local failure diagnostics|本地故障诊断',
 hint:'По коду сбоя подберите действие и сохраните снимок без данных проекта.|Choose an action from the fault code and save a snapshot without project data.|根据故障代码选择操作，并保存不含项目数据的快照。',
 fields:[['spec','Условия сбоя · JSON|Failure conditions · JSON|故障条件 · JSON',/*LOCAL_DIAGNOSTICS_EXAMPLE*/'']],
 file:'spec',
 setup({id,invalidate,calculate}){
  const field=$(id('spec')),button=document.createElement('button');
  button.id='snapshotLocalFault';button.textContent=labText('Снять параметры этого ПК|Capture this computer|采集本机参数');
  $('sheetRun').after(button);
  button.onclick=async()=>{
   invalidate();button.disabled=true;
   try{
    const packet=JSON.parse(field.value),code=packet.conditions?.code??packet.code;
    const live=window.studioDesktop?.captureDiagnostics?
     await window.studioDesktop.captureDiagnostics():{platform:'browser',architecture:'unknown',version:calculationBuild.version,
      memoryMiB:null,logicalCpus:navigator.hardwareConcurrency||null,compact:false,source:'browser'};
    if(!field.isConnected)return;
    const result=collectLocalDiagnostics(JSON.stringify({format:localDiagnosticsFormat,...live,code}));
    field.value=JSON.stringify(result.conditions,null,2);calculate();
   }catch(error){if(field.isConnected)$('sheetError').textContent=error.message}
   finally{button.disabled=false}
  };
 },
 run({spec}){return {...collectLocalDiagnostics(spec),input:undefined}},
 view({conditions:p,operation}){
  const t=labText;
  return '<div id="localFaultSummary" data-code="'+p.code+'" data-operation="'+operation+'">'+labMetrics({
   [t('Код сбоя|Fault code|故障代码')]:p.code,
   [t('Среда|Environment|环境')]:p.platform+' · '+p.architecture+' · '+p.version,
   [t('Память · МиБ|Memory · MiB|内存 · MiB')]:p.memoryMiB??'—',
   [t('Логические ЦП|Logical CPUs|逻辑 CPU')]:p.logicalCpus??'—',
   [t('Компактный режим|Compact mode|精简模式')]:p.compact?t('Да|Yes|是'):t('Нет|No|否')
  })+'</div><p id="localFaultAction">'+t(localFaults[p.code][1])+'</p>'+
   '<button id="saveLocalFault">'+t('Сохранить архив диагностики|Save diagnostic archive|保存诊断档案')+' ↓</button>';
 },
 mount(result){$('saveLocalFault').onclick=()=>download('vlsi-diagnostic.json',JSON.stringify(result,null,2),'application/json')}
});
