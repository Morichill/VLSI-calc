'use strict';
Object.assign(strings,{
 project:'Проект|Project|项目',newTab:'Новый маршрут|New route|新流程',recover:'Восстановить сеанс|Restore session|恢复会话',routes:'Маршрут|Route|流程',layout:'Вид|Layout|布局',
 saveProject:'Сохранить проект|Save project|保存项目',openProject:'Открыть проект|Open project|打开项目',addFiles:'Добавить файлы|Add files|添加文件',openDir:'Открыть папку ICE|Open ICE folder|打开 ICE 文件夹',relink:'Привязать папку данных|Relink data folder|重新关联数据文件夹',
 missingFile:'Файл не найден|Missing file|文件缺失',projectError:'Проверьте формат проекта или имена файлов|Check project format or file names|请检查项目格式或文件名',dependency:'Зависимости|Dependencies|依赖项',recent:'Недавние версии|Recent versions|最近版本',byteCount:'байт|bytes|字节',draftError:'Нет места для автосохранения. Сохраните проект в файл.|Autosave unavailable. Save the project to a file.|无法自动保存，请手动保存项目。',
 rename:'Переименовать|Rename|重命名',closeTab:'Закрыть маршрут|Close route|关闭流程',cycle:'Цикл макросов|Macro cycle|宏循环',generated:'Создаётся при расчёте|Generated at runtime|计算时生成',
 dataHint:'Перетащите профиль на DATA или PARAMS в дереве. Для переноса всех вкладок и данных сохраните .vlsi.|Drop a profile on DATA or PARAMS in the tree. Save .vlsi to include all tabs and data.|将数据拖到 DATA 或 PARAMS。使用 .vlsi 保存所有标签及数据。',
 clearHistory:'Очистить историю|Clear history|清除历史',draft:'Автосохранение на этом компьютере|Autosave on this computer|在此设备自动保存',discardDraft:'Удалить черновик|Delete draft|删除草稿',projectName:'Имя проекта|Project name|项目名',sourceFolder:'Папка ссылки|Linked directory|关联目录',linked:'Привязано файлов|Files linked|已关联文件',
});
const recentKey='vlsi.recent.1',autoKey='vlsi.autosave.1';
const recentLimit=900000;
const bytesOf=s=>new Blob([s]).size;
const sizeOf=s=>bytesOf(s).toLocaleString(['ru','en','zh'][lang])+' '+tr('byteCount');
let docs=[{}],active=0,projectName='ICECREM',inspectorText=()=>'',draftTimer,draftPending=false,automatic=true,recovery=null,recent=[],draftWritten;
try{
  const preference=classroomStore.getItem(autoKey);
  automatic=preference===null?(classroomProfile?.autosave??true):preference!=='off';
  // Keep only a presence flag until the explicit restore.
  recovery=classroomStore.getItem(draftHeadKey)!==null||classroomStore.getItem(draftLegacyKey)!==null;
  recent=JSON.parse(classroomStore.getItem(recentKey)||'[]');
  if(!Array.isArray(recent)||recent.length>5||recent.reduce((n,v)=>n+(v?.raw?.length??Infinity),0)>recentLimit)recent=[];
}catch{automatic=false}
function builtinFiles(source){
  return Object.fromEntries(iceDependencies(source,examples).filter(d=>!d.missing).map(d=>[d.key,examples[d.key]]));
}
function draftSource(){
  if(!edited||!$('apply'))return $('editor').value;
  const rows=$('editor').value.split('\n'),b=blocks().find(b=>b.line===focused);
  if(b)rows.splice(b.line,b.end-b.line+1,inspectorText());
  return rows.join('\n');
}
function captureTab(){
  const source=draftSource();
  Object.assign(docs[active],{name:fileName,source,files,preset,changed:routeChanged(active),focused,historyList,historySizes,pointer,page,stage:$('stage').value,quantity:$('quantity').value,log,table});
}
function projectState(){

  captureTab();
  return {format:'VLSI-Studio',version:1,name:projectName,active,routes:docs.map(({name,source,files,focused,branch,changed,ledger,snapshots,base,wafer,films,contour,materials,pairs,course,growth,macroDraft,session,seeds,materialPassport,historyBudget})=>({name,source,files,focused,branch,changed,ledger,snapshots,base,wafer,films,contour,materials,pairs,course,growth,macroDraft,session,seeds,materialPassport,historyBudget}))};
}
let projectRevision=0;
function scheduleDraft(){
  projectRevision++;
  draftPending=true;
  clearTimeout(draftTimer);draftTimer=setTimeout(saveDraft,300);
}
function saveDraft(){
  clearTimeout(draftTimer);
  if(!draftPending||!automatic||recovery||!docs.length)return;
  try{
    const state=projectState();
    // Skip serializing known oversized drafts. Keep the last recoverable copy.
    let chars=0;
    for(const route of state.routes){
      chars+=route.source.length;
      for(const text of Object.values(route.files))chars+=text.length;
      if(chars>5*1024*1024)throw RangeError('draft');
    }
    draftWritten=storeDraft(classroomStore,state,crypto.randomUUID(),new Date().toISOString(),draftWritten);
    draftPending=false;$('draftNote').textContent='';
  }
  catch{$('draftNote').textContent=tr('draftError')}
}
window.addEventListener('pagehide',saveDraft);
document.addEventListener('visibilitychange',()=>{if(document.hidden)saveDraft()});
window.addEventListener('storage',e=>{
  if(e.key===null||e.key===classroomStore.keyOf(draftHeadKey)||(draftWritten&&e.key===classroomStore.keyOf(draftWritten.ref)))draftWritten=undefined;
});
function renderTabs(){updateRouteStrip()}
function commitFields(){if(edited)$('apply')?.click()}
function activate(index,keep=true){
  if(keep)suspendRoute();
  cancel();active=index;
  const d=docs[index];
  fileName=d.name;files=d.files;edited=false;recording=d.activeRecording??null;delete d.activeRecording;recordingLabel();
  documentEvent('ENTER');
  d.pendingView={stage:d.stage??navigation().page,quantity:d.quantity};
  selectPreset(d.preset||'',d.source,true);
  files=d.files;
  if(d.historyList){
    historyList=d.historyList;historySizes=d.historySizes??historyList.map(routeHistoryBytes);pointer=d.pointer;
    reduceEditorHistory();
  }
  changed=!!d.changed;
  const b=blocks().find(b=>b.line===d.focused);if(b)edit(b);
  if(d.page)switchView(d.page);
  log=d.log??true;table=d.table??false;
  renderTabs();scheduleDraft();refreshSplit();
}
function addRoutes(newDocs){
  if(!newDocs.length)return;
  suspendRoute();
  const next=docs.length;
  docs.push(...newDocs);activate(next,false);
}
$('tabs').onclick=e=>{const b=e.target.closest('[data-tab]');if(b&&+b.dataset.tab!==active)activate(+b.dataset.tab)};
$('newTab').onclick=()=>addRoutes([{name:'route-'+(docs.length+1)+'.ice',source:examples['new.ice'],files:Object.create(null),changed:true}]);
function validFS(fs){
  if(!fs||typeof fs!=='object'||Array.isArray(fs))throw Error();
  const clean=Object.create(null);
  for(const [path,text] of Object.entries(fs)){
    const key=iceKey(path);
    if(!key||Object.hasOwn(clean,key)||typeof text!=='string')throw Error();
    clean[key]=text;
  }
  return clean;
}
function hydrate(raw){
  const p=JSON.parse(raw);
  if(p?.format!=='VLSI-Studio'||p.version!==1||typeof p.name!=='string'||!Array.isArray(p.routes)||!Number.isInteger(p.active)||!p.routes[p.active])throw Error();
  const routes=p.routes.map(d=>{
    if(!d.name||typeof d.name!=='string'||typeof d.source!=='string')throw Error();
    const materials=readMaterials(d.materials);
    const materialPassport=readRouteMaterialPacket(d.materialPassport);
    return {...cleanHistory(d),session:readSession(d.session),growth:growthRead(d.growth),macroDraft:typeof d.macroDraft==='string'&&d.macroDraft.length<=8e6?d.macroDraft:undefined,course:courseRead(d.course),seeds:d.seeds?Object.fromEntries(Object.entries(d.seeds).filter(([k,v])=>/^[a-zA-Z]+$/.test(k)&&Number.isSafeInteger(v))):undefined,materials,materialPassport,pairs:readPairs(d.pairs,materials),wafer:readWafer(d.wafer),contour:readContour(d.contour),films:d.films?validFilms(d.films):undefined,name:d.name,source:d.source,files:validFS(d.files),changed:!!d.changed,focused:d.focused,
      branch:typeof d.branch==='string'?d.branch:undefined,
      historyBudget:d.historyBudget===undefined?undefined:routeHistoryBudget(d.historyBudget)};
  });
  if(pendingProjectChanges()&&!confirm(tr('confirm')))return;
  projectRequest++;
  closedRoute=null;$('dialog').close();docs=routes;projectName=p.name;activate(p.active,false);
  return true;
}
function failProject(info=''){dialog(tr('project'),'<p>'+tr('projectError')+'</p><p>'+esc(info)+'</p>')}
let projectReadMs=0,projectRequest=0;
async function importProject(file){
  const start=performance.now(),request=++projectRequest;
  try{
    const raw=await file.text();
    if(request!==projectRequest)return;
    projectReadMs=performance.now()-start;
    acceptProject(file.name,raw);
  }catch{if(request===projectRequest)failProject(file.name)}
}
function acceptProject(name,raw){
  try{if(hydrate(raw))keepVersion(raw)}
  catch{failProject(name)}
}
function keepVersion(raw){
  if(raw.length>recentLimit)return;
  const list=[{raw,date:Date.now(),name:projectName}];
  let chars=raw.length;
  for(const item of recent){
    if(item.raw===raw)continue;
    if(list.length===5||chars+item.raw.length>recentLimit)break;
    list.push(item);chars+=item.raw.length;
  }
  recent=list;
  if(!automatic)return;
  try{
    const cache=list.slice();
    while(cache.length&&JSON.stringify(cache).length>recentLimit)cache.pop();
    classroomStore.setItem(recentKey,JSON.stringify(cache));
  }catch{$('draftNote').textContent=tr('draftError')}
}
let savingProject=false;
function saveProjectError(error){
  if(error.message==='project.macroSize')return labText('В макросе больше 8 000 000 символов. Сохраните его отдельно и уменьшите перед записью проекта.|A macro exceeds 8,000,000 characters. Export it separately and shorten it before saving the project.|宏超过 8,000,000 个字符。请先单独导出并缩短宏，再保存项目。');
  if(error.message==='export.size')return labText('Проект больше 64 МиБ. Сохраните маршруты по отдельности.|The project exceeds 64 MiB. Save the routes separately.|项目大于 64 MiB，请分别保存流程。');
  if(error.message==='project.extension')return labText('Укажите расширение .vlsi|Use the .vlsi extension|请使用 .vlsi 扩展名');
  if(error.message==='export.busy')return labText('Дождитесь окончания другой записи.|Wait for the other export to finish.|请等待其他导出完成。');
  return labText('Не удалось записать проект. Проверьте путь и свободное место.|Could not save the project. Check the path and available space.|无法保存项目，请检查路径及磁盘空间。')+' '+error.message;
}

