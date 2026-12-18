'use strict';
const guidedTasks=[
 ['diff','Диффузия · L=2√Dt|Diffusion · L=2√Dt|扩散 · L=2√Dt','Оцените длину диффузии за заданное время.|Estimate the diffusion length after a given time.|估算给定时间内的扩散长度。'],
 ['drift','Дрейф · L=vt|Drift · L=vt|漂移 · L=vt','Оцените путь носителя при постоянной скорости.|Estimate travel at constant speed.|估算恒速运动的距离。']
];
courseLab({name:'guided',title:'Каталог работ|Lab catalogue|实验目录',
 hint:'1. Выберите работу и введите прогноз в мкм. 2. Выполните расчёт. 3. Проверьте единицы и повторите.|1. Pick a task and enter a prediction in µm. 2. Calculate. 3. Check units and repeat.|1. 选择实验并输入预测值 (µm)。2. 计算。3. 检查单位并重试。',
 fields:[courseField('task','Работа|Task|实验',guidedTasks),['D','D, cm²/s',1e-12,1e-20,1],['v','v, cm/s',.001,1e-12,1e9],['t','t, s',100,1e-6,1e8],
 courseField('help','Подсказка|Hint|提示',courseYN),['prediction','Прогноз, µm|Prediction, µm|预测, µm','']],
 setup({id}){
  const get=k=>$(id(k)),root=$('sheetRoot'),saved=docs[active].course?.lesson;
  for(const [k] of courseSheets.guidedLab.fields)if(typeof saved?.draft?.[k]==='string')get(k).value=saved.draft[k];
  const info=document.createElement('p');get('task').parentNode.parentNode.before(info);
  function guide(){
   const task=guidedTasks.find(v=>v[0]===get('task').value)||guidedTasks[0],diff=task[0]==='diff';
   for(const k of ['D','v'])get(k).parentNode.style.display=(k==='D')===diff?'':'none';
   info.textContent=labText(task[2])+(get('help').value==='yes'?' · '+(diff?'[√(cm²/s · s)]':'[cm/s · s]')+' × 10⁴ → µm':'');
  }
  guide();root.addEventListener('input',e=>{
   if(e.target===get('task'))get('prediction').value='';
   guide();
   const draft=Object.fromEntries(courseSheets.guidedLab.fields.map(([k])=>[k,get(k).value]));
   courseSave('lesson',{draft,step:1});
  });
  courseLink('goBack','К прогнозу|Edit prediction|修改预测',()=>{get('prediction').focus();get('prediction').select()});
 },
 run(p){
  const forecast=Number(p.prediction.replace(',','.'));
  labCheck(p.prediction&&Number.isFinite(forecast)&&forecast>0,'Шаг 1 · введите прогноз в мкм|Step 1 · predict in µm|第1步 · 请输入预测值');
  const length=t=>1e4*(p.task==='diff'?2*Math.sqrt(p.D*t):p.v*t);
  const answer=length(p.t),ratio=forecast/answer;
  const draft=Object.fromEntries(Object.entries(p).map(([k,v])=>[k,String(v)]));
  courseSave('lesson',{draft,task:p.task,objective:labText(guidedTasks.find(v=>v[0]===p.task)[2]),forecast,answer,step:3});
  return {forecast,answer,ratio,rows:trGrid(51,i=>({t:p.t*i/50,L:length(p.t*i/50),forecast}))};
 },
 view:r=>labMetrics({'3 · L, µm':r.answer,'L*/L':r.ratio})+
  (Math.abs(Math.log10(r.ratio))>2?labText('Проверьте перевод см в мкм. 1 см = 10⁴ мкм.|Check cm to µm. 1 cm = 10⁴ µm.|请检查单位，1 cm = 10⁴ µm。'):'')+
  depCurve(r.rows,'t',['L','forecast'],'s','µm')
});
