'use strict';
let runUntil=null,liveStep=null,recording=null;
icons.printer='M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6zM17 11h1';
Object.assign(strings,{
 errorsBack:'История ошибок|Error history|错误历史',olderError:'Раньше|Older|上一条',newerError:'Позже|Newer|下一条',
 staleError:'Строка изменена или неоднозначна|Line has changed or is ambiguous|行已更改或不唯一',
 plotKeys:'Page Up / Page Down — сменить этап, Esc — вернуться|Page Up / Page Down to change stage, Esc to return|Page Up / Page Down 切换阶段，Esc 返回',
 restartRun:'Повторить остановленный расчёт с начала|Restart stopped run from the beginning|从头重新运行已停止的计算',
 configured:'По PARAMS|As configured|按 PARAMS',
 services:'Сервис|Tools|工具',printing:'Печать и предпросмотр|Print and preview|打印与预览',printNow:'Печать|Print|打印',preview:'Предпросмотр|Preview|预览',
 macro:'Макросы и вставка файла|Macros and file insertion|宏与插入文件',beginRec:'Записать команды|Record commands|录制命令',finishRec:'Завершить запись|Finish recording|结束录制',recording:'Идёт запись|Recording|录制中',insert:'Вставить перед выбранной строкой|Insert before selected line|在所选行前插入',macroNote:'Запись сохраняет добавленные и применённые команды. Выберите диапазон для сохранения части сценария. Откройте .mac вместе с .ice при использовании ссылки MACRO FILE.|Recording captures added and applied commands. Select a range to save part of a recipe. For MACRO FILE, open the .mac and .ice files together.|录制新增和应用的命令。选择范围以保存部分脚本。使用 MACRO FILE 时请同时打开 .mac 和 .ice 文件。',
 macroFile:'Загрузить фрагмент|Load snippet|载入片段',linkMacro:'Вставить ссылку MACRO|Insert MACRO reference|插入宏引用',rangeMacro:'Взять строки|Use range|选取行',repeat:'Повторы|Repeats|重复次数',from:'С|From|从',to:'По|To|至',saveMacro:'Сохранить .mac|Save .mac|保存 .mac',runTo:'Рассчитать до выбранной строки|Run to selection|运行至选定行',
 progress:'Ход расчёта|Progress|计算进度',info:'О программе|About|关于',logbook:'Протокол расчёта|Process log|计算日志',toolbox:'Панель команд|Command toolbox|命令工具箱',statusIO:'Чтение и запись состояния|Read and write status|状态读写',
 printerSetup:'Параметры страницы|Page setup|页面设置',orientation:'Ориентация листа|Page orientation|纸张方向',portrait:'Книжная|Portrait|纵向',landscape:'Альбомная|Landscape|横向',margin:'Поля, мм|Margins, mm|页边距，毫米',font:'Шрифт, пт|Font size, pt|字号，磅',paperSize:'Формат|Paper size|纸张大小',mono:'Чёрно-белая печать|Black and white|黑白打印',
 printData:'Таблица ICECREM|ICECREM listing|ICECREM 列表',printPlot:'График и легенда|Chart and legend|图表与图例',printParams:'Параметры PARAMS и PLOT|PARAMS and PLOT settings|PARAMS 和 PLOT 设置',printMask:'Выбор столбцов PRINT|PRINT columns|PRINT 列选择',addPrint:'Вставить PRINT|Insert PRINT|插入 PRINT',sum:'Сумма|Sum|总计',none:'Снять все|Clear all|取消全选',allCols:'Все столбцы|All columns|所有列',details:'Подробности|Details|详情',fix:'Перейти к строке|Go to line|跳转至该行',
 statusHelp:'Выберите файл состояния для вставки команды чтения или сохраните выбранный снимок. Номер этапа указан в списке над графиком.|Load a status file to insert a read command or save the currently selected snapshot. Select a stage above the graph.|选择状态文件插入读取命令，或保存所选阶段的状态。在图表上方选择阶段。',
 loadState:'Вставить чтение STA|Insert STA load|插入 STA 读取',saveState:'Сохранить снимок STA|Save snapshot to STA|保存 STA 状态',plotHelp:'Размеры осей указываются в см, границы глубины в мкм, REPMAX в см⁻³. Пустое поле оставляет значение по умолчанию.|Axis lengths in cm, depth boundaries in μm, REPMAX in cm⁻³. Leave blank for defaults.|轴长以 cm 为单位，深度以 μm 为单位，REPMAX 以 cm⁻³ 为单位。留空使用默认值。',
 IDIV:'Отдельные примеси|Individual dopants|单独杂质',TOTAL:'Суммарная концентрация|Total concentration|总浓度',ACTIVE:'Активные примеси|Active dopants|电活性杂质',CARRIER:'Электроны и дырки|Electrons and holes|电子和空穴',COMMENT_FLAG:'Подписи|Comments|注释','B/W-P':'Ч/б на бумаге|Monochrome paper|纸张黑白','B/W-T':'Ч/б на экране|Monochrome screen|屏幕黑白',REFER:'Показать измерения|Show references|显示实测值',
 SCREEN:'На экран|Screen plot|屏幕绘图',PAPER:'В файл HPGL|Write HPGL|写入 HPGL',WHENLAST:'Только последний график|Show last plot only|仅显示最后一幅图',NEW:'Без предыдущих кривых|Exclude previous curves|不包括先前曲线',OVERWRT:'Начать файл заново|Restart plot file|重写绘图文件','FULL-L':'Полностью слева|Full left extent|完整左边界','FULL-R':'Полностью справа|Full right extent|完整右边界',docConfig:'Параметры протокола|Log settings|日志设置',COMMAND:'Команды|Commands|命令','PRO-PAR':'Параметры процесса|Process parameters|工艺参数',RESULTS:'Результаты|Results|结果',RESET:'Сброс настроек|Reset settings|重置设置',
 XLEN:'Длина X, см|X length, cm|X 轴长，cm',YLEN:'Длина Y, см|Y length, cm|Y 轴长，cm',NDEC:'Число декад|Decades|数量级',NUCUR:'Максимум кривых|Curve limit|曲线数上限',PLOTFIL:'Файл HPGL|HPGL file|HPGL 文件',REFFIL:'Файл измерений|Measurements|实测文件','W-LEFT':'Слева, мкм|Left, μm|左，μm','W-RIGHT':'Справа, мкм|Right, μm|右，μm',
});
const btn=(id,key,primary=false)=>'<button id="'+id+'" class="'+(primary?'primary':'')+'">'+tr(key)+'</button>';
const checkBox=(id,label,yes=false)=>'<label class="check"><input type="checkbox" id="'+id+'" '+(yes?'checked':'')+'>'+esc(label)+'</label>';
const selectedStep=()=>blocks().find(b=>b.line===focused);
function beforeStep(txt){
  const rows=blocks(),line=selectedStep()?.line??rows.at(-1)?.end+1;
  const pos=Number.isInteger(line)?line:0;
  replace({line:pos,end:pos-1},[txt]);
}
function serviceMenu(){
  if(edited)$('apply')?.click();
  const actions={toolbox:()=>{$('dialog').close();$('add').click()},macro:()=>macroDialog(),macroTrace:traceDialog,debuggerLabel:debugDialog,errorsBack:errorHistory,compat:compatDialog,statusIO:stateDialog,
    runTo:()=>{$('dialog').close();run(null,selectedStep()?.end??null)},progress:progressDialog,logbook:logDialog,
    calculationPassport:calculationPassportDialog,recipeMerge:recipeMergeDialog,calculationCache:calculationCacheDialog,
    profileArchive:profileArchiveDialog,projectTemplates:projectTemplateDialog,batchQueue:batchQueueDialog,
    docConfig:()=>commandDialog('DOCUMENT'),printParams:()=>commandDialog('PLOT'),printMask:()=>printColumns(),printing:printSetup,
    info:()=>dialog(tr('info'),'<h3>VLSI Studio · ICECREM 4.3</h3><p>ICECREM for WINDOWS · 22.05.1996 · FhG-IIS-B</p><p>'+tr('guide2')+'</p><p>SHA-256 · icecrem.exe</p><code>40712351daa5246acd656a69aa6e28fa4da280dde9f7aa61fee9db0612bf18ae</code>')};
  dialog(tr('services'),Object.keys(actions).map(k=>'<button class="choice" data-action="'+k+'">'+icon(k==='printing'?'printer':k==='macro'?'code':k==='info'?'help':'PARAMS')+tr(k)+'</button>').join(''));
  for(const el of $('content').querySelectorAll('[data-action]'))el.onclick=actions[el.dataset.action];
}
$('services').onclick=serviceMenu;
function recordingLabel(){
  $('services').innerHTML=icon('PARAMS')+tr(recording?'recording':'services')+(recording?' · '+recording.length:'');
}
function macroDialog(file=''){
  const rows=$('editor').value.split('\n'),doc=docs[active],state=recState();
  const draft=file?null:state.draft,name=file||(draft?.name??'steps.mac');
  const data=state.preview??(file?files[file]:recording?.join('\n')??state.partial??draft?.text??docs[active].macroDraft??selectedStep()?.raw??'');
  dialog(tr('macro'),'<p>'+tr('macroNote')+'</p><div class="actions">'+btn('record',recording?'finishRec':'beginRec')+macroPageControl(true)+btn('loadSnippet','macroFile')+'<input type="file" hidden id="snippetFile"></div>'+
    '<div class="actions">'+tr('from')+' <input id="fromLine" type="number" min="1" max="'+rows.length+'" value="'+((focused||0)+1)+'">'+tr('to')+' <input id="toLine" type="number" min="1" max="'+rows.length+'" value="'+((selectedStep()?.end||0)+1)+'">'+btn('rangeMacro','rangeMacro')+'</div>'+
    '<p><input required id="snippetName" value="'+esc(name)+'"></p><textarea id="fragment" spellcheck="false"></textarea>'+
    '<div class="actions">'+tr('repeat')+' <input id="repeat" type="number" min="1" max="100" value="1">'+btn('saveSnippet','saveMacro')+macroPageControl()+'<button id="saveWinMacro">Win386 · .ice ↓</button><button id="seeWinMacro">Win386 · %g</button></div>'+
    '<pre id="macroOutput" role="status" style="max-height:180px;overflow:auto" hidden></pre><div class="actions">'+btn('linkMacro','linkMacro')+btn('insertMacro','insert',true)+'</div>');
  const field=$('snippetName'),fragment=$('fragment'),input=$('snippetFile');
  const readAs=$('snippetEncoding'),page=$('macroEncoding'),out=$('macroOutput');
  fragment.maxLength=8e6;fragment.value=data;
  readAs.value=draft?.readAs??routeFileEncoding;
  page.value=macroOutputPage(draft?.encoding??readAs.value);
  $('saveSnippet').textContent+=' · UTF-8';
  $('seeWinMacro').title=labText('Проверить числовую запись и округление Win386|Preview Win386 numeric notation and rounding|预览 Win386 数字格式和舍入');
  recTools(prepare);
  $('record').onclick=()=>{
    if(recording){recStop();macroDialog()}
    else recStart(false);
  };
  $('rangeMacro').onclick=()=>{
    const a=$('fromLine').valueAsNumber,b=$('toLine').valueAsNumber;
    if(a>=1&&b>=a&&b<=rows.length){fragment.value=rows.slice(a-1,b).join('\n');remember()}
  };
  let request=0;
  function remember(){
    request++;out.hidden=true;
    if(fragment.readOnly)return;
    state.draft=sourceFor(field.value);
    doc.macroDirty=true;
    scheduleDraft();
  }
  function show(message){out.textContent=message;out.hidden=false}
  fragment.oninput=page.onchange=remember;
  field.oninput=()=>{field.setCustomValidity('');remember()};
  readAs.onchange=()=>{
    if(Object.hasOwn(iceCodePages,readAs.value))page.value=readAs.value;
    remember();
  };
  $('loadSnippet').onclick=()=>input.click();
  input.onchange=async()=>{
    const file=input.files[0];if(!file)return;
    input.value='';
    const ticket=++request,encoding=readAs.value;
    const current=()=>ticket===request&&doc===docs[active]&&input.isConnected&&$('dialog').open;
    try{
      const bytes=await file.arrayBuffer();
      if(!current())return;
      // An explicit UTF-8 choice must not turn legacy bytes into replacement characters.
      const text=encoding==='utf8'?new TextDecoder('utf-8',{fatal:true}).decode(bytes):decodeIceFile(bytes,encoding);
      const content=normalizeIceContinuation(text);
      if(content.length>fragment.maxLength)return show(tr('LIMIT'));
      fragment.value=content;
      field.value=file.name;field.oninput();
    }catch{
      if(current())show(labText('Не удалось прочитать файл|Unable to read file|无法读取文件')+' · '+file.name+' · '+encoding.toUpperCase());
    }
  };
  function sourceFor(name){
    return {name,text:fragment.value,encoding:page.value,readAs:readAs.value};
  }
  function logFile(code){
    if(code!=='MAC_WRITE')remember();
    recLog(code,!!recording,!!recording,fragment.value.length);
    showRecordingLog(state);
  }
  function macroName(){
    const name=field.value.trim().replace(/[\\/"\r\n]/g,'_');
    if(iceKey(name)&&name!=='..')return name;
    logFile('NAME_ERR');
    field.setCustomValidity(labText('Укажите имя макроса|Enter a macro name|请输入宏名称'));
    field.reportValidity();return '';
  }
  function prepare(){
    const name=macroName();if(!name)return;
    const source=sourceFor(name);
    try{
      if(source.text.length>8e6)throw Error(tr('LIMIT'));
      const trace=expandICE(source.text,files,iceKey,name);
      const ice=winWrite(winExport(trace,source.encoding));
      if(!ice)throw Error(tr('blank'));
      if(ice.length>8e6)throw Error(tr('LIMIT'));
      return {source,ice};
    }catch(error){show(macroExportError(error))}
  }
  function legacy(save){
    const prepared=prepare();if(!prepared)return;
    const {source,ice}=prepared;
    show(ice);
    if(save)saveWinArchive(source.name.replace(/\.(mac|ice)$/i,'')+'.ice',ice,source.encoding);
  }
  $('saveWinMacro').onclick=()=>legacy(true);
  $('seeWinMacro').onclick=()=>legacy(false);
  $('saveSnippet').onclick=()=>{const filename=macroName();if(filename)download(filename,fragment.value)};
  for(const id of ['insertMacro','linkMacro'])$(id).onclick=()=>{
    const n=$('repeat').valueAsNumber,text=fragment.value.trim();
    if(!text||!$('repeat').reportValidity()||!n)return;
    const filename=id==='linkMacro'?macroName():'';
    if(id==='linkMacro'){
      if(!filename)return;
      const key=iceKey(filename);
      if(Object.hasOwn(files,key)&&files[key]!==text){
        let backup=macroBackupName(key),index=2;
        while(Object.hasOwn(files,backup))backup=key+'.'+index+++'~';
        if(!confirm(labText('Перезаписать макрос? Резервная копия|Overwrite macro? Backup|覆盖宏？备份')+'\n'+key+' → '+backup)){
          logFile('MAC_KEEP');return;
        }
        files[backup]=files[key];
      }
      logFile('MAC_WRITE');
      docs[active].projectDirty=true;
      files[key]=text;preset='';staticLabels();
    }
    beforeStep(Array(n).fill(id==='linkMacro'?'MACRO FILE="'+filename+'"':text).join('\n'));
  };
}
function stateDialog(){
  dialog(tr('statusIO'),'<p>'+tr('statusHelp')+'</p><div class="actions">'+btn('readSta','loadState')+btn('writeSta','saveState')+'</div><input type="file" hidden id="staFile">');
  $('writeSta').disabled=!current||!!worker;
  $('writeSta').onclick=()=>{$('dialog').close();run({index:current.i,name:'stage-'+(current.i+1)+'.sta',mode:'save: internal status file'})};
  $('readSta').onclick=()=>$('staFile').click();
  $('staFile').onchange=async()=>{
    const input=$('staFile'),f=input.files[0],owner=docs[active];if(!f)return;
    const data=await f.text();
    if(!input.isConnected||!$('dialog').open||owner!==docs[active]||input.files[0]!==f)return;
    if(!data.slice(0,500).includes('ICECREM Programmstatus'))return dialog(tr('statusIO'),tr('PROFILE'));
    docs[active].projectDirty=true;
    files[f.name.toLowerCase()]=data;preset='';staticLabels();beforeStep('STAT-R FILE="'+f.name.replaceAll('"','')+'"');
  };
}
function progressDialog(){
  dialog(tr('progress'),'<p id="stepLabel"></p><progress id="barProgress"></progress><p id="liveError"></p>'+btn('stopRun','stop'));refreshProgress();
}
function refreshProgress(){
  if(!$('stepLabel')||!$('dialog').open)return;
  const d=liveStep;
  $('stepLabel').textContent=lastError||(!worker?tr(result?'done':'changed'):progress||tr('wait'));
  if(d){
    const fractional=d.detail?.percent==null?1:Math.min(1,Math.max(0,d.detail.percent/100));
    $('barProgress').max=d.n;$('barProgress').value=worker?d.i+fractional:result?d.n:0;
  }
  $('liveError').textContent=d?.detail?.error!=null?tr('error')+' '+fmt(d.detail.error,5)+' · '+tr('best')+' '+fmt(d.detail.best,5):'';
  $('stopRun').disabled=!worker;
  $('stopRun').onclick=()=>{$('run').click();refreshProgress()};
}
$('state').onclick=progressDialog;
$('error').onclick=()=>{saveRunError();errorHistory(true)};
function processLog(){
  const lines=[fileName,$('state').textContent,lastError,...(result?.macros||[]).map(v=>'MACRO '+v.depth+' · '+v.file),result?.macroMessage||''];
  if(result)for(const [i,r] of result.plots.entries()){
    lines.push('#'+(i+1)+'  '+tr('line')+' '+r.line+'  '+r.title,'SiO₂ '+fmt(r.ox*1000,6)+' nm · Δx '+fmt(r.dx,6)+' μm · N '+r.x.length);
    if(r.electric)lines.push('Xj [μm] '+r.electric.junctions.join(', ')+'  R□ [Ω] '+r.electric.sheet.join(', '),'Vth [V] '+r.electric.vth.join(', '));
  }
  for(const v of result?.studies||[])lines.push(v.cmd+' '+v.line+' · '+(v.best?tr('error')+' '+v.best.error:v.metrics.length+' × '+v.params.length));
  return lines.concat($('editor').value).join('\n');
}
function logDialog(){
  const entries=[{name:tr('logbook'),text:processLog()},...(result?.saved||[]).filter(s=>s.kind)];
  dialog(tr('logbook'),'<select id="reportIndex">'+entries.map((s,i)=>opt(i,s.name)).join('')+'</select><pre id="reportText"></pre><div class="actions">'+btn('saveLog','save')+btn('printLog','printNow')+'</div>');
  const currentFile=()=>entries[+$('reportIndex').value];
  $('reportIndex').onchange=()=>{$('reportText').textContent=currentFile().text};$('reportIndex').onchange();
  $('saveLog').onclick=()=>download(+$('reportIndex').value?currentFile().name:'process.txt',currentFile().text);
  $('printLog').onclick=()=>listingPreview(currentFile());
}
function commandDialog(cmd){
  const list=blocks(),target=selectedStep(),plot=cmd==='PLOT';
  const selected=target?.cmd===cmd?target:list.find(b=>b.cmd===cmd&&b.line>=(focused||0))||list.find(b=>b.cmd===cmd);
  const params=plot?list.filter(b=>b.cmd==='PARAMS'&&b.line<=(selected?.line??Infinity)).at(-1):null;
  const config=plot?[
    ['PARAMS',params,['IDIV','ACTIVE','TOTAL','CARRIER','B/W-T','B/W-P','REFER','COMMENT'],['XLEN','YLEN','REPMAX','NDEC','NUCUR','REFFIL','TEXT1','TEXT2','TEXT3','TEXT4']],
    ['PLOT',selected,['SCREEN','WHENLAST','PAPER','OVERWRT','NEW','FULL-L','FULL-R'],['W-LEFT','W-RIGHT','PLOTFIL']]
  ]:[['DOCUMENT',selected,['RESET','COMMAND','PRO-PAR','RESULTS'],['N-MODEL','P-MODEL','NSS']]];
  dialog(tr(plot?'printParams':'docConfig'),(plot?'<p>'+tr('plotHelp')+'</p>':'')+config.map(([name,b,flags,keys])=>{
    const p=b?.p||{};
    return '<h3>'+name+' · '+(b?tr('line')+' '+(b.line+1):tr('add'))+'</h3><div class="checks">'+flags.map(k=>checkBox('set'+k,tr(k==='COMMENT'?'COMMENT_FLAG':k),/^true$/i.test(p[k]??['IDIV','SCREEN','REFER','COMMENT','OVERWRT'].includes(k)))).join('')+'</div>'+keys.map(k=>'<label class="row">'+esc(tr(k))+' <input id="set'+k+'" value="'+esc(p[k]||'')+'"></label>').join('');
  }).join('')+btn('setCommands','apply',true));
  if(plot){
    if(selected?.p.PLOTFIL&&!('PAPER' in selected.p))$('setPAPER').checked=true;
    $('setPLOTFIL').oninput=()=>{if($('setPLOTFIL').value.trim())$('setPAPER').checked=true};
  }
  $('setCommands').onclick=()=>{
    const rows=$('editor').value.split('\n'),at=selected?.line??list.find(b=>b.cmd==='END')?.line??rows.length;
    const commands=[];
    for(const [name,b,flags,keys] of config.reverse()){
      const p={...b?.p};
      for(const k of flags)p[k]=$('set'+k).checked?'TRUE':'FALSE';
      for(const k of keys){
        const x=$('set'+k).value.trim();
        if(x)p[k]=x.replaceAll('"','');else delete p[k];
      }
      const command=name+' '+Object.entries(p).map(([k,v])=>k+'='+(/\s/.test(v)?'"'+v+'"':v)).join(' ');
      commands.unshift(command);
      rows.splice(b?.line??at,b?b.end-b.line+1:0,command);
    }
    editorRecord(plot?'PARAMS':'ADD',null,commands.join('\n'));
    $('editor').value=rows.join('\n');$('dialog').close();mark();flow();
  };
}
function printColumns(preview=false){
  const names=['B','P','SB','AS','GA','AL','SUM'],b=selectedStep()?.cmd==='PRINT'?selectedStep():null;
  const def=b?.p||{ALL:'TRUE'};
  dialog(tr('printMask'),'<div class="actions">'+btn('every','allCols')+btn('empty','none')+'</div><table><thead><tr><th>'+tr('ELEM')+'</th><th>'+tr('total')+'</th><th>'+tr('active')+'</th></tr></thead><tbody>'+names.map(name=>'<tr><td>'+(name==='SUM'?tr('sum'):name)+'</td>'+['','-ACT'].map(s=>'<td><input class="colMask" type="checkbox" aria-label="'+name+s+'" value="'+name+s+'" '+(/^true$/i.test(def[name+s]??def.ALL)?'checked':'')+'></td>').join('')+'</tr>').join('')+'</tbody></table><div class="actions">'+btn('saveMask',b?'apply':'addPrint')+btn('previewMask','preview',true)+'</div>');
  const checks=[...document.querySelectorAll('.colMask')];
  $('every').onclick=() => checks.forEach(c=>c.checked=true);
  $('empty').onclick=() => checks.forEach(c=>c.checked=false);
  const values=()=>checks.filter(c=>c.checked).map(c=>c.value);
  $('saveMask').onclick=()=>{
    const v=values(),s='PRINT '+(!v.length?'NONE=TRUE':v.length===14?'ALL=TRUE':v.map(k=>k+'=TRUE').join(' '))+(b?.p.FILE?' FILE="'+b.p.FILE+'"':'');
    if(b)replace(b,[s]);else beforeStep(s);
  };
  $('previewMask').disabled=!current||!!worker;
  $('previewMask').onclick=()=>{
    if(!values().length)return;
    $('dialog').close();
    run({index:current.i,name:'listing.txt',preview:true,mask:Object.fromEntries(values().map(k=>[k,'TRUE']))},runUntil);
  };
}
const printSettings={size:'A4',dir:'portrait',margin:12,font:9,gray:false};
Object.assign(strings,{
 legacyRange:'Листы|Sheets|页码',legacyBuffer:'Буфер строк|Line buffer|行缓冲区',
 legacyRows:'Строк на листе|Rows per sheet|每页行数',legacyCount:'Листов в макете|Actual sheets|实际页数',
 legacyCut:'Строк обрезано до 80 знаков|Lines clipped to 80 characters|截断为 80 个字符的行数',
 legacyTotal:'Число страниц в шапке вычислено по формуле Win386|Header total follows the original Win386 formula|页眉总数按 Win386 原公式计算',
});
function listingPreview(file){
  dialog(file.name,'<pre id="reportText">'+esc(file.text)+'</pre><div class="actions">'+btn('saveListing','save')+'<button id="winProof">Win386</button>'+btn('printListing','printNow',true)+'</div>');
  $('winProof').onclick=()=>winProof(file);
  $('saveListing').onclick=()=>download(file.name,file.text);
  $('printListing').onclick=()=>printSheet('<pre>'+esc(file.text)+'</pre>');
}
function winProof(file){
  let s=printSettings;
  const [w,h]=({A4:[210,297],A3:[297,420],Letter:[215.9,279.4]})[s.size];
  const [width,height]=(s.dir==='portrait'?[w,h]:[h,w]).map(v=>(v-2*s.margin)*72/25.4);
  const initial=Math.min(200,Math.max(3,Math.floor(height/(1.2*s.font))));
  dialog('Win386 · '+file.name,'<div class="actions"><label>'+tr('legacyRows')+' <input id="winRows" type="number" required min="3" max="200" value="'+initial+'"></label>'+
    '<label>'+tr('legacyRange')+' <input id="winFirst" type="number" required min="1" value="1"> – <input id="winLast" type="number" required min="1"></label></div>'+
    '<div class="actions"><button id="winBuffer">'+tr('legacyBuffer')+' · 81 B</button>'+btn('winSave','save')+btn('winPrint','printNow',true)+'</div><p id="winCount"></p><div id="winPreview"></div>');
  const controls=document.createElement('div');
  controls.className='actions';
  controls.innerHTML='<label>'+labText('Заголовок|Title|标题')+' <input id="winTitle" maxlength="80"></label>'+
    '<label>'+labText('Образец|Sample|样品')+' <input id="winSpecimen" maxlength="80" placeholder="Si-17"></label>'+
    '<label>'+labText('Оператор|Operator|操作员')+' <input id="winOperator" maxlength="80"></label>'+
    '<label>DPI <select id="winDpi"><option>96</option><option selected>300</option><option>600</option></select></label>'+
    '<label>'+labText('Масштаб|Zoom|缩放')+' <select id="winZoom"><option>75</option><option selected>100</option><option>200</option><option>400</option></select>%</label>'+
    '<button id="winTest">'+labText('Контрольный лист|Test sheet|测试页')+'</button>'+
    '<label><input type="checkbox" id="winWrap">'+labText('Перенос после 80 знаков|Wrap at 80 columns|每 80 字符换行')+'</label>'+
    '<label><input type="checkbox" id="winTractor">'+labText('Перфорация|Tractor feed|连续纸')+' 9½ × 11″ · 12.7 mm</label>'+
    '<label><input type="checkbox" id="winSample">80+ / OUT / µm</label>'+
    '<label><input type="checkbox" id="winQueueTest">'+labText('Проба · 17 строк|Test · 17 rows|测试 · 17 行')+'</label>'+
    '<button id="winJob">'+labText('Протокол|Test record|测试记录')+' JSON</button>';
  const queueControls=document.createElement('div');
  queueControls.className='actions';
  queueControls.innerHTML='<label>'+labText('Нумерованные копии|Numbered copies|编号副本')+' <input type="number" id="winCopies" min="1" max="99" required value="1"></label>'+
    '<label><input type="checkbox" id="winActual">'+labText('Фактическое число страниц|Actual page total|实际总页数')+'</label>'+
    '<button id="winAbort">'+labText('Отменить задание|Cancel job|取消任务')+'</button>'+
    '<span id="winOrder" role="status"></span>';
  const diagnostics=document.createElement('details');
  diagnostics.innerHTML='<summary>'+labText('Вызовы Win386 · имитация|Win386 calls · simulation|Win386 调用模拟')+'</summary>'+
    '<select id="winStatus">'+[['ok','Печать|Print|打印'],['abort','Отмена в процессе|Cancel during output|输出中取消'],
     ['error','Ошибка StartDoc|StartDoc error|StartDoc 错误'],['abort-start','Отмена при запуске|Cancel at start|启动时取消'],
     ['no-dc','Нет принтера|No printer|无打印机'],['lock','Ошибка памяти|Memory error|内存错误']]
     .map(([k,label])=>opt(k,labText(label))).join('')+'</select><pre id="winTrace" style="max-height:180px;overflow:auto"></pre>';
  const diff=document.createElement('details');
  diff.innerHTML='<summary>'+labText('Сравнение с PDF · карта расхождений|PDF comparison · difference image|PDF 对比 · 差异图')+'</summary>'+
    '<p>'+labText('Откройте PNG из проверки print_title.py. Белые пиксели выходят за допуск 0,7 мм.|Open a PNG from print_title.py. White pixels exceed the 0.7 mm tolerance.|打开 print_title.py 生成的 PNG。白色像素超出 0.7 毫米公差。')+'</p>'+
    '<input id="winDiff" type="file" accept="image/png"><div style="overflow:auto;max-height:38vh"><img id="winMap" hidden style="max-width:none;image-rendering:pixelated" alt="PDF Δ"></div>';
  $('winCount').before(controls,queueControls,diagnostics,diff);
  $('winDiff').onchange=()=>{
    const file=$('winDiff').files[0],image=$('winMap');
    image.hidden=true;
    if(!file||file.type!=='image/png')return;
    const reader=new FileReader();
    reader.onload=()=>{image.src=reader.result;image.hidden=false;zoom()};
    reader.readAsDataURL(file);
  };
  let cancelled=false,job,queue,sheets,layout,calibration=false,markup='',previousTitle='';
  function previewTrace(){
    if(!diagnostics.open||!queue?.length){$('winTrace').textContent='';return}
    const calls=winJobTrace(queue.map(q=>q.page),$('winStatus').value);
    $('winTrace').textContent=calls.map(a=>Array.isArray(a)?a.join(' '):a).join('\n');
  }
  diagnostics.ontoggle=$('winStatus').onchange=previewTrace;
  function range(){
    queue=[];previewTrace();
    $('winPreview').replaceChildren();sheets=[];
    const first=$('winFirst').valueAsNumber,last=$('winLast').valueAsNumber;
    const copies=$('winCopies').valueAsNumber;
    const valid=!cancelled&&$('winCopies').checkValidity()&&job&&$('winFirst').checkValidity()&&$('winLast').checkValidity()&&first<=last;
    $('winJob').disabled=$('winPrint').disabled=$('winSave').disabled=!valid;
    $('winOrder').textContent=cancelled?labText('Задание отменено|Job cancelled|任务已取消'):'';
    if(!valid)return;
    queue=winQueue(job,first,last,copies,$('winActual').checked);previewTrace();
    $('winOrder').textContent=labText('Листов|Sheets|张')+' '+queue.length+' · '+labText('Строк на последнем|Rows on last|末页行数')+' '+queue.at(-1).rows;
    const {margin,width,height}=layout;
    sheets=queue.map(winPageText);
    const pages=winPageMarkup(layout,sheets);
    markup=pages.join('');
    $('winPreview').innerHTML=pages.map(html=>'<div class="winPhysical" style="width:'+width+'mm;height:'+height+'mm;padding:'+margin+'mm"><div class="winBoundary">'+html+'</div></div>').join('');
    zoom();
  }
  function zoom(){
    $('winMap').style.zoom=Number($('winZoom').value)/100;
    for(const page of $('winPreview').children)page.style.zoom=Number($('winZoom').value)/100;
  }
  function update(){
    const title=$('winTitle').value;
    s=$('winTractor').checked?{...printSettings,size:'Tractor',margin:12.7,dir:'portrait'}:printSettings;
    const body=$('winQueueTest').checked?winQueueSample():$('winSample').checked?winMatrixSample():calibration?title+'\r\nB  1.000E+15 cm^-3\r\n'+ '1234567890'.repeat(8)+'\r\n':(title?title+'\r\n':'')+file.text;
    const fields=[$('winSpecimen').value,$('winOperator').value].filter(v=>v.trim());
    const text=fields.map(v=>v+'\r\n').join('')+body;
    layout=winLayout(s,$('winRows').valueAsNumber,Number($('winDpi').value));
    job=$('winRows').checkValidity()?winPages(text,layout.stepDots*layout.rows,layout.stepDots,0,$('winWrap').checked):null;
    const n=job?.pages.length||0;
    $('winFirst').max=$('winLast').max=n;
    $('winFirst').value=1;$('winLast').value=n;
    let representable=true;
    if(n)try{iceEncode(text.replaceAll('μ','µ'),'cp1251')}catch{representable=false}
    $('winBuffer').disabled=cancelled||!n||!representable;
    $('winBuffer').title=representable?'Windows-1251 · μ → µ':
      labText('В тексте есть символы вне Windows-1251|Some characters are outside Windows-1251|文本含有 Windows-1251 以外的字符');
    $('winCount').textContent=job?tr('legacyCount')+' '+n+' · '+tr('legacyCut')+' '+job.clipped+
      (n!==job.declared?' · '+tr('legacyTotal')+' '+job.declared:''):'';
    if(job)$('winCount').textContent+=' · '+layout.width+' × '+layout.height+' mm · '+labText('Поля|Margins|页边距')+' '+layout.margin+' mm · '+layout.stepDots+' px / '+layout.step.toFixed(3)+' mm';
    range();
  }
  $('winZoom').onchange=zoom;
  $('winAbort').onclick=()=>{
    cancelled=!cancelled;
    $('winAbort').textContent=cancelled?labText('Создать заново|Rebuild job|重新创建任务'):labText('Отменить задание|Cancel job|取消任务');
    if(cancelled){
      queue=[];markup='';
      $('winBuffer').disabled=true;
      range();
    }else update();
  };
  $('winSpecimen').oninput=$('winOperator').oninput=update;
  $('winCopies').oninput=$('winActual').onchange=range;
  let previousRows;
  $('winSample').onchange=$('winQueueTest').onchange=e=>{
    const probe=$('winQueueTest').checked;
    if(e.target===$('winQueueTest')){
      if(probe)previousRows=$('winRows').value;
      $('winRows').value=probe?10:previousRows;
    }
    $('winSample').disabled=probe;
    $('winQueueTest').disabled=$('winSample').checked;
    $('winTest').disabled=$('winTitle').disabled=probe||$('winSample').checked;
    update();
  };
  $('winWrap').onchange=$('winTractor').onchange=$('winDpi').onchange=$('winTitle').oninput=update;
  $('winTest').onclick=()=>{
    if(!calibration)previousTitle=$('winTitle').value;
    calibration=!calibration;
    $('winTest').textContent=calibration?labText('Вернуть отчёт|Back to report|返回报告'):labText('Контрольный лист|Test sheet|测试页');
    $('winTitle').value=calibration?'БГУ. Кремний. Ёмкость затвора':previousTitle;
    update();
  };
  $('winJob').onclick=()=>{
    const first=$('winFirst').valueAsNumber,last=$('winLast').valueAsNumber;
    const record={version:2,source:$('winQueueTest').checked?'PLOT 17':$('winSample').checked?'80+ / OUT / µm':file.name,calibration:calibration||$('winQueueTest').checked||$('winSample').checked,wrap:$('winWrap').checked,stock:s.size,clipped:job.clipped,layout,first,last,toleranceMm:0.7,
      copies:$('winCopies').valueAsNumber,actualTotal:$('winActual').checked,declared:job.declared,total:job.pages.length,
      order:queue.map(({number,copy,rows})=>({number,copy,rows})),pages:queue.map(q=>q.page),simulation:{status:$('winStatus').value,calls:winJobTrace(queue.map(q=>q.page),$('winStatus').value)},printer:null,driver:null,measuredOffsetMm:null,accepted:null};
    download(file.name+'.win386.json',JSON.stringify(record,null,2),'application/json');
  };
  $('winRows').oninput=update;$('winFirst').oninput=$('winLast').oninput=range;update();
  $('winBuffer').onclick=()=>download(file.name+'.win386.bin',winBuffer(job),'application/octet-stream');
  $('winSave').onclick=()=>download(file.name+'.win386.txt',sheets.join('\n\f').replaceAll('\n','\r\n'));
  $('winPrint').onclick=()=>{if(!cancelled&&markup)printSheet(markup,true,s)};
}
function winPageMarkup({font,step,inset,contentWidth},sheets){
 const style='font-size:'+font+'pt;line-height:'+step+'mm;width:'+contentWidth+'mm;padding-left:'+inset+'mm';
 return sheets.map(text=>'<pre class="winPage" style="'+style+'">'+esc(text)+'</pre>');
}
function printSheet(html,legacy=false,s=printSettings){
  const size=s.size==='Tractor'?'241.3mm 279.4mm':s.size+' '+s.dir;
  $('pageSize').textContent='@page { size: '+size+'; margin:'+s.margin+'mm }';
  $('paper').style.fontSize=s.font+'pt';$('paper').style.filter='none';$('paper').classList.toggle('inkOnly',s.gray);
  $('paper').innerHTML=(legacy?'':'<h2>VLSI Studio · '+esc(fileName)+'</h2>')+html;
  $('dialog').close();document.body.classList.add('printSheet');
  window.print();
}
window.addEventListener('afterprint',()=>{document.body.classList.remove('printSheet');$('paper').innerHTML='';$('pageSize').textContent=''});
function printSetup(){
  const s=printSettings;
  const chart=$('graphs').hidden?null:$('canvas').querySelector('svg')?.cloneNode(true);
  chart?.querySelector('#cursor')?.remove();
  const parts=Object.create(null);
  if(chart){
    const r=current;
    chart.removeAttribute('width');chart.removeAttribute('height');
    parts.printPlot='<h3>'+esc(labels[r.i])+' · '+esc(r.title)+'</h3>'+chart.outerHTML+'<p>'+esc(series(selected()).filter(v=>!hidden.has(v.key)).map(v=>v.name).join('   /   '))+'</p>'+(r.plotStyle.COMMENT!==false?'<p>'+r.metadata.map(esc).join('<br>')+'</p>':'');
  }
  if(current)parts.electro='<h3>'+tr('electro')+'</h3>'+electricalInfo(current,true);
  if(!$('dashboard').hidden&&page!=='electro')parts[page==='sensitivity'?'SENSITIV':'OPTIMIZE']=$('dashboard').innerHTML;
  parts.logbook='<pre>'+esc(processLog())+'</pre>';
  for(const f of result?.saved||[])if(['print','document'].includes(f.kind))parts[f.name]='<pre>'+esc(f.text)+'</pre>';
  dialog(tr('printerSetup'),'<div class="checks">'+Object.keys(parts).map((k,i)=>checkBox('part'+i,tr(k),i===0)).join('')+'</div><label class="row">'+tr('paperSize')+' <select id="size">'+['A4','A3','Letter'].map(k=>opt(k,k)).join('')+'</select></label><label class="row">'+tr('orientation')+' <select id="dir">'+['portrait','landscape'].map(k=>opt(k,tr(k))).join('')+'</select></label>'+['margin','font'].map(k=>'<label class="row">'+tr(k)+' <input id="'+k+'" type="number" min="'+(k==='margin'?0:6)+'" max="30" required value="'+s[k]+'"></label>').join('')+checkBox('gray',tr('mono'),s.gray||current?.plotStyle['B/W-P'])+'<div class="actions">'+btn('printData','printData')+(current?btn('platePrint','platePrint')+'<button id="vecOpen">Win386 · '+labText('Графика|Graphics|图形')+'</button>':'')+btn('printNow','printNow',true)+'</div><div id="proof"></div>');
  $('size').value=s.size;$('dir').value=s.dir;
  function proof(){
    const html=Object.values(parts).filter((_,i)=>$('part'+i).checked).join('<hr>');
    $('proof').innerHTML=html;$('proof').style.filter=$('gray').checked?'grayscale(1)':'none';$('printNow').disabled=!html;
  }
  $('content').onchange=()=>{if($('proof'))proof()};proof();
  if($('vecOpen'))$('vecOpen').onclick=()=>{
    if(!$('margin').reportValidity())return;
    Object.assign(s,{size:$('size').value,dir:$('dir').value,margin:$('margin').valueAsNumber,gray:$('gray').checked});
    vectorSheet();
  };
  if($('platePrint'))$('platePrint').onclick=()=>{
    if(!$('margin').reportValidity())return;
    Object.assign(s,{size:$('size').value,dir:$('dir').value,margin:$('margin').valueAsNumber,gray:$('gray').checked});
    scientificPrint();
  };
  $('printData').onclick=()=>{
    if(!$('margin').reportValidity()||!$('font').reportValidity())return;
    Object.assign(s,{size:$('size').value,dir:$('dir').value,margin:$('margin').valueAsNumber,font:$('font').valueAsNumber,gray:$('gray').checked});
    printColumns(true);
  };
  $('printNow').onclick=()=>{
    if(!$('margin').reportValidity()||!$('font').reportValidity())return;
    Object.assign(s,{size:$('size').value,dir:$('dir').value,margin:$('margin').valueAsNumber,font:$('font').valueAsNumber,gray:$('gray').checked});
    printSheet($('proof').innerHTML);
  };
}
$('printing').onclick=printSetup;
document.addEventListener('keydown',e=>{
  if($('dialog').open)return;
  if(e.ctrlKey&&e.key.toLowerCase()==='p'){e.preventDefault();printSetup()}
  if(e.key==='F1'){e.preventDefault();$('help').click()}
});