async function saveProjectFile(name,button,afterSave){
  if(savingProject)return;
  const project=projectState(),version=projectRevision,owner=docs;
  project.name=name;
  for(const route of project.routes)route.changed=false;
  const controller=new AbortController();
  const cancel=()=>controller.abort();
  const modal=button.closest('dialog');
  const scope=modal===$('dialog')?$('content'):modal;
  const prefix=modal===$('dialog')?'projectSave':'exitSave';
  const actions=button.parentElement;
  let box=$(prefix+'Progress');
  if(!box){
    box=document.createElement('div');
    box.id=prefix+'Progress';box.className='actions';
    box.innerHTML='<span id="'+prefix+'Status" role="status"></span><button id="'+prefix+'Cancel">'+labText('Отменить запись|Cancel save|取消保存')+'</button>';
    actions.after(box);
  }
  const status=$(prefix+'Status'),stop=$(prefix+'Cancel');
  function show(state,text){
    status.dataset.state=state;
    status.textContent=text;
  }
  const blocked=[...scope.querySelectorAll('button:enabled,input:enabled,select:enabled')].filter(el=>el!==stop);
  for(const el of blocked)el.disabled=true;
  stop.hidden=false;stop.onclick=cancel;
  const release=dialogLifetime(status,cancel,modal);
  const writing=labText('Запись проекта…|Saving project…|正在保存项目…');
  const cancelled=labText('Запись отменена. Изменения сохранены в редакторе.|Save cancelled. Edits are still in the editor.|已取消保存。更改仍在编辑器中。');
  show('saving',writing);
  savingProject=true;
  try{
    const saved=await writeProjectData({project,desktop:window.studioDesktop,signal:controller.signal,recentLimit,
      committing:()=>{
        stop.disabled=true;
        show('committing',labText('Завершение записи…|Finishing save…|正在完成保存…'));
      },
      progress:({bytes})=>{
        if(version!==projectRevision||owner!==docs)cancel();
        else show('saving',writing+' '+(bytes/1048576).toFixed(1)+' MiB');
      }});
    if(saved.cancelled){
      show('cancelled',cancelled);
      return;
    }
    if(version!==projectRevision||owner!==docs){
      show('changed',saved.blob?cancelled:labText('Записана предыдущая версия. Новые правки остались в редакторе.|Saved the earlier version. New edits are still in the editor.|已保存之前的版本。新更改仍保留在编辑器中。'));
      return;
    }
    if(saved.blob)download(saved.name,saved.blob);
    projectName=name;
    if(saved.recent)keepVersion(saved.recent);
    show('saved',labText('Записано|Saved|已保存')+' · '+saved.bytes+' B');
    if(!controller.signal.aborted)afterSave(!!saved.blob);
    else if(!saved.blob)markProjectSaved();
  }catch(error){
    if(controller.signal.aborted)show('cancelled',cancelled);
    else show('failed',saveProjectError(error));
  }finally{
    release();savingProject=false;
    stop.hidden=true;stop.disabled=false;
    for(const el of blocked)el.disabled=false;
  }
}

