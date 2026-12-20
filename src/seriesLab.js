'use strict';
function rsJob({data}){
 const memo=self.prefixCache??={line:data.line};
 try{
  const hits=memo.hits||0;
  // Each worker owns its solver. Restore *all* COMMON blocks, stack and
  // constants between trials. Only a verified process prefix may carry over.
  const times={},kernel=self.solver??=iceKernel();
  if(self.pristine)kernel.I.set(self.pristine);
  else self.pristine=kernel.I.slice();
  const factory=()=>({...kernel,invoke(name,args){
   const start=performance.now();
   try{return kernel.invoke(name,args)}finally{times[name]=(times[name]||0)+performance.now()-start}
  }});
  const r=processFlow(data.text,{},()=>{},factory,null,null,memo).plots.at(-1);
  postMessage({state:'ok',times,reused:memo.hits>hits,oxide_nm:r.ox*1000,Xj_um:r.electric?.junctions[0]??null,
   Rs_ohm:r.electric?.sheet[0]??null,peak_cm3:Math.max(...r.curves.at(-1).y.map(Math.abs))});
 }catch(e){
  // An interrupted lifted call can leave registers and IO callbacks live.
  self.solver=self.pristine=self.prefixCache=null;
  postMessage({state:'failed',message:e.message});
 }
}
function rsSeriesView(r){
 const ok=r.rows.filter(v=>v.state==='ok'),k=r.input.metric,vals=ok.filter(v=>Number.isFinite(v[k]));
 const times={};for(const job of ok)for(const [k,t] of Object.entries(r.profile_ms[job.n]||{}))times[k+' ms']=(times[k+' ms']||0)+t;
 return labMetrics({'✓':ok.length,N:r.rows.length,Workers:r.workers,'↺':ok.filter(v=>v.reused).length,
  [labText('Отменено|Cancelled|已取消')]:r.rows.filter(row=>row.state==='cancelled').length,'MiB ≈':32*r.workers})+labMetrics(times)+
  (vals.length===r.rows.length&&r.input.mode!=='zip'?lithoMap(vals.map(v=>v[k]),r.nx,r.ny,k+' · A → B ↓'):
   vals.length>1?depCurve(vals,'n',[k],'#',k):dvSvg(dvLabel(360,90,ok.length+' / '+r.rows.length)))+rsTable(r.rows,256);
}
function rsReplace(src,line,key,v){
 const rows=src.split('\n');
 labCheck(Number.isInteger(line)&&rows[line-1]&&/^[a-z][\w-]*$/i.test(key));
 const re=new RegExp('(^|\\s)('+key+'\\s*=\\s*)[-+]?(?:\\d+\\.?\\d*|\\.\\d+)(?:[eEdD][-+]?\\d+)?','i');
 labCheck(re.test(rows[line-1]),'Поле не найдено|Field not found|字段未找到');
 rows[line-1]=rows[line-1].replace(re,(_,a,b)=>a+b+v);
 return rows.join('\n');
}
researchLab({name:'seriesLab',title:'Серии ICECREM|ICECREM sweeps|ICECREM 参数扫描',
 hint:'Одна операция на строку, числовые поля. Для log задайте min max N. Расчёт показывает план, запуск выполняет очередь. На процесс резервируется оценка 32 МиБ.|One operation per line, numeric fields. Log uses min max N. Calculate previews jobs, Start runs them. Budget estimate is 32 MiB per worker.|每行一个操作，数值字段。对数取最小值、最大值和数量。计算预览，启动执行。每个线程预计32 MiB。',
 fields:[['recipe','ICECREM','GRID DXSI=.02 XMAX=3\nSUBSTR ELEM=B CONC=1e15\nIMPLANT ELEM=P ENERGY=60 DOSE=1e13\nPLOT'],
 ['la','Строка A|Line A|行 A',3,1,100],['ka','A','ENERGY'],['a','Aᵢ','40 60 80'],
 ['lb','Строка B|Line B|行 B',3,1,100],['kb','B','DOSE'],['b','Bᵢ','1e13 2e13 3e13'],
 ['mode','План|Design|设计',[['grid','A × B'],['log','log A × log B'],['zip','Aᵢ, Bᵢ']]],
 ['memory','MiB',64,32,512],['metric','Отклик|Response|响应',['peak_cm3','Xj_um','Rs_ohm','oxide_nm'].map(k=>[k,k])]],
 run(p){
  const axis=s=>{
   const a=s.split(/\s+/).map(Number);labCheck(s&&a.every(Number.isFinite));
   if(p.mode!=='log')return a;
   const [x,y,n]=a;labCheck(a.length===3&&x>0&&y>x&&Number.isInteger(n)&&n>=2&&n<=256);
   return trGrid(n,i=>x*(y/x)**(i/(n-1)));
  };
  const a=axis(p.a),b=axis(p.b),zip=p.mode==='zip',N=zip?a.length:a.length*b.length;
  labCheck(N<=256&&(!zip||a.length===b.length)&&(p.la!==p.lb||p.ka.toUpperCase()!==p.kb.toUpperCase()));
  labCheck(p.recipe.length<=8192&&p.recipe.split('\n').length<=100&&p.recipe.split('\n').every(l=>/^\s*(?:(?:GRID|SUBSTR|IMPLANT|ETCH|DEPOSIT|OXIDIZE|PLOT)\b.*)?$/i.test(l)));
  const rows=trGrid(N,i=>{
   const A=a[i%a.length],B=b[zip?i:Math.floor(i/a.length)];
   const text=rsReplace(rsReplace(p.recipe,p.la,p.ka,A),p.lb,p.kb,B);
   return {n:i+1,A,B,state:'pending',attempts:0,reused:false,oxide_nm:null,Xj_um:null,Rs_ohm:null,peak_cm3:null,text,message:''};
  });
  return {profile_ms:{},workers:Math.min(compactMode?1:4,N,Math.floor(p.memory/32)),nx:a.length,ny:b.length,rows};
 },view:rsSeriesView,
 setup({id,result,calculate}){
  let workers=[];
  const root=$('sheetRoot'),run=$('sheetRun');
  function refresh(){
   const r=result();$('sheetResult').innerHTML=rsSeriesView(r);
   run.disabled=workers.length>0;stop.disabled=!workers.length;
   abort.disabled=!r.rows.some(v=>v.state==='pending'||v.state==='running');
   start.disabled=retry.disabled=workers.length>0;
  }
  function halt(){
   for(const w of workers){
    w.onmessage=w.onerror=null;
    w.terminate();
   }
   workers=[];
   for(const row of result()?.rows||[])if(row.state==='running')row.state='pending';
   run.disabled=false;stop.disabled=true;start.disabled=retry.disabled=false;abort.disabled=false;
  }
  function launch(failed){
   if(workers.length||$('sheetJSON').disabled)return;
   const r=result(),queue=r.rows.filter(v=>v.state===(failed?'failed':'pending'));
   if(!queue.length)return;
   let active=0,completed=0,lastPaint=0;
   function next(w){
    if(!workers.includes(w))return;
    const row=queue.shift();
    if(row){
     row.state='running';row.attempts++;row.message='';active++;
     w.onmessage=({data})=>{
      if(!workers.includes(w))return;
      active--;completed++;const {times,...out}=data;Object.assign(row,out);if(times)r.profile_ms[row.n]=times;next(w);
     };
     w.onerror=e=>{e.preventDefault();w.onmessage({data:{state:'failed',message:e.message}})};
     w.postMessage({sweep:true,line:Math.min(r.input.la,r.input.lb),text:row.text});
    }else if(!active)halt();
    if(completed<=1||!active||performance.now()-lastPaint>=100){refresh();lastPaint=performance.now()}
   }
   try{
    for(let j=0;j<Math.min(r.workers,queue.length);j++)workers.push(solverWorker());
    workers.forEach(next);
   }catch(error){
    halt();refresh();
    $('sheetError').textContent=error.message;
   }
  }
  const start=rsButton('jobStart','Запуск / продолжить|Start / resume|开始 / 继续',()=>launch(false));
  const retry=rsButton('jobRetry','Повтор ошибок|Retry failed|重试失败项',()=>launch(true));
  const stop=rsButton('jobStop','Пауза|Pause|暂停',()=>{halt();refresh()});stop.disabled=true;
  const abort=rsButton('jobCancel','Отменить серию|Cancel sweep|取消扫描',()=>{
   if(!result()||$('sheetJSON').disabled)return;
   halt();
   for(const row of result().rows)if(row.state==='pending')row.state='cancelled';
   refresh();
  });
  run.addEventListener('click',()=>{abort.disabled=false});
  rsButton('jobEditor','Из редактора|From editor|从编辑器',()=>{halt();$(id('recipe')).value=$('editor').value;calculate()});
  $('sheetCSV').onclick=()=>matCurveCSV('series.csv',result().rows.map(({text,message,...r})=>r));
  root.addEventListener('input',halt,true);
  const observer=new MutationObserver(()=>{if(!root.isConnected||!$('dialog').open){halt();observer.disconnect()}});
  observer.observe($('dialog'),{subtree:true,childList:true,attributes:true,attributeFilter:['open']});
 }
});
