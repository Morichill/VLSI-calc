'use strict';
let debugStop=null,lastOrigin=null;
Object.assign(strings,{
 macroTrace:'Раскрытие и отладка макросов|Macro expansion and debugging|宏展开与调试',
 paused:'Остановлено|Stopped|已暂停',breakHere:'Рассчитать до строки|Run through line|运行到行',leaveMacro:'До выхода из макроса|Step out of macro|跳出宏',
 expandSave:'Сохранить раскрытый ICE|Save expanded ICE|保存展开的 ICE',macroSyntax:'Расширение VLSI Studio. Объявление в .mac и вызов в .ice|VLSI Studio extension. Declaration in .mac and call in .ice|VLSI Studio 扩展。宏定义与调用',
 condition:'Условие остановки|Break condition|断点条件',breakIf:'Найти и остановиться|Run until match|运行到匹配项',noMatch:'Условие не выполнено|No matching command|无匹配命令',stack:'Стек вызовов|Call stack|调用栈',
});
function originLabel(row){return row.stack.map((f,j)=>f.file+' #'+f.number+' · '+(row.stack[j+1]?.callsite||row.line)).join(' → ')}
function macroTraceRows(ops,rows,onSelect){
  const list=$('traceRows'),size=100;
  let first=-1,current;
  function select(index,focus=false){
    const start=Math.floor(index/size)*size;
    if(first!==start){
      first=start;
      list.innerHTML=ops.slice(start,start+size).map((op,i)=>{
        const row=rows[op.line];
        return '<button data-trace="'+(start+i)+'"><small>'+(op.line+1)+' · '+esc(row.file)+' #'+row.number+' · '+row.line+'</small>'+esc(op.raw)+'</button>';
      }).join('');
      $('tracePrevious').disabled=start===0;
      $('traceNext').disabled=start+size>=ops.length;
      $('traceRange').textContent=(start+1)+'–'+Math.min(start+size,ops.length)+' / '+ops.length;
    }
    current?.classList.remove('active');
    current?.removeAttribute('aria-current');
    current=list.children[index-start];
    current.classList.add('active');
    current.setAttribute('aria-current','true');
    if(focus)current.focus({preventScroll:true});
    current.scrollIntoView({block:'nearest'});
    onSelect(index);
  }
  $('tracePages').hidden=ops.length<=size;
  $('tracePrevious').onclick=()=>select(first-size,true);
  $('traceNext').onclick=()=>select(first+size,true);
  list.onclick=e=>{
    const item=e.target.closest('[data-trace]');
    if(item)select(+item.dataset.trace);
  };
  list.onkeydown=e=>{
    const index=Number(e.target.dataset.trace);
    if(!Number.isInteger(index)||e.altKey||e.ctrlKey||e.metaKey)return;
    const target={ArrowUp:index-1,ArrowDown:index+1,PageUp:index-size,PageDown:index+size,Home:0,End:ops.length-1};
    if(!Object.hasOwn(target,e.key))return;
    e.preventDefault();select(Math.max(0,Math.min(ops.length-1,target[e.key])),true);
  };
  return select;
}
function traceDialog(){
  commitFields();
  let trace;
  try{trace=expandICE($('editor').value,files,iceKey,fileName,true)}
  catch(e){
    const line=Number(e.message.split('|')[0])-1;
    const text=sourceLines()[line];
    if(text===undefined)return dialog(tr('macroTrace'),'<pre>'+esc(e.message)+'</pre>');
    dialog(tr('macroTrace'),'<p role="alert">'+esc(errorMessage(e.message))+'</p><pre>'+esc(text)+'</pre>'+btn('traceFix','fix',true));
    $('traceFix').onclick=()=>{
      $('dialog').close();switchView('code');jumpToken(line,0,text.length);
    };
    return;
  }
  const rows=trace.lines;
  const ops=parseOperations(trace.text);
  if(!ops.length)return dialog(tr('macroTrace'),tr('blank'));
  dialog(tr('macroTrace'),'<details><summary>'+tr('macroSyntax')+'</summary><pre>#@param D:length=100nm\n#@local X:length={{D}}\nDEPOSIT OXTHI={{X}}\n\nMACRO FILE=step.mac D=150nm</pre></details>'+
    '<div id="tracePages"><button id="tracePrevious">← '+labText('Назад|Previous|上一页')+'</button> <span id="traceRange" role="status"></span> <button id="traceNext">'+labText('Далее|Next|下一页')+' →</button></div>'+
    '<div id="traceRows"></div><b>'+tr('stack')+'</b><pre id="callStack"></pre><div class="actions">'+btn('stepThrough','breakHere')+btn('stepOut','leaveMacro')+'</div>'+
    '<h3>'+tr('condition')+'</h3><div class="actions"><input id="condition" placeholder="TEMP >= 1000oC" value="CALL = 2">'+btn('runIf','breakIf',true)+'</div><p id="matchNote"></p><div class="actions">'+btn('saveExpanded','expandSave')+macroPageControl()+'<button id="winExport">Win386 · .ice</button></div><p id="winExportError" role="alert"></p>');
  let index=0;
  const select=macroTraceRows(ops,rows,i=>{
    index=i;const row=rows[ops[i].line],frame=row.stack.at(-1);
    const active=frame.bindings.filter(b=>b.line<row.line);
    $('callStack').textContent=originLabel(row)+'\n'+active.map(b=>b.key+'='+b.value).join(' · ');
    $('stepOut').disabled=row.stack.length===1;
  });
  select(Math.max(0,ops.findIndex(op=>op.line===(debugStop??navigation().point)?.line)));
  function execute(i,out=false){
    const op=ops[i],row=rows[op.line],frame=row.stack.at(-1);
    const limit=out?frame.end:op.end+1;
    const line=out?ops.findLast(o=>o.line<limit).line:op.line;
    const last=rows[line];
    $('dialog').close();switchView('visual');
    run(null,null,{limit,line,out,label:last.file+' #'+last.number+' · '+last.line});
  }
  $('stepThrough').onclick=()=>execute(index);
  $('stepOut').onclick=()=>execute(index,true);
  $('runIf').onclick=()=>{
    const m=$('condition').value.trim().match(/^([\w/-]+)\s*(>=|<=|!=|==|=|>|<)\s*(.+)$/);
    if(!m)return $('matchNote').textContent=tr('SYNTAX');
    const k=m[1].toUpperCase();
    const lookup=new Map();
    const i=ops.findIndex(op=>{
      const row=rows[op.line];
      if(op.line<(debugStop?.limit||0))return false;
      const meta={CALL:row.number,FILE:row.file,LINE:row.line,CMD:op.cmd};
      let value;
      if(Object.hasOwn(meta,k))value=meta[k];
      else if(Object.hasOwn(op.p,k))value=op.p[k];
      else{
        const frame=row.stack.at(-1);
        if(!lookup.has(frame))lookup.set(frame,frame.bindings.find(b=>b.key===k));
        const binding=lookup.get(frame);
        if(!binding||binding.line>=row.line)return false;
        value=binding.value;
      }
      let a=String(value),b=m[3];
      const x=splitValue(a),y=splitValue(b);
      if(x&&y){
        const unitX=canonicalUnit(x[2]||fieldSpec(op.cmd)[k]||''),unitY=canonicalUnit(y[2]||unitX);
        if(unitX!==unitY&&!Object.values(unitChoices).some(set=>set.includes(unitX)&&set.includes(unitY)))return false;
        a=+x[1].replace(/[Dd]/,'e')*(unitScale[unitX]||1);b=+y[1].replace(/[Dd]/,'e')*(unitScale[unitY]||1);
      }else if(!['==','=','!='].includes(m[2]))return false;
      return {'=':a===b,'==':a===b,'!=':a!==b,'>':a>b,'<':a<b,'>=':a>=b,'<=':a<=b}[m[2]];
    });
    if(i<0)$('matchNote').textContent=tr('noMatch');else execute(i);
  };
  const page=$('macroEncoding'),problem=$('winExportError');
  page.value=macroOutputPage(routeFileEncoding);
  page.onchange=()=>{problem.textContent=''};
  $('winExport').onclick=()=>{
    try{saveWinArchive(fileName.replace(/\.ice$/i,'')+'-win386.ice',winExport(trace,page.value),page.value)}
    catch(error){problem.textContent=macroExportError(error)}
  };
  $('saveExpanded').onclick=()=>download(fileName.replace(/\.ice$/i,'')+'-expanded.ice',trace.text);
}
Object.assign(strings,{
 debuggerLabel:'Отладчик процесса|Process debugger|工艺调试器',nodeIndex:'Номер узла с 1|Node number from 1|节点编号从 1 开始',watchStart:'Запустить наблюдение|Run with watch|监控运行',
 thicknessTarget:'Стоп при пересечении SiO₂, нм|Stop on SiO₂ crossing, nm|SiO₂ 阈值，nm',thresholdHit:'Пересечение толщины SiO₂|SiO₂ thickness crossed|SiO₂ 厚度越过阈值',
 stopReason:'Причина завершения|Stop reason|停止原因',tickLog:'Внутренние шаги OXID2|OXID2 internal time steps|OXID2 内部时间步',resumeSTA:'Ветвь от снимка STA|Branch from STA checkpoint|从 STA 快照分支',repeatLast:'Повтор до последней успешной операции|Replay through last successful operation|重放至最后成功的操作',
 watchHelp:'Контроль после операций с профилем. Пустой порог отключает остановку. Время OXID2 дано в минутах, сохраняются первые 5000 шагов каждой операции.|Checked after profile operations. Leave the threshold empty to disable stopping. OXID2 time is in minutes, up to 5000 steps per operation.|每次工艺操作后检查。阈值留空则不停。OXID2 时间以分钟为单位，每个操作最多记录 5000 步。',
 warningOnly:'Только предупреждения|Warnings only|仅警告',nodeMissing:'Узел или примесь отсутствует|No such node or element|缺少节点或杂质',debugVersion:'Версия сценария|Recipe version|脚本版本',
});
function resumeCheckpoint(file,record){
  addRoutes([{name:'resume-'+fileName,changed:true,branch:fileName+' · STA',
    source:'STAT-R FILE="'+file.name+'"\n'+record.suffix,files:{...files,[file.name]:file.text}}]);
}
function debugDialog(){
  const trace=docs[active].trace,events=trace?.events||[],watch=trace?.watch;
  const rows=trace?.expanded?.lines;
  const idx=trace?.reason.split('|')[0];
  const proc={IMPLANT:'IMPLAN',OXIDIZE:'OXIDI',DEPOSIT:'DEPOS',EPITAXY:'EPI',DATA:'DATA','STAT-R':'DLSTAT'};
  dialog(tr('debuggerLabel'),'<p>'+tr('watchHelp')+'</p><div class="actions"><select id="watchElem">'+['B','P','Sb','As','Ga','Al'].map(x=>opt(x,x)).join('')+'</select><label>'+tr('nodeIndex')+' <input id="watchNode" type="number" min="1" max="400" value="'+(watch?.node||12)+'"></label></div>'+
    '<label class="row">'+tr('thicknessTarget')+'<input type="number" min="0" step="any" id="threshold" value="'+(watch?.threshold??'')+'"></label>'+btn('startWatch','watchStart',true)+
    (trace?'<h3>'+tr('stopReason')+'</h3><p id="reason">'+esc(trace.reason)+'</p>'+
      '<details><summary>'+tr('debugVersion')+' · '+esc(trace.date)+'</summary><pre>'+esc(trace.source)+'</pre></details>'+
      (rows?.[idx-1]?'<details><summary>'+tr('details')+'</summary><pre>'+esc(originLabel(rows[idx-1])+'\n'+rows[idx-1].text+'\n'+trace.reason.split('|').join(' → '))+'</pre></details>':'')+
      '<div class="actions"><select id="procedureFilter">'+opt('',tr('all'))+[...new Set(events.map(e=>proc[e.cmd]||e.cmd))].map(k=>opt(k,k)).join('')+'</select>'+checkBox('onlyWarning',tr('warningOnly'),false)+'</div>'+
      '<div id="watchTable"></div><div id="watchDetail"></div>'+btn('replayLast','repeatLast'):''));
  $('watchElem').value=watch?.element||'B';
  $('startWatch').disabled=!!worker;
  $('startWatch').onclick=()=>{
    if(!$('watchNode').value||!$('watchNode').reportValidity()||!$('threshold').reportValidity())return;
    const opts={node:$('watchNode').valueAsNumber,element:$('watchElem').value,threshold:$('threshold').value?$('threshold').valueAsNumber:null};
    $('dialog').close();switchView('visual');run(null,null,null,opts);
  };
  if(!trace)return;
  const byLine=new Map(rows?parseOperations(trace.expanded.text).map(op=>[op.line,op]):[]);
  const describe=v=>v.value==null?'—':exp(v.value);
  const show=e=>{
    const row=rows[e.line-1],end=byLine.get(e.line-1).end;
    $('watchDetail').innerHTML='<p>'+esc(originLabel(row))+'</p><p>'+esc(row.text)+'</p>'+
      '<p>'+tr('nodes')+' · '+e.before.n+' → '+e.after.n+'</p>'+
      (e.warning?'<p class="lost">'+tr(e.warning==='NODE'?'nodeMissing':'LIMIT')+'</p>':'')+
      (e.times.length?'<details id="ticks"><summary>'+tr('tickLog')+' · '+e.times.length+'</summary><pre>t [min]       Δt [min]\n'+e.times.map(([t,dt])=>fmt(t,7)+'\t'+fmt(dt,7)).join('\n')+'</pre></details>':'')+
      (e.after.n&&e.cmd!=='GRID'?btn('resume','resumeSTA'):'');
    if($('resume')){
      $('resume').disabled=!!worker||trace.source!==$('editor').value||JSON.stringify(trace.fs)!==JSON.stringify(files);
      $('resume').onclick=()=>{
        const suffix=rows.slice(end+1).map(r=>r.text).join('\n');
        const source=rows.slice(0,end+1).map(r=>r.text).join('\n')+'\nPLOT';
        const index=parseOperations(source).filter(b=>['PRINT','PLOT'].includes(b.cmd)).length-1;
        $('dialog').close();
        run({source,index,resume:true,suffix,name:'snapshot-'+Date.now()+'.sta',mode:'save: internal status file'});
      };
    }
  };
  function update(){
    const list=events.filter(e=>(!$('onlyWarning').checked||e.warning)&&(!$('procedureFilter').value||(proc[e.cmd]||e.cmd)===$('procedureFilter').value));
    $('watchTable').innerHTML='<table><tr><th>№</th><th>ICE</th><th>SiO₂ · nm</th><th>'+watch.element+' ['+watch.node+'] · cm⁻³</th></tr>'+
      list.map((e,i)=>'<tr><td>'+e.line+'</td><td><button data-event="'+i+'">'+esc(proc[e.cmd]||e.cmd)+(e.warning?' ⚠':'')+'</button></td><td>'+fmt(e.before.oxide)+' → '+fmt(e.after.oxide)+'</td><td>'+describe(e.before)+' → '+describe(e.after)+'</td></tr>').join('')+'</table>';
    $('watchDetail').textContent='';
    if(list.length)show(list.at(-1));
    for(const el of $('watchTable').querySelectorAll('button'))el.onclick=()=>show(list[+el.dataset.event]);
  }
  $('onlyWarning').onchange=$('procedureFilter').onchange=update;update();
  $('replayLast').disabled=!!worker||!events.length;
  $('replayLast').onclick=()=>{
    const end=byLine.get(events.at(-1).line-1).end;
    $('dialog').close();
    addRoutes([{name:'replay-'+fileName,source:rows.slice(0,end+1).map(r=>r.text).join('\n'),files:{...trace.fs},changed:true}]);
  };
}
