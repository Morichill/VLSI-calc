'use strict';

courseLab({
 name:'labGrading',title:'Проверка лабораторной работы|Lab submission grading|实验作业评分',
 hint:'Откройте настройки варианта преподавателя и работу студента в одном файле. Итоговый JSON содержит баллы и причины расхождений.|Open the teacher variant settings and student submission in one file. The result JSON includes scores and discrepancies.|在同一个文件中打开教师变体设置及学生作业。结果 JSON 包含分数及偏差。',
 fields:[['spec','Пакет проверки · JSON|Grading package · JSON|评分包 · JSON',/*LAB_GRADING_EXAMPLE*/'']],
 file:'spec',fileLimit:labGradingLimit,
 setup({id,calculate,invalidate}){
  const spec=$(id('spec')),files=document.createElement('div');
  files.className='measureTools';
  for(const [key,title] of [
   ['teacher','Пакет преподавателя|Teacher package|教师包'],
   ['submission','Работа студента|Student submission|学生作业']
  ]){
   const label=document.createElement('label'),picker=document.createElement('input');
   label.textContent=labText(title);
   picker.id='labGradingOpen'+(key==='teacher'?'Teacher':'Submission');
   picker.type='file';picker.accept='.json';
   label.append(picker);files.append(label);
   picker.onchange=async()=>{
    const file=picker.files[0];
    if(!file)return;
    invalidate();
    try{
     if(file.size>48000)throw new RangeError(key+'.size');
     const raw=await file.text();
     if(!spec.isConnected||picker.files[0]!==file)return;
     const item=JSON.parse(raw.replace(/^\uFEFF/,''));
     const input=reliabilityInput.readReport(spec.value,labGradingFormat,labGradingResultFormat,labGradingLimit);
     input[key]=key==='teacher'?generateAssignmentVariant(raw).conditions:item;
     spec.value=JSON.stringify(input,null,2);calculate();
    }catch(error){
     if(!spec.isConnected||picker.files[0]!==file)return;
     invalidate();
     $('sheetError').textContent=error instanceof RangeError?error.message:key+'.JSON';
    }
   };
  }
  $('sheetFile').after(files);
 },
 run({spec}){return {...gradeLabSubmission(spec),input:undefined}},
 view(r){
  const t=labText;
  const answer=r.criteria[0],shape=r.criteria[1],steps=r.criteria[2];
  const describe=(criterion,title,details)=>'<li data-criterion="'+criterion.id+
   '" data-passed="'+criterion.passed+'"><strong>'+title+' · '+(criterion.passed?criterion.weight:0)+
   '/'+criterion.weight+'</strong><p>'+esc(details)+'</p></li>';
  const mismatch=steps.firstMismatch;
  const shown=steps.passed?steps.expected.join(' → '):t('Шаг|Step|步骤')+' '+mismatch+
   '. '+t('Ожидалось|Expected|预期')+' '+(steps.expected[mismatch-1]??'∅')+
   ', '+t('получено|received|实际')+' '+(steps.observed[mismatch-1]??'∅')+'.';
  return '<div id="labGradingSummary" data-score="'+r.score+'">'+labMetrics({
   [t('Работа|Assignment|作业')]:r.assignment,[t('Баллы|Score|分数')]:r.score+'/100'
  })+'</div><ul id="labGradingCriteria">'+
   describe(answer,t('Ответ|Answer|答案'),t('Абсолютная ошибка|Absolute error|绝对误差')+
    ' '+fmt(answer.error)+' µm · '+t('Допуск|Limit|容差')+' '+fmt(answer.limit)+' µm')+
   describe(shape,t('Форма кривой|Curve shape|曲线形状'),'RMS '+fmt(shape.error)+
    ' · '+t('Допуск|Limit|容差')+' '+fmt(shape.limit))+
   describe(steps,t('Порядок операций|Operation sequence|工序顺序'),shown)+'</ul>';
 }
});
