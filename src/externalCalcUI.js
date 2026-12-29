'use strict';
const externalErrors={
 input:'Проверьте поле|Check field|请检查字段',
 version:'Версия решателя не совпадает|Solver version mismatch|求解器版本不匹配',
 unavailable:'Запуск доступен в настольной версии. Здесь можно открыть архив|Use the desktop app to run. Archives can be opened here|请使用桌面应用运行。此处可以打开归档',
 executable:'Выберите исполняемый файл|Select an executable|请选择可执行文件',
 busy:'Другой расчёт ещё завершается|Another calculation is still finishing|另一项计算仍在结束',
 directory:'Не удалось создать рабочий каталог|Cannot create the working directory|无法创建工作目录',
 spawn:'Не удалось запустить решатель|Cannot start the solver|无法启动求解器',
 exit:'Решатель завершился с ошибкой|Solver exited with an error|求解器异常退出',
 timeout:'Истекло время расчёта|Calculation timed out|计算超时',
 size:'Вывод превышает 48 кБ|Output exceeds 48 kB|输出超过 48 kB',
 output:'Ответ не соответствует заданию|Output does not match the job|输出与任务不符',
 cancelled:'Расчёт отменён|Calculation cancelled|计算已取消'
};
const externalPhases={
 validated:'Входные данные|Inputs|输入',version:'Версия|Version|版本',
 process:'Расчёт|Process|计算',output:'Проверка результата|Output check|输出检查'
};
researchLab({
 name:'externalCalc',title:'Сопряжение внешнего расчёта|External calculation|外部计算',
 hint:'Откройте задание или архив JSON. Запуск начинается по кнопке «Рассчитать».|Open a JSON job or archive. Select Calculate to proceed.|打开 JSON 任务或归档，然后点击计算。',
 manual:true,file:'spec',
 fields:[['spec','Задание или архив|Job or archive|任务或归档',/*EXTERNAL_JOB_EXAMPLE*/'']],
 setup({id,invalidate}){
  const button=document.createElement('button'),example=document.createElement('button');
  button.id='externalPicker';button.dataset.bundled='yes';
  button.textContent=labText('Выбрать локальный решатель|Select local solver|选择本地求解器');
  button.disabled=!window.studioDesktop?.pickExternalSolver;
  example.textContent=labText('Встроенный решатель|Bundled solver|内置求解器');
  example.id='externalBundled';
  $('sheetRun').before(button,example);
  const label=document.createElement('span');
  label.id='externalProgram';
  label.textContent='vlsi-resistor';
  example.after(label);
  example.onclick=()=>{
   button.dataset.bundled='yes';label.textContent='vlsi-resistor';invalidate();
  };
  button.onclick=async()=>{
   const selection=await window.studioDesktop.pickExternalSolver();
   if(!button.isConnected||!$('dialog').open||!selection)return;
   invalidate();
   if(selection.error){$('sheetError').textContent=labText(externalErrors[selection.error]);return}
   button.dataset.bundled='no';
   label.textContent=selection.name;
  };
  $(id('spec')).rows=7;
 },
 async run({spec},signal){
  let doc;
  try{
   doc=externalDecode(spec);
   if(doc?.format==='VLSI.external-archive/1')return {...readExternalArchive(spec),input:undefined,imported:true};
   readExternalJob(spec);
  }catch(e){return {error:'input',field:e.message,stages:[],exportable:false,input:undefined}}
  if(!window.studioDesktop?.runExternalSolver)return {error:'unavailable',stages:[],exportable:false,input:undefined};
  if(signal.aborted)return {error:'cancelled',stages:[],exportable:false,input:undefined};
  const cancel=()=>window.studioDesktop.cancelExternalSolver();
  signal.addEventListener('abort',cancel,{once:true});
  try{
   const response=await window.studioDesktop.runExternalSolver(spec,$('externalPicker').dataset.bundled==='yes');
   return response.archive?{...response.archive,input:undefined}:{...response,exportable:false,input:undefined};
  }finally{signal.removeEventListener('abort',cancel)}
 },
 view(result){
  const t=labText;
  const journal=result.stages.map(({phase,code})=>({
   [t('Этап|Stage|阶段')]:t(externalPhases[phase]),[t('Код|Code|代码')]:code
  }));
  const log='<div id="externalJournal">'+rsTable(journal)+'</div>';
  if(result.error)return '<div id="externalFailure" role="alert">'+t(externalErrors[result.error])+
   (result.field?' · '+esc(result.field):'')+'</div>'+log+(result.stderr?'<pre>'+esc(result.stderr)+'</pre>':'');
  const label=result.imported?'Внешний результат из архива|Archived external result|已归档的外部结果':
   'Результат внешнего процесса|External process result|外部进程结果';
  const values=result.output.values.map(({name,value,unit})=>({[t('Величина|Quantity|变量')]:name,
   [t('Значение|Value|值')]:value,[t('Единица|Unit|单位')]:unit}));
  return '<div id="externalResult"><b>'+t(label)+'</b> · '+esc(result.job.solver.id)+' '+esc(result.job.solver.version)+
   rsTable(values)+'</div>'+log;
 }
});
