'use strict';
courseLab({name:'assignment',title:'Конструктор заданий|Assignment builder|任务编辑器',
 hint:'L=2√Dt. В шаблоне укажите {D} и {t}. Назначьте изменяемые поля. Для проверки формы загрузите пары t, L (мкм). Скрытие эталона предназначено для самопроверки.|L=2√Dt. Mark {D} and {t} in template. Choose randomized fields. For shape grading upload t, L (µm). Hiding the key is for self-study.|L=2√Dt。标记 {D} 和 {t} 并选择随机参数。上传时间和长度数据。隐藏答案仅供自测。',
 fields:[['template','Условие|Question|问题','D = {D} cm²/s, t = {t} s. L(t) = ? µm'],['code','Код студента|Student ID|学号','BSU-01'],
 courseField('vary','Вариация|Vary|变量',['D,t','D','t']),['D','D, cm²/s',1e-12,1e-18,1e-5],['t','t, s',100,1,1e6],
 ['tol','± %',3,.001,50],['expected','Этапы задания|Required steps|要求的步骤','GRID SUBSTR IMPLANT OXIDIZE'],
 ['order','Этапы ответа|Submitted steps|提交的步骤','GRID SUBSTR IMPLANT OXIDIZE'],['answer','L, µm',.2,0,1e10],
 courseField('key','Эталон|Solution|答案',[...courseYN].reverse()),['curve','t, L','0 0\n25 .1\n100 .2']],file:'curve',
 setup({id,result}){
  const saved=docs[active].course?.assignment;
  if(saved)for(const [k] of courseSheets.assignmentLab.fields)if(typeof saved[k]==='string'||typeof saved[k]==='number')$(id(k)).value=saved[k];
  for(const k of ['task','submission'])courseLink(k+'File',k==='task'?'Задание ↓|Task ↓|题目 ↓':'Ответ ↓|Response ↓|回答 ↓',()=>{
   if(!$('sheetJSON').disabled)download(k+'.json',JSON.stringify(result()[k],null,2),'application/json');
  });
 },
 run(p){
  labCheck(p.template.includes('{D}')&&p.template.includes('{t}')&&p.code.length&&p.expected.trim());
  let seed=2166136261;for(const ch of p.code)seed=Math.imul(seed^ch.codePointAt(0),16777619)>>>0;
  const rng=rsRandom(seed),D=p.D*(p.vary.includes('D')?.75+.5*rng():1),t=p.t*(p.vary.includes('t')?.75+.5*rng():1);
  labCheck(D>0&&D<=1e-5&&t>0&&t<=1e6);
  const task={question:p.template.replaceAll('{D}',D).replaceAll('{t}',t),D,t,tolerance:p.tol,expected:p.expected};
  const L=x=>assignmentDiffusionLength(D,x),ref=L(t),curve=labNumericLines(p.curve,2);
  labCheck(curve.length>=3&&curve.every(([x,y],i)=>x>=0&&y>=0&&(!i||x>curve[i-1][0]))&&curve.at(-1)[1]>0);
  const end=curve.at(-1),rows=curve.map(([x,y])=>({u:x/end[0],shape:y/end[1],ideal:Math.sqrt(x/end[0])}));
  const rms=Math.sqrt(depMean(rows.map(v=>(v.shape-v.ideal)**2)));
  const canon=s=>s.toUpperCase().replace(/\s+/g,' ');
  const marks={L:Math.abs(p.answer/ref-1)<=p.tol/100?40:0,shape:rms<=p.tol/100?35:0,order:canon(p.order)===canon(p.expected)?25:0};
  const submission={code:p.code,order:p.order,answer:p.answer,curve};
  courseSave('assignment',p);
  return {task,submission,marks,total:trSum(Object.values(marks)),rms,solution:p.key==='yes'?ref:null,
   rows:p.key==='yes'?rows:rows.map(({u,shape})=>({u,shape}))};
 },
 view:r=>'<p>'+esc(r.task.question)+'</p>'+labMetrics({...r.marks,'Σ /100':r.total,'L, µm':r.solution})+
 depCurve(r.rows,'u',r.solution?['shape','ideal']:['shape'],'t/tₘ','L/Lₘ')
});
