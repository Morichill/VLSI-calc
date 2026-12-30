'use strict';
Object.assign(strings,{
 journal:'Журнал проекта|Project history|项目历史',author:'Автор|Author|作者',snapshotName:'Имя снимка|Snapshot name|快照名称',saveVersion:'Создать снимок|Create snapshot|创建快照',baseline:'Базовая версия|Base version|基准版本',
 markBase:'Сделать базовой|Set as base|设为基准',merge:'Объединить поля|Merge fields|合并字段',cloneSnap:'Клонировать|Clone|克隆',cache:'Очистить кэш результатов|Clear result cache|清空结果缓存',
 conflict:'Конфликт значений|Value conflict|值冲突',unitConflict:'Конфликт единиц|Unit conflict|单位冲突',incompatible:'Структура шагов или файлы различаются|Steps or files differ|步骤或文件不同',timeline:'Хронология|Timeline|时间线',readOnly:'Только чтение|Read only|只读',cacheHint:'Кэш содержит только рисунки. Исходные данные остаются в снимке.|The cache contains plots only. Snapshot inputs are preserved.|缓存仅包含图像，输入数据会保留。'
});
let localAuthor='';
try{localAuthor=classroomStore.getItem('vlsi.author')||''}catch{}
function recordEdit(oldText,newText){
  const lines=newText.split('\n'),old=oldText.split('\n');
  let j=0;while(j<lines.length&&lines[j]===old[j])j++;
  const list=docs[active].ledger??=[];
  list.push({author:localAuthor,date:new Date().toISOString(),line:j+1,old:old[j]||'',value:lines[j]||''});
  if(list.length>200)list.shift();
}
function cleanHistory(d){
  const ledger=(d.ledger||[]).map(e=>({author:String(e.author),date:String(e.date),line:Number(e.line),old:String(e.old),value:String(e.value)}));
  const snapshots=(d.snapshots||[]).map(v=>{
    if(typeof v.source!=='string'||typeof v.name!=='string')throw Error();
    return {name:v.name,date:String(v.date),author:String(v.author),source:v.source,files:validFS(v.files),
      graph:v.graph?.map(c=>({name:String(c.name),x:c.x.map(Number),y:c.y.map(Number)}))};
  });
  return {ledger,snapshots,base:snapshots[d.base]?Number(d.base):0};
}
function historyPlot(graph){
  if(!graph?.length)return '';
  const max=Math.max(...graph.map(c=>Math.max(...c.x))),peak=Math.log10(Math.max(1,...graph.map(c=>Math.max(...c.y))));
  return '<svg viewBox="0 0 450 152" width="100%"><rect width="450" height="152" fill="#f4f7fb"/>'+graph.map((c,j)=>
    '<polyline stroke="'+colors[j%colors.length]+'" stroke-width="2" fill="none" points="'+esc(c.x.map((x,i)=>6+438*x/max+','+(6+135*Math.min(1,(peak-Math.log10(Math.max(1,c.y[i])))/8))).join(' '))+'"/>').join('')+'</svg>'+
    '<small>'+tr('dosePreview')+' · 0…'+fmt(max)+' μm · '+graph.map(c=>esc(c.name)).join(', ')+'</small>';
}
function fieldMerge(base,other){
  const input=$('editor').value;
  const sameFiles=v=>Object.keys(v).length===Object.keys(files).length&&Object.keys(v).every(k=>v[k]===files[k]);
  const a=parseOperations(base.source),b=parseOperations(other.source),c=blocks();
  const shape=rows=>rows.map(r=>r.cmd+':'+Object.keys(r.p).sort().join(',')).join(';');
  const masked=s=>s.replace(/([\w/-]+\s*=\s*)("[^"]*"|[^\s"]+)/g,'$1?');
  if(!sameFiles(base.files)||!sameFiles(other.files)||shape(a)!==shape(b)||shape(a)!==shape(c)||
      masked(base.source)!==masked(other.source)||masked(input)!==masked(base.source))return {error:tr('incompatible')};
  const lines=sourceLines(),conflicts=[];
  for(let i=c.length-1;i>=0;i--){
    const update=Object.create(null);
    for(const k of Object.keys(c[i].p)){
      const x=a[i].p[k],y=b[i].p[k],z=c[i].p[k];
      if(x===y||y===z)continue;
      if(x===z)update[k]=y;
      else{
        const differentUnits=splitValue(y)?.[2]!==splitValue(z)?.[2];
        conflicts.push(tr(differentUnits?'unitConflict':'conflict')+' · '+(i+1)+' '+k+' · '+y+' / '+z);
      }
    }
    const r=c[i];
    lines.splice(r.line,r.end-r.line+1,updateFields(r.raw,update));
  }
  return {text:lines.join('\n'),error:conflicts.join('\n')};
}
function journalDialog(){
  commitFields();
  const doc=docs[active],versions=doc.snapshots??=[],base=versions[doc.base??0];
  dialog(tr('journal'),'<div class="actions"><input id="localAuthor" placeholder="'+tr('author')+'" value="'+esc(localAuthor)+'"><input id="snapName" placeholder="'+tr('snapshotName')+'">'+btn('saveSnap','saveVersion',true)+'</div>'+
    '<details id="editLog"><summary>'+tr('timeline')+' · '+(doc.ledger?.length||0)+'</summary>'+
    '<div id="logNav" class="actions"><button id="logNewer">← '+labText('Новее|Newer|较新')+'</button><output id="logRange"></output><button id="logOlder">'+labText('Старее|Older|较早')+' →</button></div><pre id="timeline" tabindex="0"></pre></details>'+
    (base?'<div id="historyInfo">'+tr('baseline')+' · '+esc(base.name)+' · '+sizeOf(JSON.stringify({versions,ledger:doc.ledger}))+'</div>'+
    '<select id="snapshotList">'+versions.map((v,i)=>opt(i,v.name+' · '+v.author+' · '+new Date(v.date).toLocaleString())).join('')+'</select>'+
    '<div id="oldGraph"></div><details><summary>ICE · '+tr('readOnly')+'</summary><pre id="oldCode"></pre></details>'+
    '<div class="actions">'+btn('setBase','markBase')+btn('mergeFields','merge')+btn('cloneSnapshot','cloneSnap')+'</div><pre id="conflicts" class="lost"></pre>'+
    '<p>'+tr('cacheHint')+'</p>'+btn('clearCache','cache'):''));
  const ledger=doc.ledger||[],batch=25;
  let offset=0;
  function pageLog(){
    const end=Math.min(offset+batch,ledger.length),lines=[];
    for(let i=offset;i<end;i++){
      const v=ledger[ledger.length-1-i];
      lines.push(v.date+' · '+v.author+' · '+v.line+'\n− '+v.old+'\n+ '+v.value);
    }
    $('timeline').textContent=lines.join('\n');
    $('timeline').scrollTop=0;
    $('logNav').hidden=ledger.length<=batch;
    $('logRange').textContent=(offset+1)+'–'+end+' / '+ledger.length;
    $('logNewer').disabled=!offset;
    $('logOlder').disabled=end===ledger.length;
  }
  $('logOlder').onclick=()=>{offset+=batch;pageLog()};
  $('logNewer').onclick=()=>{offset-=batch;pageLog()};
  pageLog();
  $('localAuthor').oninput=e=>{
    localAuthor=e.target.value.trim();
    try{classroomStore.setItem('vlsi.author',localAuthor)}catch{}
  };
  const save=()=>{changed=true;renderTabs();scheduleDraft();journalDialog()};
  $('saveSnap').onclick=()=>{
    versions.push({name:$('snapName').value.trim()||fileName+' #'+(versions.length+1),date:new Date().toISOString(),author:localAuthor,
      source:$('editor').value,files:{...files},graph:current?.curves.map(c=>({name:c.symbol,x:current.x,y:c.y}))});
    save();
  };
  if(!base)return;
  const selected=()=>versions[+$('snapshotList').value];
  $('snapshotList').value=versions.length-1;
  $('snapshotList').onchange=()=>{
    const v=selected();
    $('oldCode').textContent=v.source;
    $('oldGraph').innerHTML=historyPlot(v.graph);$('conflicts').textContent='';
  };
  $('snapshotList').onchange();
  $('setBase').onclick=()=>{doc.base=+$('snapshotList').value;save()};
  $('cloneSnapshot').onclick=()=>{
    const v=selected();$('dialog').close();addRoutes([{name:v.name+'.ice',source:v.source,files:{...v.files},changed:true,branch:v.name}]);
  };
  $('mergeFields').onclick=()=>{
    const r=fieldMerge(base,selected());
    if(r.error){$('conflicts').textContent=r.error;return}
    rewriteLines(r.text.split('\n'),focused);
  };
  $('clearCache').onclick=()=>{for(const s of versions)delete s.graph;save()};
}
