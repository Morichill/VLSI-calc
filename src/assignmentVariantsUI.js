'use strict';

courseLab({
 name:'assignmentVariants',title:'Конструктор вариантов задания|Assignment variant generator|作业变体生成器',
 hint:'Задайте сетки коэффициента диффузии и времени, диапазон допустимых глубин, зерно и номер. Сохраните пакет преподавателя или задание без эталона.|Set diffusion and time grids, allowed depths, seed and variant number. Save the teacher package or the assignment without its answer key.|设置扩散系数和时间网格、允许深度、种子及变体编号。保存教师包或不含答案的作业。',
 fields:[['spec','Параметры задания · JSON|Assignment settings · JSON|作业参数 · JSON',/*ASSIGNMENT_VARIANTS_EXAMPLE*/'']],
 file:'spec',fileLimit:assignmentVariantBytes,
 run({spec}){
  try{return {...generateAssignmentVariant(spec),input:undefined}}
  catch(error){
   if(error.message==='rules.noPhysicalVariant')throw new RangeError(labText(
    'В заданном диапазоне глубин нет допустимых комбинаций.|No combinations meet the depth bounds.|指定深度范围内没有可行组合。')+' '+error.message);
   if(error.message==='variant.number')throw new RangeError(labText(
    'Проверьте номер среди допустимых вариантов.|Check the number of the available variant.|请检查可用变体的编号。')+' '+error.message);
   throw error;
  }
 },
 view(r){
  const t=labText,{assignment:a,conditions:p}=r;
  return '<div id="assignmentVariantSummary" data-number="'+p.variant.number+'" data-accepted="'+r.counts.accepted+
   '" data-tested="'+r.counts.tested+'" data-reference="'+r.reference.lengthUm+'">'+labMetrics({
    [t('Вариант|Variant|变体')]:p.variant.number,[t('Зерно|Seed|种子')]:p.variant.seed,
    [t('Допустимые|Accepted|可行组合')]:r.counts.accepted+'/'+r.counts.tested,
    'D · cm²/s':a.inputs.D.value,'t · s':a.inputs.t.value,
    [t('Допустимые глубины|Allowed depths|允许深度')+' · µm']:p.rules.minLengthUm+' … '+p.rules.maxLengthUm,
    [t('Эталон|Reference|参考值')+' · µm']:r.reference.lengthUm,
    [t('Допуск|Tolerance|容差')+' · µm']:r.reference.toleranceUm
   })+'</div><p>'+esc(a.question)+'</p><p>'+esc(a.steps.join(' → '))+'</p>'+
   '<button id="assignmentVariantStudent">'+t('Задание студенту · JSON|Student assignment · JSON|学生作业 · JSON')+' ↓</button> '+
   '<button id="assignmentVariantTeacher">'+t('Пакет преподавателя · JSON|Teacher package · JSON|教师包 · JSON')+' ↓</button> '+
   '<button id="assignmentVariantSubmission">'+t('Бланк ответа · JSON|Submission template · JSON|作答模板 · JSON')+' ↓</button>';
 },
 mount(r){
  $('assignmentVariantStudent').onclick=()=>download('assignment-'+r.assignment.id+'.json',JSON.stringify(r.assignment,null,2),'application/json');
  $('assignmentVariantTeacher').onclick=()=>download('teacher-'+r.assignment.id+'.json',JSON.stringify(r,null,2),'application/json');
  $('assignmentVariantSubmission').onclick=()=>{
   const {id,inputs}=r.assignment,end=inputs.t.value;
   const template={format:labSubmissionFormat,student:'',assignment:id,answer:{value:null,unit:'µm'},
    steps:[],curve:{timeUnit:'s',lengthUnit:'µm',points:[[0,null],[end/2,null],[end,null]]}};
   download('submission-'+id+'.json',JSON.stringify(template,null,2),'application/json');
  };
 }
});
