'use strict';
// Localized sheet shared by the chemistry and implantation exercises.
const labText=s=>s.split('|')[lang]??s;
const labColors=['#00796f','#1858a5','#c2471b','#934596','#84631b','#345469'];
function labNumber(v,digits=6){
  const n=Math.abs(v);
  return n>=1e5||n>0&&n<.001?v.toExponential(Math.min(digits-1,4)).replace(/\.?0+e/, 'e').replace('e+','e'):fmt(v,digits);
}
function labMetrics(values){
  return '<div class="labMetrics">'+Object.entries(values).map(([k,v])=>'<span>'+esc(k)+' <b>'+esc(v==null?'—':typeof v==='number'?labNumber(v):v)+'</b></span>').join('')+'</div>';
}
function labCheck(ok,why){
  if(!ok)throw new RangeError(why||'Проверьте поля и допустимые интервалы.|Check inputs and bounds.|请检查输入及范围。');
}
function labPlot(rows,x,lines,xlabel,ylabel,mark){
  const xs=rows.map(v=>v[x]),ys=lines.flatMap(([k])=>rows.map(v=>v[k])).filter(Number.isFinite);
  const a=Math.min(...xs),b=Math.max(...xs),c=Math.min(...ys),d=Math.max(...ys);
  labCheck(Number.isFinite(a+b+c+d)&&b>a);
  const X=u=>86+660*(u-a)/(b-a),Y=u=>206-163*(u-c)/(d-c||1);
  let svg='<svg viewBox="0 0 808 256" width="100%" style="max-height:310px;font-size:13px;fill:#28445d">';
  const txt=(x,y,t,anchor='middle')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'">'+esc(t)+'</text>';
  for(let i=0;i<=4;i++){
    const u=a+(b-a)*i/4,v=c+(d-c)*i/4;
    svg+='<path d="M'+X(u)+' 43V206M86 '+Y(v)+'H746" stroke="#d8e3ec"/>'+txt(X(u),225,labNumber(u,4));
    if(d!==c||!i)svg+=txt(78,Y(v)+4,labNumber(v,4),'end');
  }
  svg+=txt(413,249,xlabel)+txt(10,18,ylabel,'start');
  if(mark>=a&&mark<=b)svg+='<path d="M'+X(mark)+' 38V206" stroke="#bd590b" stroke-dasharray="5 3"/>';
  lines.forEach(([k,label,style],j)=>{
    const color=labColors[j%labColors.length],left=170+j*580/lines.length;
    const data=rows.filter(v=>Number.isFinite(v[k]));
    const dot=(x,y)=>'<circle cx="'+x+'" cy="'+y+'" r="2.6" fill="'+color+'"/>';
    svg+=(style==='points'?dot(left+10,15):'<path d="M'+left+' 15h20" stroke="'+color+'" stroke-width="3"/>')+txt(left+24,19,label,'start')+
      (style==='points'?data.map(r=>dot(X(r[x]).toFixed(2),Y(r[k]).toFixed(2))).join(''):
       '<polyline stroke="'+color+'" stroke-width="2" fill="none" points="'+data.map(r=>X(r[x]).toFixed(2)+','+Y(r[k]).toFixed(2)).join(' ')+'"/>');
  });
  return svg+'</svg>';
}
function labSheet({name,title,hint,fields,run,background,view,file,fileLimit=48000,rad,qual,sorting,assembly,bench,wires,areas,implant,transport,coating,litho,physics,device,nano,research,course,setup,mount,manual,asyncRun}){
  const id=k=>name+'_'+k;
  const inputs=fields.map(([k,label,v,min,max])=>{
    const t=esc(labText(label)),tag=' id="'+id(k)+'"';
    if(Array.isArray(v))return '<label>'+t+'<select'+tag+'>'+v.map(([key,s])=>opt(key,labText(s))).join('')+'</select></label>';
    if(typeof v==='string')return '<label class="labWide">'+t+'<textarea '+tag+' rows="3" maxlength="'+(k===file?fileLimit:48000)+'" spellcheck="false">'+esc(v)+'</textarea></label>';
    return '<label>'+t+'<input type="number" step="any" required '+tag+' min="'+min+'" max="'+max+'" value="'+(Math.abs(v)>=1e8?v.toExponential():v)+'"></label>';
  });
  dialog(labText(title),'<div class="scienceLab" id="sheetRoot"><small>'+esc(labText(hint))+'</small><div class="labGrid">'+inputs.join('')+
    '</div><div class="measureTools"><button id="sheetRun">'+labText('Рассчитать|Calculate|计算')+'</button><button id="sheetJSON">JSON ↓</button><button id="sheetCSV">CSV ↓</button><span id="sheetError" role="alert"></span></div><div id="sheetResult"></div></div>');
  if(rad||qual||sorting||assembly||bench||wires||areas||implant||transport||coating||litho||physics||device||nano||research||course){
    (rad?radMenu:qual?qualMenu:sorting?sortMenu:assembly?assemblyMenu:bench?benchMenu:wires?wireMenu:areas?areaMenu:course?courseMenu:research?researchMenu:nano?nanoMenu:device?deviceMenu:physics?physicsMenu:litho?lithoMenu:implant?implantMenu:coating?coatingMenu:transportMenu)($('sheetRoot'));
    $(name+'Lab').setAttribute('aria-current','page');
  }
  let result,job;
  const root=$('sheetRoot');
  $('sheetRun').setAttribute('aria-keyshortcuts','Control+Enter');
  root.addEventListener('keydown',event=>{
    if(event.defaultPrevented||event.isComposing||event.metaKey||chord(event)!==keyboardFixedKeys.sheet.calculate)return;
    event.preventDefault();
    if(!event.repeat)calculate();
  });
  const isCurrent=task=>job===task&&root.isConnected&&$('dialog').open;
  const invalidate=()=>{job?.stop();job=null;result=undefined;$('sheetError').textContent='';$('sheetCSV').disabled=$('sheetJSON').disabled=true;$('sheetResult').replaceChildren()};
  const fail=e=>{$('sheetError').textContent=e instanceof RangeError?labText(e.message):labText('Ошибка данных|Invalid data|数据错误')};
  function show(p,data){
      result={input:p,...data};
      JSON.stringify(result,(_,v)=>{labCheck(typeof v!=='number'||Number.isFinite(v));return v});
      $('sheetResult').innerHTML=view(result);
      if(mount)mount(result);
      if(p.seed!=null&&docs[active].seeds?.[name]!==p.seed){
        (docs[active].seeds??={})[name]=p.seed;
        scheduleDraft();
      }
      $('sheetJSON').disabled=result.exportable===false;$('sheetCSV').disabled=!result.rows?.length;
  }
  function calculate(){
    invalidate();
    try{
      const p={};
      for(const [k,label,v,min,max] of fields){
        const e=$(id(k));
        if(typeof v==='number'){
          const n=e.valueAsNumber;
          labCheck(n>=min&&n<=max,labText(label)+' ∈ ['+min+', '+max+']');p[k]=n;
        }else p[k]=e.value.trim();
      }
      const source=background?.(p,run);
      if(!source){
        if(!manual&&!asyncRun){show(p,run(p));return}
        const signal=new AbortController();
        const stop=dialogLifetime(root,()=>signal.abort());
        const current=job={stop};
        $('sheetResult').textContent=tr('wait');
        const finish=callback=>{
          if(!isCurrent(current)||signal.signal.aborted)return;
          stop();
          job=null;
          try{callback()}catch(e){invalidate();fail(e)}
        };
        Promise.resolve().then(()=>run(p,signal.signal)).then(
          data=>finish(()=>show(p,data)),
          error=>finish(()=>fail(error)));
        return;
      }
      $('sheetResult').textContent=tr('wait');
      const current=job=dialogWorker(root,source);
      const complete=callback=>{
        if(!isCurrent(current))return;
        invalidate();
        try{callback()}catch(e){fail(e)}
      };
      current.task.onmessage=({data})=>complete(()=>{
        if(data.error)throw new RangeError(data.error);
        show(p,data.result);
      });
      current.task.onerror=e=>complete(()=>fail(e));
      current.task.postMessage(p);
    }catch(e){invalidate();fail(e)}
  }
  $('sheetRoot').oninput=invalidate;
  if(file){
    const dest=$(id(file)),upload=document.createElement('input');
    upload.type='file';upload.accept=name==='ted'||file==='spec'?'.json':'.csv,.txt,.dat';upload.id='sheetFile';
    dest.parentElement.after(upload);
    upload.onchange=async()=>{
      const f=upload.files[0];if(!f)return;
      if(f.size>fileLimit){invalidate();$('sheetError').textContent='max '+fileLimit/1000+' kB';return}
      const content=await f.text();
      if(dest.isConnected&&upload.files[0]===f){dest.value=content;if(manual)invalidate();else calculate()}
    };
  }
  $('sheetRun').onclick=calculate;
  $('sheetJSON').onclick=()=>download(name+'.json',JSON.stringify(result,null,2),'application/json');
  $('sheetCSV').onclick=()=>matCurveCSV(name+'.csv',result.rows);
  if($(id('seed'))&&docs[active].seeds?.[name]!=null)$(id('seed')).value=docs[active].seeds[name];
  if(setup)setup({id,calculate,invalidate,result:()=>result});
  if(manual)invalidate();else calculate();
  $('content').scrollTop=0;
}
function labMenu(target,items){
  const menu=document.createElement('div');menu.className='measureTools labMenu';
  for(const [id,build] of Object.entries(items)){
    const b=document.createElement('button');b.id=id;b.textContent=labText(build.title);b.onclick=build.open??(()=>labSheet(build));menu.append(b);
  }
  const search=document.createElement('input'),list=document.createElement('div');
  search.type='search';search.placeholder=labText('Найти инструмент|Find tool|查找工具');
  search.setAttribute('aria-label',search.placeholder);
  list.className='labList';
  list.append(...menu.children);menu.append(search,list);
  const buttons=[...list.children];
  search.oninput=e=>{
    e.stopPropagation();
    const term=search.value.trim().toLowerCase();
    for(const b of buttons)b.hidden=!(items[b.id].title+' '+b.id).toLowerCase().includes(term);
  };
  search.onkeydown=e=>{
    if(e.key==='Escape'&&search.value){e.preventDefault();e.stopPropagation();search.value='';search.dispatchEvent(new Event('input'))}
    const first=buttons.find(b=>!b.hidden);
    if(e.key==='Enter'){e.preventDefault();first?.click()}
    if(e.key==='ArrowDown'){e.preventDefault();first?.focus()}
  };
  list.onkeydown=e=>{
    const dir=e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0;
    if(!dir)return;
    e.preventDefault();
    const visible=buttons.filter(b=>!b.hidden);
    (visible[visible.indexOf(e.target)+dir]||search).focus();
  };
  target.prepend(menu);
  requestAnimationFrame(()=>{
    const active=list.querySelector('[aria-current=page]');
    if(active&&active.isConnected)list.scrollTop=Math.max(0,active.offsetTop-list.clientHeight/2);
  });
}
