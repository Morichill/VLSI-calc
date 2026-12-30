'use strict';
function bookPhoto(s){
 return typeof s==='string'&&/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(s)?s:'';
}
function bookPlot(v){
 return depCurve(v.rows,'t',['L'],'s','µm');
}
function* bookSections(r){
 const header='<h2>'+esc(r.input.title)+'</h2><p>'+esc(r.input.hypothesis.replaceAll('{L}',labNumber(r.L)))+'</p>';
 yield header+labMetrics({'D, cm²/s':r.D,'L, µm':r.L})+bookPlot(r);
 if(r.photo)yield '<img alt="sample" style="max-width:100%" src="'+r.photo+'">';
 for(const e of r.experiments)yield '<details open><summary>'+esc(e.stamp)+' · '+esc(e.hypothesis)+' · '+esc(e.notes)+
   (e.stale?' · ⚠ '+labText('Устарело|Stale|已过期'):'')+'</summary>'+bookPlot(e)+
   '<pre>'+esc(JSON.stringify(e.conditions,null,2))+'</pre></details>';
 yield '<ol>'+r.sources.map(v=>'<li>'+esc(v)+'</li>').join('')+'</ol><pre>'+esc(JSON.stringify(r.conditions,null,2))+'</pre>';
}
function bookReport(r){return Array.from(bookSections(r)).join('')}
function bookFile(r){
 const parts=['<!doctype html><meta charset="utf-8"><title>VLSI Studio</title><style>body{font:16px system-ui;max-width:850px;margin:auto}pre{white-space:pre-wrap}span{margin-right:2em}</style>'],batch=[];
 for(const section of bookSections(r)){
  batch.push(section);
  if(batch.length===8){parts.push(new Blob(batch));batch.length=0}
 }
 if(batch.length)parts.push(new Blob(batch));
 return new Blob(parts,{type:'text/html;charset=utf-8'});
}
courseLab({name:'labBook',title:'Журнал опыта|Experiment notebook|实验记录',
 hint:'Термическая диффузия. {L} вставляет текущее значение в мкм. Зафиксируйте вывод перед изменением условий.|Thermal diffusion. {L} inserts live length in µm. Pin a conclusion before changing conditions.|热扩散。{L} 插入当前扩散长度 (µm)。更改条件前固定结论。',
 fields:[['title','Опыт|Experiment|实验','Si · L(T)'],['hypothesis','Гипотеза|Hypothesis|假设','T ↑ ⇒ L ↑ · L = {L} µm'],['notes','Вывод|Conclusion|结论',''],
 ['T','T, °C',1000,200,1400],['t','t, s',600,.1,1e6],['D0','D₀, cm²/s',3.85,1e-10,1e4],['Ea','Ea, eV',3.66,.01,10]],
 setup({id,calculate,result}){
  const book=docs[active].course?.book;
  for(const [k] of courseSheets.labBookLab.fields)if(book?.draft?.[k]!=null)$(id(k)).value=book.draft[k];
  const input=document.createElement('input');input.type='file';input.accept='image/jpeg,image/png,image/webp';input.id='samplePhoto';
  input.photo=bookPhoto(book?.photo);$(id('notes')).parentNode.after(input);
  input.onchange=()=>{
   const file=input.files[0];if(!file)return;
   if(file.size>800000||!/^image\/(png|jpeg|webp)$/.test(file.type)){$('sheetError').textContent='PNG / JPEG / WebP ≤ 800 kB';return}
   const reader=new FileReader();reader.onload=()=>{if(input.isConnected&&file===input.files[0]){input.photo=bookPhoto(reader.result);calculate()}};reader.readAsDataURL(file);
  };
  courseLink('pinExperiment','Зафиксировать|Pin experiment|固定实验',()=>{
   if($('sheetJSON').disabled)return;
   const r=result(),{rows,conditions,L,D}=r,store=docs[active].course.book;
   const entry={stamp:new Date().toISOString(),hypothesis:r.input.hypothesis.replaceAll('{L}',labNumber(L)),notes:r.input.notes,conditions,L,D,rows};
   if(JSON.stringify(store).length+JSON.stringify(entry).length>2500000){$('sheetError').textContent='2.5 MB';return}
   store.experiments.push(entry);calculate();
  });
  courseLink('bookHTML','HTML ↓',()=>{
   if($('sheetJSON').disabled)return;
   download('lab.html',bookFile(result()),'text/html');
  });
 },
 run(p){
  const {T,t,D0,Ea}=p,D=D0*Math.exp(-Ea/(trKB*(T+273.15))),L=assignmentDiffusionLength(D,t);
  const rows=trGrid(41,i=>({t:i*t/40,L:L*Math.sqrt(i/40)})),conditions={T,t,D0,Ea,route:draftSource()};
  const photo=bookPhoto($('samplePhoto').photo),experiments=docs[active].course?.book?.experiments||[];
  labCheck(Array.isArray(experiments)&&experiments.every(e=>typeof e.stamp==='string'&&typeof e.hypothesis==='string'&&typeof e.notes==='string'&&Array.isArray(e.rows)&&e.rows.every(v=>Number.isFinite(v.t)&&Number.isFinite(v.L))));
  courseSave('book',{draft:p,photo,experiments});
  const sources=[...new Set((docs[active].materials||[]).flatMap(c=>[c.author,c.slope,c.result?.massSource]).filter(Boolean))];
  return {rows,D,L,conditions,photo,sources,experiments:experiments.map(e=>({...e,stale:JSON.stringify(e.conditions)!==JSON.stringify(conditions)}))};
 },view:bookReport
});
