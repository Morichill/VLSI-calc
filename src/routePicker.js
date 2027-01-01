'use strict';

// Keep a small window around the active document even in multi-wafer folders.
if(typeof module==='undefined')strings.routePicker='Найти маршрут|Find route|查找流程';
function visibleRouteRange(size,index,limit=31){
 const start=Math.max(0,Math.min(index-Math.floor(limit/2),size-limit));
 return {start,end:Math.min(size,start+limit)};
}

function routeSearchKey(value){
 return value.normalize('NFKC').toLowerCase().replaceAll('\\','/');
}
function filterOpenRoutes(routes,query,dirtyOnly){
 const words=routeSearchKey(query).trim().split(/\s+/);
 return routes.filter(item=>{
  if(dirtyOnly&&!item.dirty)return false;
  return words.every(word=>/^#\d+$/.test(word)?Number(word.slice(1))===item.index+1:item.key.includes(word));
 });
}
function routeChanged(index){
 const doc=docs[index];
 return !!((index===active?changed:doc.changed)||doc.projectDirty||doc.macroDirty);
}
function routeLabel(index){
 return {name:index===active?fileName:docs[index].name,dirty:routeChanged(index)};
}
function updateRouteStrip(){
 const tabs=$('tabs'),picker=$('routePicker');
 const {start,end}=visibleRouteRange(docs.length,active);
 const selectedChanged=tabs.dataset.active!==String(active);
 const shifted=tabs.dataset.start!==String(start);
 const focus=tabs.contains(document.activeElement);
 const title=tr('routePicker');
 const count=(active+1)+' / '+docs.length;
 tabs.ariaLabel=tr('routes');
 picker.title=picker.ariaLabel=title+' · '+count+' (Ctrl + Shift + F)';
 if(picker.textContent!==count)picker.textContent=count;
 picker.hidden=docs.length<2;
 while(tabs.childElementCount>end-start)tabs.lastElementChild.remove();
 for(let i=start;i<end;i++){
  let tab=tabs.children[i-start];
  if(!tab){
   tab=document.createElement('button');
   tab.setAttribute('role','tab');
   tabs.append(tab);
  }
  const {name,dirty}=routeLabel(i);
  const label=(dirty?'● ':'')+name;
  if(tab.textContent!==label)tab.textContent=label;
  if(tab.title!==name)tab.title=name;
  if(tab.dataset.tab!==String(i)){
   tab.dataset.tab=i;
   tab.setAttribute('aria-posinset',i+1);
  }
  if(tab.getAttribute('aria-setsize')!==String(docs.length))tab.setAttribute('aria-setsize',docs.length);
  if(tab.getAttribute('aria-selected')!==String(i===active)){
   tab.setAttribute('aria-selected',i===active);
   tab.tabIndex=i===active?0:-1;
  }
 }
 if(selectedChanged||shifted){
  tabs.dataset.start=start;
  tabs.dataset.active=active;
  const selected=tabs.children[active-start];
  if(focus)selected.focus({preventScroll:true});
  selected.scrollIntoView({block:'nearest',inline:'nearest'});
 }
 $('recover').hidden=!recovery;
}

function openRoutePicker(){
 const t=labText;
 const owner=docs;
 const routes=docs.map((doc,index)=>{
  const {name,dirty}=routeLabel(index);
  return {index,name,dirty,key:routeSearchKey(name)};
 });
 const hint=t('Часть пути или номер, например #42|Path or number, e.g. #42|路径或编号，例如 #42');
 dialog(tr('routePicker'),
  '<div id="routeFinder"><div class="routeSearch"><input type="search" id="routeQuery" autocomplete="off" '+
  'aria-label="'+hint+'" placeholder="'+hint+'" role="combobox" aria-expanded="true" aria-controls="routeMatches">'+
  '<label><input id="routeDirtyOnly" type="checkbox"> '+t('Изменённые|Modified|已修改')+'</label></div>'+
  '<div id="routeMatches" role="listbox" aria-label="'+tr('routes')+'"></div>'+
  '<div class="routePages"><span id="routeCount" role="status"></span>'+
  '<button id="routePrev" aria-label="'+t('Назад|Previous|上一页')+'">‹</button>'+
  '<button id="routeNext" aria-label="'+t('Далее|Next|下一页')+'">›</button></div></div>');
 const query=$('routeQuery'),list=$('routeMatches'),prev=$('routePrev'),next=$('routeNext');
 const count=$('routeCount'),dirtyOnly=$('routeDirtyOnly'),limit=12;
 let matches=routes,position=active;
 function render(){
  const start=Math.floor(position/limit)*limit,end=Math.min(start+limit,matches.length);
  const rows=document.createDocumentFragment();
  for(let i=start;i<end;i++){
   const route=matches[i];
   const row=document.createElement('div');
   row.id='routeChoice'+i;
   row.dataset.position=i;
   row.setAttribute('role','option');
   row.setAttribute('aria-selected',i===position);
   row.setAttribute('aria-setsize',matches.length);
   row.setAttribute('aria-posinset',i+1);
   if(route.index===active)row.setAttribute('aria-current','true');
   const number=document.createElement('span'),name=document.createElement('span');
   number.textContent='#'+(route.index+1);
   name.textContent=(route.dirty?'● ':'')+route.name;
   name.title=route.name;
   row.append(number,name);
   rows.append(row);
  }
  list.replaceChildren(rows);
  if(matches.length){
   const id='routeChoice'+position;
   query.setAttribute('aria-activedescendant',id);
   $(id).scrollIntoView({block:'nearest'});
  }else{
   query.removeAttribute('aria-activedescendant');
   list.textContent=t('Нет подходящих маршрутов|No matching routes|未找到匹配的流程');
  }
  count.textContent=matches.length?(start+1)+'–'+end+' / '+matches.length:'0 / '+routes.length;
  prev.disabled=start===0;
  next.disabled=end>=matches.length;
 }
 function filter(){
  matches=filterOpenRoutes(routes,query.value,dirtyOnly.checked);
  position=0;
  render();
 }
 function move(index){
  position=Math.max(0,Math.min(matches.length-1,index));
  render();query.focus({preventScroll:true});
 }
 function choose(i){
  if(!matches[i]||owner!==docs)return;
  const index=matches[i].index;
  $('dialog').close();
  if(index!==active)activate(index);
 }
 list.onclick=event=>{
  const row=event.target.closest('[data-position]');
  if(row)choose(Number(row.dataset.position));
 };
 prev.onclick=()=>move((Math.floor(position/limit)-1)*limit);
 next.onclick=()=>move((Math.floor(position/limit)+1)*limit);
 query.oninput=filter;
 dirtyOnly.onchange=filter;
 query.onkeydown=event=>{
  if(event.isComposing)return;
  const delta={ArrowDown:1,ArrowUp:-1,PageDown:limit,PageUp:-limit};
  if(event.key==='Enter')choose(position);
  else if(Object.hasOwn(delta,event.key))move(position+delta[event.key]);
  else return;
  event.preventDefault();
 };
 render();query.focus();
}

function installRoutePicker(){
 $('routePicker').onclick=openRoutePicker;
 $('tabs').onkeydown=event=>{
  const index={ArrowLeft:active-1,ArrowRight:active+1,Home:0,End:docs.length-1}[event.key];
  if(!Number.isInteger(index))return;
  event.preventDefault();
  if(index>=0&&index<docs.length&&index!==active)activate(index);
 };
 document.addEventListener('keydown',event=>{
  if(event.defaultPrevented||event.isComposing||$('dialog').open)return;
  if(!event.metaKey&&chord(event)===keyboardFixedKeys.workspace.routePicker){
   event.preventDefault();
   openRoutePicker();
  }
 });
}

if(typeof module!=='undefined')module.exports={visibleRouteRange,routeSearchKey,filterOpenRoutes};
else installRoutePicker();
