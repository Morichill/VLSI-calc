'use strict';
Object.assign(strings,{
 branch:'Ответвить до выбранного шага|Branch through selected step|从所选步骤分支',moduleName:'Имя модуля|Module name|模块名',groupRoute:'Объединить в модуль|Group as module|组合为模块',module:'Модуль|Module|模块',
 skipStep:'Пропустить|Skip|跳过',enableStep:'Включить шаг|Enable step|启用步骤',stale:'Устарело · пересчитайте|Out of date · run again|已过期，请重新计算',
 timeRange:'Время по TIME|Sum of TIME|TIME 总和',notTimed:'Без длительности|Unspecified duration|未指定时间',linksIO:'Связи операций|Operation links|操作连接',
 routeHint:'Для переноса перетащите заголовок модуля на операцию. Время учитывает только явно заданные TIME.|Drag a module header onto a step to move it. Only explicit TIME values are counted.|拖动模块标题到步骤上。仅计入明确的 TIME。',diffRoutes:'Сравнить с маршрутом|Compare with route|对比流程',identical:'Различий нет|No differences|无差异',previousRevision:'До последней правки|Before last edit|上次编辑之前',ungroup:'Разгруппировать|Ungroup|取消分组',unfold:'Раскрыть|Expand|展开',fold:'Свернуть|Collapse|折叠',branchFrom:'Ветвь от|Branch from|分支来源',
});
const sourceLines=()=>$('editor').value.split('\n');
const folds=new WeakMap();
function parseOperations(text){
  const out=[];
  const lines=text.split(/\r?\n/);
  lines.forEach((s,line)=>{
    if(!s.trim()||/^\s*[#!*]/.test(s))return;
    const b=out.at(-1);
    if(/^\s*[\w/-]+\s*=/.test(s)&&b){b.end=line;return}
    out.push({cmd:s.trim().split(/\s/)[0].toUpperCase(),line,end:line,raw:s});
  });
  // Join a continued command once, including any intervening comments.
  for(const b of out){
    if(b.end>b.line)b.raw=lines.slice(b.line,b.end+1).join('\n');
    b.p=Object.fromEntries(iceFields(b.raw).map(m=>[m.key,m.value]));
  }
  return out;
}
function modules(rows){
  const groups=[],lines=sourceLines();let open=null;
  for(const [i,s] of lines.entries()){
    const m=s.match(/^#@module (.+)/);
    if(m)open={name:m[1],from:i};
    if(s==='#@end'&&open){groups.push({...open,to:i});open=null}
  }
  // Repeated command sequences outside explicit modules. Choose the longest
  // covered range at each position and prefer the smallest period on ties.
  const free=rows.map(r=>!groups.some(g=>r.line>g.from&&r.line<g.to));
  for(let i=0;i+1<rows.length;i++){
    if(!free[i])continue;
    let best=0,period=0;
    for(let n=1;n<=Math.min(24,(rows.length-i)>>1);n++){
      let m=0;
      while(i+m<rows.length&&free[i+m]&&rows[i+m].cmd===rows[i+(m%n)].cmd)m++;
      const length=m-m%n;
      if(length>=2*n&&length>best){best=length;period=n}
    }
    if(!best)continue;
    groups.push({name:'×'+best/period+'  '+rows.slice(i,i+period).map(b=>b.cmd).join(' → '),from:rows[i].line,to:rows[i+best-1].end,cycle:true});
    i+=best-1;
  }
  return groups;
}
function rewriteLines(lines,focus){
  focused=focus;$('editor').value=lines.join('\n');$('dialog').close();mark();flow();
}
function moveModule(group,target){
  commitFields();
  const {from,to}=group,lines=sourceLines();
  if(target>=from&&target<=to+1)return;
  const cut=lines.splice(from,to-from+1);
  const pos=target>to?target-cut.length:target;
  lines.splice(pos,0,...cut);rewriteLines(lines,pos+(group.cycle?0:1));
}
function enhanceRoute(rows){
  const tree=$('flow'),items=[...tree.querySelectorAll('.op')],doc=docs[active],lines=sourceLines();
  const folded=folds.get(doc)||new Set();folds.set(doc,folded);
  if(doc.branch)tree.insertAdjacentHTML('afterbegin','<div class="branchName">'+esc(tr('branchFrom')+' '+doc.branch)+'</div>');
  let drag=null;
  const at=line=>items.find(el=>+el.dataset.line>=line);
  function target(el,line){
    const old=el.ondrop,over=el.ondragover;
    el.ondragover=e=>{if(drag){e.preventDefault();el.classList.add('drop')}else over?.(e)};
    el.ondragleave=()=>el.classList.remove('drop');
    el.ondrop=e=>{
      if(!drag)return old?.(e);
      e.preventDefault();e.stopPropagation();el.classList.remove('drop');moveModule(drag,line);
    };
  }
  for(const [i,el] of items.entries()){
    const b=rows[i];
    bindDrop(el,b);target(el,b.line);
    const stale=doc.stale&&['PLOT','PRINT','OPTIMIZE','SENSITIV'].includes(b.cmd);
    el.classList.toggle('stale',!!stale);
    if(stale)el.title=tr('stale')+'\n'+el.title;
    el.querySelector('b').insertAdjacentHTML('afterbegin','<small class="opNo">'+(i+1)+' </small>');
  }
  for(const g of modules(rows)){
    const first=at(g.from);
    if(!first||+first.dataset.line>g.to)continue;
    const key=g.from+'-'+g.name,header=document.createElement('button');
    header.className='moduleBar';header.draggable=true;header.dataset.start=g.from;header.title=g.name;
    header.textContent=(folded.has(key)?'▸ ':'▾ ')+g.name;
    first.before(header);
    for(const el of items)if(+el.dataset.line>=g.from&&+el.dataset.line<=g.to)el.classList.toggle('folded',folded.has(key));
    header.onclick=()=>{commitFields();if(folded.has(key))folded.delete(key);else folded.add(key);flow()};
    header.ondragstart=e=>{drag=g;e.dataTransfer.setData('text/plain',g.name)};
    header.ondragend=()=>{drag=null};
    target(header,g.from);
  }
  for(let i=0;i<lines.length;i++){
    if(!lines[i].startsWith('#@off '))continue;
    const start=i;
    while(lines[i+1]?.startsWith('#@off '))i++;
    const last=i,el=document.createElement('button');
    el.className='skipped';el.title=tr('enableStep');el.textContent='↺ '+lines[start].slice(6);
    tree.insertBefore(el,at(i)||null);
    el.onclick=()=>{commitFields();const a=sourceLines();for(let j=start;j<=last;j++)a[j]=a[j].slice(6);rewriteLines(a,start)};
  }
  // The container survives flow() rebuilds. Drop its old closures before
  // installing fresh handlers. Only child buttons wrap file-drop listeners.
  tree.ondrop=tree.ondragover=tree.ondragleave=null;
  if(rows.length)target(tree,lines.length);
}
function compareText(before,after){
  const a=parseOperations(before),b=parseOperations(after),out=[];
  const emit=(label,x,y)=>out.push('<tr><th>'+esc(label)+'</th><td>'+esc(x??'—')+'</td><td>'+esc(y??'—')+'</td></tr>');
  for(let i=0,j=0;i<a.length||j<b.length;){
    const l=a[i],r=b[j];
    if(l?.cmd===r?.cmd){
      const keys=new Set([...Object.keys(l.p),...Object.keys(r.p)]);
      for(const k of keys)if(l.p[k]!==r.p[k])emit((j+1)+' '+r.cmd+' / '+k,l.p[k],r.p[k]);
      if(!keys.size&&l.raw!==r.raw)emit(r.cmd,l.raw,r.raw);
      i++;j++;
    }else if(!r||l&&a[i+1]?.cmd===r.cmd){emit('− '+(i+1),l.raw);i++}
    else{emit('+ '+(j+1),null,r.raw);j++}
  }
  return out.length?'<table>'+out.join('')+'</table>':tr('identical');
}
function routeDialog(){
  commitFields();
  const rows=blocks(),chosen=rows.findIndex(b=>b.line===focused);
  if(!rows.length)return;
  const b=rows[Math.max(chosen,0)],options=rows.map((r,i)=>opt(i,(i+1)+' · '+r.cmd)).join('');
  const module=modules(rows).find(g=>!g.cycle&&g.from<b.line&&g.to>b.line);
  const links=[];let model='—';const produced=new Map();
  for(const [i,r] of rows.entries()){
    const ref=r.p.REFFIL||r.p.FILE,load=r.cmd==='STAT-R'||r.cmd==='MACRO'||/^load:/i.test(r.p.MODE)||r.p.REFFIL;
    const input=ref&&load?(produced.get(iceKey(ref))||ref):model;
    const id=(i+1)+' '+r.cmd;
    const save=ref&&!load;
    if(save)produced.set(iceKey(ref),id+' · '+ref);
    links.push('<li>'+esc(input)+' → <b>'+esc(id)+'</b>'+esc(save?' → '+ref:'')+'</li>');
    if(!['PLOT','PRINT','COMMENT','PARAMS','TITLE','DOCUMENT','SENSITIV','OPTIMIZE'].includes(r.cmd)&&!save)model=id;
  }
  dialog(tr('routes'),'<p>'+tr('routeHint')+'</p><div class="actions">'+btn('fork','branch',true)+btn('skip','skipStep')+'</div>'+
    '<h3>'+tr('module')+'</h3><div class="actions"><select id="groupFrom">'+options+'</select> — <select id="groupTo">'+options+'</select></div><p id="minutes"></p><button id="deleteRange">'+labText('Удалить диапазон…|Delete range…|删除范围…')+'</button>'+
    '<div class="actions"><input id="moduleName" value="'+tr('module')+' '+(chosen+1)+'">'+btn('makeGroup','groupRoute')+(module?btn('ungroup','ungroup'):'')+'</div>'+
    '<details><summary>'+tr('linksIO')+'</summary><ol>'+links.join('')+'</ol></details>'+
    '<h3>'+tr('diffRoutes')+'</h3><select id="diffTarget">'+docs.map((d,i)=>i!==active?opt(i,d.name):'').join('')+opt(-1,tr('previousRevision'))+'</select><div id="routeDiff"></div>');
  $('diffTarget').onchange=()=>{const target=docs[+$('diffTarget').value];$('routeDiff').innerHTML=compareText(target?.source??historyList[pointer-1]??$('editor').value,$('editor').value)};
  $('diffTarget').onchange();
  $('fork').onclick=()=>{
    const lines=sourceLines().slice(0,b.end+1);if(module)lines.push('#@end');
    $('dialog').close();addRoutes([{name:fileName.replace(/\.ice$/i,'')+'-'+(docs.length+1)+'.ice',source:lines.join('\n'),files:Object.assign(Object.create(null),files),changed:true,branch:fileName+' · '+(chosen+1)}]);
  };
  $('skip').onclick=()=>{const lines=sourceLines();for(let i=b.line;i<=b.end;i++)lines[i]='#@off '+lines[i];rewriteLines(lines,b.line)};
  if(module)$('ungroup').onclick=()=>{const lines=sourceLines();lines.splice(module.to,1);lines.splice(module.from,1);rewriteLines(lines,b.line-1)};
  const range=()=>rows.slice(+$('groupFrom').value,+$('groupTo').value+1);
  $('groupFrom').value=$('groupTo').value=Math.max(0,chosen);
  $('groupFrom').onchange=$('groupTo').onchange=()=>{
    const chosen=range();let minutes=0,other=0;
    for(const {cmd,p} of chosen){
      const m=p.TIME?.match(/^([\d.eEdD+-]+)(min|s|h)?(?:\[S\])?$/i);
      if(m)minutes+=Number(m[1].replace(/[dD]/,'e'))*({s:1/60,h:60}[m[2]?.toLowerCase()]||1);
      else if(['OXIDIZE','EPITAXY','MACRO'].includes(cmd))other++;
    }
    $('minutes').textContent=tr('timeRange')+' · '+fmt(minutes,7)+' '+tr('min')+(other?' · '+tr('notTimed')+' '+other:'');
    $('makeGroup').disabled=!chosen.length||modules(rows).some(g=>!g.cycle&&g.from<=chosen.at(-1).end&&g.to>=chosen[0].line);
  };
  $('groupFrom').onchange();
  $('deleteRange').onclick=()=>{
    const a=+$('groupFrom').value,b=+$('groupTo').value;
    if(confirm(labText('Удалить операции|Delete operations|删除操作')+' '+(Math.min(a,b)+1)+'–'+(Math.max(a,b)+1)+'?'))editorDelete(rows,a,b);
  };
  $('makeGroup').onclick=()=>{
    const selected=range(),lines=sourceLines(),i=selected[0].line;
    lines.splice(selected.at(-1).end+1,0,'#@end');lines.splice(i,0,'#@module '+($('moduleName').value.trim()||tr('module')));rewriteLines(lines,i+1);
  };
}
$('routes').onclick=routeDialog;
