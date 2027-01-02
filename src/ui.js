'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={
  undo:'M9 5l-6 6 6 6M3 11h11q7 0 7 8',redo:'M15 5l6 6-6 6M21 11H10q-7 0-7 8',
  up:'M12 21V3M5 10l7-7 7 7',down:'M12 3v18M5 14l7 7 7-7',copy:'M8 8h13v13H8zM4 16H3V3h13v1',trash:'M4 6h16M6 6l1 15h10l1-15M9 6V3h6v3M10 10v7M14 10v7',
  folder:'M3 19V5h7l2 3h9v11z M3 19l3-8h16l-3 8z',
  save:'M4 3h12l5 5v13H4z M8 3v6h8V3 M8 21v-8h9v8',
  code:'M7 7l-5 5 5 5 M17 7l5 5-5 5 M14 4l-4 16',
  steps:'M8 5h13M8 12h13M8 19h13M3 5h1M3 12h1M3 19h1',
  table:'M3 4h18v16H3z M3 9h18M3 14h18M10 9v11',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 17h.01',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',close:'M5 5l14 14M5 19L19 5',
  plus:'M12 4v16M4 12h16',next:'M9 6l6 6-6 6',play:'M6 4l14 8-14 8z',stop:'M5 5h14v14H5z',
  PLOT:'M3 3v17h18M6 15l5-6 4 3 6-8',GRID:'M3 3h18v18H3z M3 9h18M3 15h18M9 3v18M15 3v18',
  DATA:'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0v12a8 3 0 1 0 16 0V6 M4 12a8 3 0 1 0 16 0',
  PARAMS:'M4 6h16M4 12h16M4 18h16M9 4v4M15 10v4M7 16v4',OXIDIZE:'M10 14V5a2 2 0 1 1 4 0v9a4 4 0 1 1-4 0M12 17v1M17 6h3M17 10h2',
  IMPLANT:'M5 4v10l-3-3M5 14l3-3M16 4v10l-3-3M16 14l3-3M2 19h20',
  TITLE:'M4 8V4h16v4M12 4v16M8 20h8',SUBSTR:'M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5'
};
function icon(id){return '<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="'+(icons[id]||icons.SUBSTR)+'"/></svg>'}
const templates={
  GRID:'DXSI=0.01um XMAX=3um',SUBSTR:'ORNT=100 ELEM=Boron CONC=1e15cm^-3',IMPLANT:'ELEM=Phosphorus ENERGY=150keV DOSE=1e15cm^-2',
  OXIDIZE:'TEMP=1000oC TIME=30min TRTE=0oC/min MODE="Inert ambient"',EPITAXY:'ELEM=Phosphorus TEMP=1050oC TIME=18min GROWTHR=0.2um/min DOTPRES=1e-6bar',
  DEPOSIT:'OXTHI=0.2um',ETCH:'OXTHI=0.01um',DMODEL:'ELEM=Aluminium MODE="Standard diffusion model" SIDC=2.1e10um^2/min',
  XMODEL:'MODE="Dry oxidation" MODEL="Deal-Grove oxidation model"',PDMODEL:'PDEF=TRUE I-V-EQ=TRUE',
  DATA:'FILE=ex8.rf1 MODE="Load: Experimental profiles"',PARAMS:'NDEC=6 TOTAL=TRUE',PLOT:'PAPER=TRUE',PRINT:'ALL=TRUE',DOCUMENT:'N-MODEL="Masetti et al." P-MODEL="Masetti et al." NSS=5e10cm^-2',
  SENSITIV:'DO=TRUE',OPTIMIZE:'OXTHI=0.08um ACCUR=0.01 MXSTEP=40',TITLE:'TITLE="ICECREM"',COMMENT:'',END:''
};
const recipe=cmd=>cmd.padEnd(9)+templates[cmd];
examples['lab.ice']=['GRID','SUBSTR','IMPLANT','PARAMS','PLOT','OXIDIZE','PLOT'].map(k=>k==='PARAMS'?'PARAMS NDEC=7':recipe(k)).join('\n');
examples['new.ice']=['GRID','SUBSTR','PLOT'].map(recipe).join('\n');
examples['fit.ice']=['GRID','SUBSTR','DOCUMENT'].map(recipe).join('\n')+'\nDEPOSIT OXTHI=0.05um[S]\nPLOT\nSENSITIV DO=TRUE\nOPTIMIZE OXTHI=0.08um ACCUR=0.005 MXSTEP=30';
let files=Object.create(null);
const presets=['ex8','ex7','ex9','lab','fit','new'];
const compactMode=window.studioDesktop?.compact??(navigator.deviceMemory<=4||navigator.hardwareConcurrency<=2);
// The desktop package ships the same source as a worker entry point.
// Portable HTML keeps one immutable URL. No mutable solver state is shared.
const solverCache={size:0,limit:2*1024*1024,url:null};
function solverWorker(){
  if(window.studioDesktop?.externalSolver)return new Worker('./solver.js');
  if(solverCache.url)return new Worker(solverCache.url);
  const source=new Blob(Array.from($('worker').childNodes,node=>node.data),{type:'text/javascript'});
  const url=URL.createObjectURL(source);
  try{
    const instance=new Worker(url);
    if(source.size<=solverCache.limit)Object.assign(solverCache,{size:source.size,url});
    return instance;
  }finally{if(!solverCache.url)URL.revokeObjectURL(url)}
}
let lang=classroomProfile?classroomProfileLocales.indexOf(classroomProfile.locale):0, preset='ex8', fileName='ex8.ice', visual=true, changed=false,worker=null,result=null,table=false,log=true;
let hidden=new Set(), lastError='',progress='', markers=[], labels=[], current=null;
const tr=k=>strings[k]?.split('|')[lang]??k;
const opt=(v,s)=>'<option value="'+esc(v)+'">'+esc(s)+'</option>';
const fmt=(x,n=3)=>Number(x.toPrecision(n)).toString();
const exp=x=>x===0?'0':x.toExponential(2).replace('+','');
const time=s=>s?.replace('min',' '+tr('min'));
function download(name,content,type='text/plain'){
  const a=document.createElement('a');
  const blob=content instanceof Blob?content:new Blob([content],{type:type+';charset=utf-8'});
  a.href=URL.createObjectURL(blob);
  a.download=name.replace(/^.*[\\/]/,'');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
function bindStudioLinks(container,status){
  if(!window.studioDesktop?.openHttpsLink)return;
  for(const anchor of container.querySelectorAll('[data-studio-link]')){
    anchor.onclick=async event=>{
      if(!event.isTrusted)return;
      event.preventDefault();
      try{await window.studioDesktop.openHttpsLink(anchor.href)}
      catch(error){if(status.isConnected)status.textContent=error.message}
    };
  }
}
let dialogOpener;
function dialog(label,html){
  const modal=$('dialog');
  if(!modal.open)dialogOpener=document.activeElement;
  $('dialogTitle').textContent=label;$('content').innerHTML=html;modal.showModal();
  if(!modal.contains(document.activeElement))$('close').focus({preventScroll:true});
}
function keyboardTabStops(root){
  return [...root.querySelectorAll('button,input,textarea,select,summary,a[href],[tabindex]')]
   .filter(el=>el.tabIndex>=0&&!el.matches(':disabled')&&!el.closest('[inert]')&&
     el.getClientRects().length&&getComputedStyle(el).visibility==='visible')
   .sort((a,b)=>(a.tabIndex||Infinity)-(b.tabIndex||Infinity));
}
function keepDialogFocus(event){
  if(event.defaultPrevented||event.key!=='Tab'||event.altKey||event.ctrlKey||event.metaKey)return;
  const tabs=keyboardTabStops(event.currentTarget);
  if(!tabs.length)return;
  const reverse=event.shiftKey;
  const edge=reverse?tabs[0]:tabs.at(-1),next=reverse?tabs.at(-1):tabs[0];
  if(edge!==document.activeElement&&tabs.includes(document.activeElement))return;
  event.preventDefault();next.focus();
}
$('dialog').addEventListener('keydown',keepDialogFocus);
// Only the active visualization owns a playback callback. Replacing the
// dialog drops it even when the previous content did not receive a close.
function pauseMotion(){
  $('content').querySelector('[data-motion]')?.dispatchEvent(new Event('pause-motion'));
}
window.studioDesktop?.onPauseMotion?.(locked=>{pauseMotion();if(locked){clearChartPointer();saveDraft()}});
document.addEventListener('visibilitychange',()=>{if(document.hidden){pauseMotion();clearChartPointer()}});
// Release resources when a sheet is closed or replaced.
function dialogLifetime(root,dispose,modal=$('dialog')){
  const watcher=new MutationObserver(()=>{if(!root.isConnected||!modal.open)stop()});
  function stop(){
    watcher.disconnect();
    dispose();
  }
  watcher.observe(modal===$('dialog')?$('content'):modal,{childList:true});
  watcher.observe(modal,{attributes:true,attributeFilter:['open']});
  return stop;
}
function dialogWorker(root,source){
  const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
  let task;
  try{task=new Worker(url)}finally{URL.revokeObjectURL(url)}
  return {task,stop:dialogLifetime(root,()=>task.terminate())};
}
$('close').onclick=()=>$('dialog').close();
// Closing a modal does not detach its children. Release large, transient
// views without touching a replacement dialog opened in the same event.
$('dialog').addEventListener('close',()=>{
  if($('dialog').open)return;
  if(dialogOpener?.isConnected&&document.activeElement===document.body)dialogOpener.focus({preventScroll:true});
  dialogOpener=null;
  if($('content').querySelector('#jobStart,#editLog,#waferSketch,#crossView,#compareLab,#simsSrp_data,#maskFile,#meshBlocks,#tradeRoute,#bookHTML,#matPanel')){
    $('content').replaceChildren();
  }
});
function staticLabels(){
  document.documentElement.lang=['ru','en','zh-Hans'][lang];
  for(const el of document.querySelectorAll('[data-t],[data-i]')){
    el.innerHTML=(el.dataset.i?icon(el.dataset.i):'')+(el.dataset.t?tr(el.dataset.t):'');
    if(el.dataset.tip)el.title=el.ariaLabel=tr(el.dataset.tip);
  }
  renderTabs();
  $('example').innerHTML=presets.map(id=>opt(id,tr(id))).join('')+(!preset?opt('',fileName):'');
  $('example').value=preset;
  const q=$('quantity').value||'total';
  $('quantity').innerHTML=['total','active','both','fraction','signedNet','net','configured',...Object.keys(units)].map(id=>opt(id,tr(id))).join('');
  $('quantity').value=q;
  $('quantity').ariaLabel=tr('conc');$('example').ariaLabel=tr('recipe');$('stage').ariaLabel=tr('stage');$('stage').title=tr('plotKeys');
  $('filter').placeholder=tr('filter');flow();statusText();stages();draw();
}
$('lang').onchange=()=>{
 if(edited)$('apply')?.click();
 lang=$('lang').selectedIndex;
 if(classroomProfile)try{classroomStore.setItem('vlsi.language',classroomProfileLocales[lang])}catch{}
 staticLabels();
};
function blocks(){return parseOperations($('editor').value)}
function flow(){
  const rows=blocks();markers=[];let last='',stage=0;
  // Limit temporary markup during language changes on long routes.
  const tree=$('flow');
  tree.replaceChildren();
  let batch='';
  rows.forEach(({cmd,p,raw,line},j)=>{
    const rate=parseFloat(p.TRTE)||0;
    let label=tr(cmd),sub=p.ELEM||p.FILE||p.TITLE||cmd;
    if(cmd==='OXIDIZE'&&(!p.MODE||p.MODE==='Inert ambient')){
      label=tr(rate>0?'heat':rate<0?'cool':'hold');
      if(!rate)last=time(p.TIME);
    }
    if(cmd==='DATA'||cmd==='TITLE')last='';
    if(cmd==='OXIDIZE'&&p.MODE&&p.MODE!=='Inert ambient')last=time(p.TIME);
    if(cmd==='DEPOSIT'||cmd==='ETCH')last=tr(cmd);
    if(cmd==='EPITAXY'||cmd==='IMPLANT')last=tr(cmd);
    if(cmd==='GRID')sub=[p.DXSI,p.XMAX].join('  /  ').replaceAll('um',' '+tr('um'));
    if(p.TEMP)sub=[p.TEMP.replace('oC',' °C'),time(p.TIME),rate?p.TRTE.replace('oC/min',' °C/'+tr('min')):''].filter(Boolean).join(' · ');
    if(cmd==='IMPLANT')sub=p.ELEM+' · '+(p.ENERGY||p['SI-RANG']);
    if(cmd==='PARAMS')sub=p.REFFIL||'NDEC = '+(p.NDEC||6);
    if(cmd==='PLOT'||cmd==='PRINT'){
      markers.push(last||(!stage?tr('initial'):tr('stage')+' '+(stage+1)));
      sub=tr('savepoint')+' '+(++stage);
    }
    batch+='<button class="op '+esc(cmd)+'" data-line="'+line+'" data-index="'+j+'" title="'+esc(raw)+'"><i>'+icon(cmd)+'</i><span><b>'+esc(label)+'</b><small>'+esc(sub)+'</small></span>'+icon('next')+'</button>';
    if((j+1)%32===0||j===rows.length-1){
      tree.insertAdjacentHTML('beforeend',batch);batch='';
    }
  });
  if(!rows.length)tree.innerHTML='<p class="muted">'+tr('blank')+'</p>';
  for(const el of $('flow').querySelectorAll('button'))el.onclick=()=>{
    if(edited)$('apply')?.click();
    if(!visual)jumpToken(+el.dataset.line,0,0);
    edit(blocks()[+el.dataset.index]);
  };
  enhanceRoute(rows);syncCode();filterTree();edit(rows.find(b=>b.line===focused)??rows.find(b=>b.p.TIME&&!parseFloat(b.p.TRTE))??rows[0]);
}
function edit(b){
  stopMini();$('inspector').onchange=null;
  focused=b?.line;
  for(const el of $('flow').children)el.classList.toggle('selected',el.dataset.index!==undefined&&Number(el.dataset.line)===focused);
  $('stepNumber').textContent=b?'№ '+(b.line+1):'';
  if(!b){edited=false;$('inspector').innerHTML='';$('inspector').onkeydown=null;$('remove').disabled=true;return}
  const dirtyBefore=changed;
  $('remove').disabled=false;
  edited=false;const {cmd,p}=b, keys=Object.keys(p), raw=iceFields(b.raw).length!==keys.length||!keys.length||cmd==='COMMENT'||!Object.hasOwn(templates,cmd)&&cmd!=='TITLE';
  const fields=keys.map((k,j)=>{
    let choices=[],values=[];
    if(k==='ELEM'){values='Boron;Phosphorus;Antimony;Arsenic;Gallium;Aluminium;BF2'.split(';');choices=tr('materials').split(';')}
    if(k==='MODE'&&cmd==='OXIDIZE'){values=strings.oxModes.split('|')[1].split(';');choices=tr('oxModes').split(';')}
    if(k==='N-MODEL'||k==='P-MODEL'){
      values=modelNames.filter((v,i)=>i&&(k==='P-MODEL'?![2,5].includes(i):i!==3));choices=values
    }
    if(k==='MODE'&&cmd==='DATA'){
      values=['Load: Experimental profiles','Load: Internal status file','Load: Profiles for high-temperature II','Load: COMPOSITE & COMPOWER format','Save: Experimental data format','Save: Internal status file','Save: Philips device interface','Save: COMPOSITE & COMPOWER format'];
      choices=tr('formats').split(';');
    }
    const selected=values.findIndex(v=>v.toLowerCase()===p[k].toLowerCase());
    return '<label class="row"><span title="'+esc(k)+'">'+esc(tr(k))+'</span>'+(selected<0?'<input id="field'+j+'" value="'+esc(p[k])+'">':'<select id="field'+j+'">'+values.map((v,i)=>opt(v,choices[i])).join('')+'</select>')+'</label>';
  });
  $('inspector').innerHTML='<h3>'+icon(cmd)+esc(tr(cmd))+'</h3><div class="tag">'+esc(cmd)+'</div>'+(raw?'<textarea id="raw">'+esc(b.raw)+'</textarea>':fields.join(''))+
    '<div class="actions"><button id="apply">'+tr('apply')+'</button></div>';
  if(!raw)keys.forEach((k,j)=>{const el=$('field'+j);if(el.tagName==='SELECT')el.value=[...el.options].find(o=>o.value.toLowerCase()===p[k].toLowerCase()).value});
  const discard=document.createElement('button');
  discard.id='cancelEdit';discard.textContent=labText('Отменить правки|Discard edits|放弃修改');
  discard.onclick=()=>editorCancel(b,dirtyBefore);
  $('apply').after(discard);
  $('inspector').onkeydown=e=>{
    if(e.key==='Escape'&&!e.isComposing&&edited){e.preventDefault();e.stopPropagation();discard.click()}
  };
  $('remove').onclick=()=>replace(b,[]);
  $('apply').onclick=()=>{
    edited=false;
    const txt=inspectorText();
    replace(b,[txt])
  };
  inspectorText=()=>{
    if(raw)return $('raw').value;
    return formText(b,keys);
  };
  if(!raw)decorateFields(b,keys);
}
function replace(b,insert){
  const amend=recording?.pending===b.line&&b.end>=b.line;
  const text=insert.join('\n');
  const action=!insert.length?'REMOVE':amend?'AMEND':['PARAMS','PRINT','TITLE'].includes(b.cmd)?b.cmd:'ADD';
  editorRecord(action,b.end<b.line?null:b.line,text,amend);
  if(recording&&b.end<b.line&&text&&!text.includes('\n')){
    recording.pending=b.line;recording.delta.pending=b.line;
  }
  const rows=$('editor').value.split('\n');rows.splice(b.line,b.end-b.line+1,...insert);
  focused=b.line;$('editor').value=rows.join('\n');$('dialog').close();mark();flow();
}
$('add').onclick=()=>{
  const cmds=Object.keys(templates),rows=blocks();
  dialog(tr('add'),'<select id="cmd">'+cmds.map(k=>opt(k,tr(k))).join('')+'</select><p><select style="max-width:100%" id="position">'+rows.map((b,j)=>opt(b.line,(j+1)+' · ↑ '+tr(b.cmd))).join('')+opt(1e6,'↓ '+tr('END'))+'</select></p><button id="insert" class="primary">'+tr('add')+'</button>');
  $('position').value=rows.at(-1)?.cmd==='PLOT'?rows.at(-1).line:1e6;
  let inserted=false;
  const owner=recording;
  $('dialog').addEventListener('close',()=>{
    if(!inserted&&owner&&recording===owner)recLog('INSERT_CANCEL',1,1,0);
  },{once:true});
  $('insert').onclick=()=>{
    inserted=true;
    const line=Math.min(+$('position').value,$('editor').value.split('\n').length);
    replace({line,end:line-1},[recipe($('cmd').value)]);
    const b=blocks().find(r=>r.line===line);if(b)edit(b);
  };
};
// Only the main calculation reuses a worker. The worker creates a fresh
// kernel per message. Never recycle a failed, interrupted or recording job.
let idleSolver=null,idleTimeout;
function dropIdleSolver(){
  clearTimeout(idleTimeout);
  idleSolver?.terminate();idleSolver=null;
}
function takeSolver(){
  clearTimeout(idleTimeout);
  const instance=idleSolver||solverWorker();
  idleSolver=null;return instance;
}
function restSolver(){
  dropIdleSolver();
  idleSolver=worker;worker=null;progress='';
  idleSolver.onmessage=idleSolver.onerror=null;
  idleTimeout=setTimeout(dropIdleSolver,10000);
}
window.addEventListener('pagehide',dropIdleSolver);
function cancel(){
  worker?.terminate();worker=null;progress='';
}
function mark(){
  forgetCalculationPassport();
  clearCalculationCacheStatus();
  invalidateNavigation();delete recState().trial;
  debugStop=null;docs[active].stale=true;remember();cancel();scheduleDraft();changed=true;lastError='';result=null;statusText();stages();draw();
}
$('editor').oninput=()=>{mark();flow()};
function statusText(){
  $('run').innerHTML=icon(worker?'stop':'play')+tr(worker?'stop':'run');
  $('state').textContent=progress||tr(worker?'wait':result?'done':'changed');
  if(debugStop&&result&&!worker)$('state').textContent=tr('paused')+' · '+(debugStop.out?tr('leaveMacro')+' · ':'')+debugStop.label;
  $('state').classList.toggle('pending',!result);
  $('error').hidden=!lastError;
  $('error').textContent=errorMessage(lastError);
  if(!worker&&navigation().stopped){
    $('state').textContent=tr('paused');
    $('run').title=tr('restartRun');
  }else $('run').title=tr(worker?'stop':'run');
  renderTabs();$('subtitle').textContent=fileName+(runUntil!=null&&result?' · '+tr('line')+' '+(runUntil+1):'');
}
function run(record=null,until=null,stopAt=null,watch=null){
  const view=docs[active].pendingView;delete docs[active].pendingView;
  if(edited)$('apply')?.click();cancel();flow();if(!record){forgetCalculationPassport();clearCalculationCacheStatus();result=null}lastError='';hidden.clear();
  runUntil=until;liveStep=null;lastOrigin=null;
  if(!record){rememberRun(until,stopAt,watch);debugStop=stopAt}
  const revision=docs[active];
  if(!record&&!stopAt)revision.trace=null;
  if(watch)revision.trace={source:$('editor').value,fs:{...files},watch,events:[],reason:tr('wait'),date:new Date().toISOString()};
  const trace=watch?revision.trace:null;
  let input=until==null?$('editor').value:$('editor').value.split('\n').slice(0,until+1).join('\n');
  if(strictICE){
    const parsed=winRead(input,{legacyEOF:legacyReadEOF&&until==null}),violations=extensions(input,parsed);
    if(violations.length){
      lastError=violations[0].line+'|KEY|ICE 4.3 · '+violations[0].name;saveRunError();statusText();stages();draw();return;
    }
    const pending=parsed.fields.filter(v=>v.empty);
    if(pending.length){fillWinFields(pending,()=>run(record,until,stopAt,watch));return}
    input=winCompile(input,parsed);
  }
  let expanded;
  try{expanded=expandICE(input,files,iceKey,fileName)}
  catch(e){lastError=e.message;if(trace)trace.reason=lastError;saveRunError();statusText();stages();draw();return}
  if(trace)trace.expanded=expanded;
  const payload=record?.source??(debugStop?expanded.lines.slice(0,debugStop.limit).map(row=>row.text).join('\n'):input);
  const attachments=solverInputs(payload,files);
  const passportInput=!record?{source:payload,files:{...attachments},strict:strictICE,compact:compactMode,
    watch:watch?structuredClone(watch):null}:null;
  const cached=cacheCandidate(payload,attachments,expanded,!!(record||until!=null||stopAt||watch));
  function finish(data){
    lastError=data.error||'';lastOrigin=lastError?expanded.lines[Number(lastError.split('|')[0])-1]:null;saveRunError();refreshProgress();
    if(trace){
      delete navigation().watch;
      trace.reason=lastError||tr(data.result?.stopped?'thresholdHit':'done');
      if(data.result?.stopped){
        const last=trace.events.at(-1);debugStop={line:last.line-1,limit:last.line,label:tr('thresholdHit')+' · '+last.line};
      }
    }
    if(record){
      if(data.file&&record.resume){resumeCheckpoint(data.file,record);return}
      if(data.file&&record.preview)listingPreview(data.file);
      else if(data.file)download(data.file.name,data.file.text);
      else if(!lastError)lastError=tr('failed');
      statusText();draw();return;
    }
    result=data.result;
    if(result&&data.parameters)rememberCalculationPassport(result,passportInput,data.parameters);
    if(data.values)restoreThermalFrames(result,data.values);
    recordCacheEvent(cached,{result,parameters:data.parameters});
    if(result)result.runLabel=runLabel(payload,files);
    if(result){docs[active].stale=false;if(!edited)flow()}
    const style=result?.plots.at(-1)?.plotStyle||{};
    $('quantity').value=style.ACTIVE||style.CARRIER||style.TOTAL||style.IDIV===false?'configured':'total';
    statusText();stages();
    for(const key of ['stage','quantity']){
      const choice=view?.[key]??(key==='stage'?navigation().page:null);
      if([...$(key).options].some(o=>o.value===choice))$(key).value=choice;
    }
    draw();
  }
  if(cached?.status==='hit'){finish(structuredClone(calculationCacheEntry.data));return}
  try{worker=takeSolver()}catch(e){lastError=tr('failed')+' · '+e.message}
  statusText();stages();draw();
  if(!worker){recordCacheEvent(cached,{});saveRunError();return}
  const running=worker;
  worker.onmessage=({data})=>{
    if(running!==worker)return;
    if(data.cmd){
      if(trace&&data.detail?.op)trace.events.push(data.detail.op);
      liveStep=data;progress=(data.i+1)+' / '+data.n+'  ·  '+tr(data.cmd)+(data.detail?.percent!=null?' · '+data.detail.percent+'%':'');statusText();refreshProgress();return}
    if(!data.error&&!record&&!watch&&payload.length<=65536&&Object.keys(files).length===0)restSolver();
    else cancel();
    finish(data);
  };
  worker.onerror=e=>{if(running!==worker)return;cancel();recordCacheEvent(cached,{});lastError=e.message||tr('failed');saveRunError();statusText();draw()};
  worker.postMessage([payload,attachments,record,watch,strictICE,null,compactMode,true,!record]);
}
$('run').onclick=()=>{
  if(worker)return interruptRun();
  const nav=navigation();
  if(nav.stopped)return run(null,nav.until??null,nav.point??null,nav.watch??null);
  run();
};


function selectPreset(id,text=examples[id+'.ice'],restore=false){
  if(!restore){
    recState().nav=readNavigation();docs[active].historyFolded=0;docs[active].historyRedoDiscarded=0;
  }
  preset=id;if(id){fileName=id+'.ice';files=builtinFiles(text);delete docs[active].branch}
  runUntil=null;$('editor').value=text;changed=false;visual=true;log=true;table=false;thermalView=false;$('stage').replaceChildren();$('scale').disabled=false;
  focused=undefined;edited=false;historyList=[text];historySizes=[routeHistoryBytes(text)];pointer=0;$('filter').value='';switchView('visual');$('flow').scrollTop=0;staticLabels();if(restore)restoreRun();else run()
}
$('example').onchange=()=>{
  if(routeChanged(active)&&!confirm(tr('confirm'))){$('example').value=preset;return}
  selectPreset($('example').value);scheduleDraft();
};
$('open').onclick=()=>$('files').click();
$('files').onchange=async()=>{
  const chosen=[...$('files').files];$('files').value='';
  if(!chosen.length)return;
  if(chosen.length===1&&/\.vlsi$/i.test(chosen[0].name))return importProject(chosen[0]);
  if(chosen.some(f=>/\.ice$/i.test(f.name)))return importRoutes(chosen);
  try{
    if(chosen.length===1&&!lastError&&!/\.mac$/i.test(chosen[0].name)){
      await openProfile(chosen[0]);return;
    }
    if(!await attachFiles(chosen))return;
  }catch(error){failProject(error.message);return}
  if(chosen.length===1&&/\.mac$/i.test(chosen[0].name)){preset='';staticLabels();macroDialog(chosen[0].name.toLowerCase())
  }else{preset='';staticLabels();run()}
};
$('save').onclick=()=>{if(edited)$('apply')?.click();download(fileName,$('editor').value);changed=false;renderTabs();scheduleDraft()};
$('help').onclick=()=>dialog(tr('help'),['intro','guide','guide2','offline'].map(k=>'<p>'+tr(k)+'</p>').join('')+
  (current?'<hr><b>'+tr('source')+'</b><p>'+[...current.metadata,current.title,...current.notes].filter(Boolean).map(esc).join('<br>')+'</p>':''));