// Saving a single .ice cannot persist project data such as films or attachments.
function markProjectData(){
  docs[active].projectDirty=true;
  changed=true;
  renderTabs();
  scheduleDraft();
}
function markProjectSaved(){
  for(const doc of docs){
    doc.changed=false;
    doc.macroDirty=false;
    doc.projectDirty=false;
  }
  changed=false;
  renderTabs();
  scheduleDraft();
}
$('recover').onclick=draftRecoveryDialog;
let routeFileEncoding='auto';
function projectFilePath(file){
  return icePath(file.webkitRelativePath?.split('/').slice(1).join('/')||file.name);
}
async function readRouteFile(file,path,encoding=routeFileEncoding){
  const text=decodeIceFile(await file.arrayBuffer(),encoding);
  return /\.(ice|mac)$/i.test(path)?normalizeIceContinuation(text):text;
}
async function fileList(chosen,prefix='',progress=()=>{}){
  const input=Object.create(null);
  const encoding=routeFileEncoding;
  // Reserve normalized keys before any disk access, independent of read order.
  const paths=chosen.map(f=>{
    const relative=projectFilePath(f),path=prefix+relative;
    if(Object.hasOwn(input,path)||!relative)throw Error(path);
    input[path]=null;
    return path;
  });
  let at=0;
  while(at<chosen.length){
    progress(at);
    const batch=[];
    let bytes=0;
    while(at<chosen.length&&batch.length<(compactMode?2:4)){
      const file=chosen[at],path=paths[at];
      if(batch.length&&bytes+file.size>2*1024*1024)break;
      bytes+=file.size||0;
      at++;
      batch.push(readRouteFile(file,path,encoding).then(text=>{input[path]=text}));
    }
    await Promise.all(batch);
  }
  progress(at);
  return input;
}
function flattenDeps(nodes){return nodes.flatMap(n=>[n,...flattenDeps(n.children)])}
async function importRoutes(chosen){
  const request=++projectRequest;
  let status,bar,release,cancelled=false;
  if(chosen.length>20){
    dialog(tr('openDir'),'<p role="status" id="importStatus"></p><progress id="importProgress" max="'+chosen.length+
      '" value="0" style="width:100%" aria-labelledby="importStatus"></progress><div class="actions"><button id="cancelImport">'+
      labText('Отменить|Cancel|取消')+'</button></div>');
    status=$('importStatus');bar=$('importProgress');
    $('cancelImport').onclick=()=>{cancelled=true;$('dialog').close()};
    release=dialogLifetime(status,()=>{cancelled=true});
  }
  function progress(n){
    if(cancelled||request!==projectRequest)throw new DOMException('Import cancelled','AbortError');
    if(!status)return;
    bar.value=n;
    status.textContent=labText('Чтение файлов|Reading files|正在读取文件')+' · '+n+' / '+chosen.length;
  }
  try{
    const inputs=await fileList(chosen,'',progress);
    if(cancelled||request!==projectRequest)return;
    const tabs=iceFolderRoutes(inputs);
    if(!tabs.length)throw Error('.ice');
    $('dialog').close();addRoutes(tabs);
  }catch(e){
    if(!cancelled&&request===projectRequest)failProject(e.message);
  }finally{release?.()}
}
async function openProfile(f){
  const owner=docs[active],sourceBefore=draftSource(),session=recording;
  const data=await readRouteFile(f,f.name);
  if(owner!==docs[active]||sourceBefore!==draftSource()||recording!==session)return;
  const name=f.name.replaceAll('"',''),ref='FILE="'+name+'" ';
  let source;
  if(/ICECREM Programmstatus/.test(data.slice(0,500)))source='DATA '+ref+'MODE="Load: Internal status file"';
  else if(/^\s*COMPO(SITE|WER) VERSION/.test(data))source='DATA '+ref+'MODE="Load: COMPOSITE & COMPOWER format" YPOS=0um';
  else{
    let max=.01,skip=4;
    for(const row of data.matchAll(/[^\r\n]*(?:\r\n?|\n|$)/g)){
      if(skip>0){skip--;continue}
      // DLMESS accepts n*value and a signed exponent without E.
      const field=row[0].trimStart().match(/^(?:\d+\*)?([^,\s/]*)/)[1];
      const v=Number(field.replace(/[Dd]/,'e').replace(/([\d.])([-+]\d+)$/,'$1e$2'));
      if(v>max&&v<=1e6)max=v;
    }
    source='GRID DXSI='+fmt(max/300,6)+'um XMAX='+max+'um\nDATA '+ref+'MODE="Load: Experimental profiles"';
  }
  if(recording&&!confirm(labText('Приостановить запись и открыть профиль в отдельном маршруте?|Pause recording and open the profile in a separate route?|暂停录制并在单独流程中打开剖面？')+'\n'+name)){
    navLog('PROFILE_CANCEL');return;
  }
  navLog('PROFILE_OPEN');
  addRoutes([{name:'profile.ice',source:source+'\nPLOT',files:{[iceKey(name)]:data}}]);
}
function confirmRouteFiles(keys){
  if(!keys.length)return true;
  const title=labText('Заменить файлы в этом маршруте?|Replace files in this route?|替换此流程中的文件？');
  const more=keys.length>6?'\n… +'+(keys.length-6):'';
  return confirm(title+'\n'+keys.slice(0,6).join('\n')+more);
}
async function attachFiles(chosen,prefix=''){
  const owner=docs[active],target=files;
  const input=await fileList(chosen,prefix);
  if(owner!==docs[active]||target!==files)return false;
  const updated=Object.keys(input).filter(key=>!Object.hasOwn(files,key)||files[key]!==input[key]);
  if(!updated.length)return true;
  if(!confirmRouteFiles(updated.filter(key=>Object.hasOwn(files,key))))return false;
  for(const key of updated)Object.defineProperty(files,key,{value:input[key],writable:true,configurable:true,enumerable:true});
  owner.projectDirty=true;
  preset='';mark();
  return true;
}
function bindDrop(button,b){
  if(!['DATA','PARAMS'].includes(b.cmd)||/^save:/i.test(b.p.MODE))return;
  button.ondragover=e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();button.classList.add('drop')}};
  button.ondragleave=()=>button.classList.remove('drop');
  button.ondrop=async e=>{
    e.preventDefault();button.classList.remove('drop');
    const f=e.dataTransfer.files[0];if(!f||e.dataTransfer.files.length!==1)return;
    const name=f.name.replaceAll('"',''),key=iceKey(name),owner=docs[active];
    let data;
    try{data=await readRouteFile(f,name)}
    catch{if(button.isConnected)failProject(name);return}
    if(!button.isConnected||owner!==docs[active])return;
    if(Object.hasOwn(files,key)&&files[key]!==data&&!confirmRouteFiles([key]))return;
    const k=b.cmd==='PARAMS'?'REFFIL':'FILE',field=k+'="'+name+'"',rx=new RegExp('\\b'+k+'\\s*=\\s*(?:"[^"]*"|\\S+)','i');
    owner.projectDirty=true;
    files[key]=data;preset='';
    replace(b,[rx.test(b.raw)?b.raw.replace(rx,()=>field):b.raw+' '+field]);staticLabels();
  };
}
function projectDialog(note=''){
  commitFields();captureTab();
  const deps=iceDependencies($('editor').value,files),all=flattenDeps(deps);
  const folders=[...new Set(all.map(n=>n.key.slice(0,n.key.lastIndexOf('/')+1)))];
  const list=nodes=>'<ul>'+nodes.map(n=>'<li class="'+(n.missing||n.cycle?'lost':'')+'">'+n.cmd+' · '+esc(n.key)+' — '+
    (n.cycle?tr('cycle'):n.missing?tr('missingFile'):n.generated?tr('generated'):sizeOf(files[n.key]))+(n.children.length?list(n.children):'')+'</li>').join('')+'</ul>';
  dialog(tr('project'),'<div class="actions"><input id="projectName" aria-label="'+tr('projectName')+'" value="'+esc(projectName)+'">'+
    btn('writeProject','saveProject',true)+btn('readProject','openProject')+btn('folderIce','openDir')+
    '<button id="classroomProfiles">'+labText(classroomProfileTitle)+'</button>'+
    '<label>'+labText('Кодировка ICE, MAC и данных|ICE, MAC and data encoding|ICE、MAC 和数据编码')+' <select id="routeFileEncoding">'+
    opt('auto',labText('Авто · UTF-8 или CP1251|Auto · UTF-8 or CP1251|自动 · UTF-8 或 CP1251'))+
    ['utf8',...Object.keys(iceCodePages)].map(key=>opt(key,key==='utf8'?'UTF-8':key.toUpperCase())).join('')+
    '</select></label></div>'+
    '<p>'+tr('dataHint')+'</p><div class="actions"><input id="routeName" value="'+esc(fileName)+'">'+btn('renameTab','rename')+btn('closeTab','closeTab')+'</div>'+
    '<h3>'+tr('dependency')+' · '+(bytesOf($('editor').value)+Object.values(files).reduce((s,v)=>s+bytesOf(v),0)).toLocaleString(['ru','en','zh'][lang])+' '+tr('byteCount')+'</h3><div id="deps"><b>'+esc(fileName)+'</b> · '+sizeOf($('editor').value)+list(deps)+
    Object.keys(files).filter(k=>!all.some(d=>d.key===k)).map(k=>'<div>'+esc(k)+' · '+sizeOf(files[k])+'</div>').join('')+'</div>'+
    '<div class="actions">'+btn('attach','addFiles')+'<select aria-label="'+tr('sourceFolder')+'" id="refPath">'+(folders.length?folders:['']).map(p=>opt(p,p||'./')).join('')+'</select>'+btn('rebind','relink')+'</div><p>'+esc(note)+'</p>'+
    '<input type="file" id="folderInput" webkitdirectory multiple hidden><input type="file" id="projectInput" accept=".vlsi" hidden><input type="file" id="dataInput" multiple hidden>'+
    '<h3>'+tr('recent')+'</h3>'+recent.map((r,i)=>'<button class="choice" data-recent="'+i+'">'+esc(r.name)+' · '+new Date(r.date).toLocaleString()+'</button>').join('')+
    '<div class="actions"><label><input id="autoSave" type="checkbox" '+(automatic?'checked':'')+'>'+tr('draft')+'</label>'+btn('openDrafts','drafts')+btn('clearRecent','clearHistory')+btn('clearDraft','discardDraft')+'</div>');
  $('writeProject').parentNode.insertAdjacentHTML('afterend',btn('journal','journal'));
  $('routeFileEncoding').value=routeFileEncoding;
  $('routeFileEncoding').onchange=e=>{routeFileEncoding=e.target.value};
  $('journal').onclick=journalDialog;
  $('classroomProfiles').onclick=showClassroomProfiles;
  $('writeProject').onclick=()=>saveProjectFile($('projectName').value.trim()||'ICECREM',$('writeProject'),()=>{
    markProjectSaved();
    $('dialog').close();
  });
  $('clearRecent').onclick=()=>{recent=[];try{classroomStore.removeItem(recentKey)}catch{}projectDialog()};
  $('openDrafts').onclick=draftRecoveryDialog;
  $('clearDraft').onclick=()=>{
    try{clearDraftCopies(classroomStore)}catch{projectDialog(tr('draftError'));return}
    clearTimeout(draftTimer);draftPending=false;recovery=null;draftWritten=undefined;
    renderTabs();$('dialog').close();
  };
  $('autoSave').onchange=()=>{
    automatic=$('autoSave').checked;
    try{classroomStore.setItem(autoKey,automatic?'on':'off')}catch{}
    if(automatic)scheduleDraft();
  };
  for(const el of $('content').querySelectorAll('[data-recent]'))el.onclick=()=>{try{hydrate(recent[+el.dataset.recent].raw)}catch{failProject()}};
  $('readProject').onclick=()=>$('projectInput').click();
  $('projectInput').onchange=e=>importProject(e.target.files[0]);
  $('renameTab').onclick=()=>{
    const name=$('routeName').value.trim();if(!name)return;
    fileName=name;preset='';staticLabels();markProjectData();$('dialog').close();
  };
  $('closeTab').disabled=docs.length===1;
  $('closeTab').onclick=closeRoute;
  if(closedRoute){
    const reopen=document.createElement('button');
    reopen.id='reopenRoute';reopen.textContent=labText('Вернуть маршрут|Reopen route|重新打开流程')+' · '+closedRoute.doc.name;
    reopen.onclick=restoreRoute;$('closeTab').after(reopen);
  }
  $('attach').onclick=()=>$('dataInput').click();
  $('dataInput').onchange=async e=>{
    try{
      if(await attachFiles([...e.target.files])&&e.target.isConnected){staticLabels();projectDialog()}
    }catch(error){failProject(error.message)}
    finally{e.target.value=''}
  };
  $('folderIce').onclick=()=>{$('folderInput').onchange=e=>importRoutes([...e.target.files].filter(f=>/\.(ice|rf\d+|ref|mac|out|sta|cmp|txt|dat)$/i.test(f.name)));$('folderInput').click()};
  $('rebind').onclick=()=>{
    const prefix=$('refPath').value;
    $('folderInput').onchange=async e=>{
      const paths=new Set(all.filter(n=>!n.generated&&n.key.startsWith(prefix)).map(n=>n.key));
      const selected=[...e.target.files].filter(f=>paths.has(prefix+projectFilePath(f)));
      try{
        if(!await attachFiles(selected,prefix)||!e.target.isConnected)return;
        if(selected.length)staticLabels();
        projectDialog(tr('linked')+' · '+selected.length);
      }catch(error){failProject(error.message)}
      finally{e.target.value=''}
    };$('folderInput').click();
  };
}
$('project').onclick=()=>projectDialog();
document.addEventListener('keydown',e=>{
  if(!$('dialog').open&&e.ctrlKey&&e.key.toLowerCase()==='s'){e.preventDefault();projectDialog();$('writeProject').click()}
});

window.studioDesktop?.onProject(acceptProject);
