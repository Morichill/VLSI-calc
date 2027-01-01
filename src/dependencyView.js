'use strict';

// Count UTF-8 bytes with one scratch buffer per index, even for large archives.
function dependencyIndex(source,files,name,nodes){
 const sizes=new Map(),used=new Set(),folders=new Set(),rows=[];
 const encoder=new TextEncoder(),scratch=new Uint8Array(32768);
 function size(text){
  let bytes=0;
  for(let i=0;i<text.length;){
   const {read,written}=encoder.encodeInto(text.slice(i,i+scratch.length),scratch);
   i+=read;bytes+=written;
  }
  return bytes;
 }
 const sourceBytes=size(source);
 let total=sourceBytes;
 function visit(list,parent,depth){
  for(const node of list){
   const {key}=node;
   used.add(key);
   folders.add(key.slice(0,key.lastIndexOf('/')+1));
   rows.push({...node,parent,depth});
   visit(node.children,key,depth+1);
  }
 }
 visit(nodes,name,0);
 for(const key of Object.keys(files)){
  const bytes=size(files[key]);
  sizes.set(key,bytes);total+=bytes;
  if(!used.has(key))rows.push({key,depth:0});
 }
 if(!folders.size)folders.add('');
 return {sizes,total,sourceBytes,rows,folders};
}

function dependencyPanel(index){
 const t=labText,format=n=>n.toLocaleString(['ru','en','zh'][lang])+' '+tr('byteCount');
 const {rows,sourceBytes,total,sizes,folders}=index;
 const panel=$('dependencyPanel'),limit=50;
 const inputLabel=t('Путь или команда|Path or command|路径或命令');
 const issues=t('Только проблемы|Issues only|仅显示问题');
 const previous=t('Предыдущая страница|Previous page|上一页');
 const next=t('Следующая страница|Next page|下一页');
 const issue=row=>row.missing||row.cycle;
 const tools=rows.length>8||rows.some(issue);
 panel.innerHTML='<h3>'+tr('dependency')+' · '+format(total)+'</h3>'+
  '<div class="depTools"'+(tools?'':' hidden')+'>'+
  '<input type="search" id="depQuery" aria-controls="deps" aria-label="'+inputLabel+'" placeholder="'+inputLabel+'">'+
  '<label><input id="depIssues" type="checkbox"> '+issues+'</label>'+
  '<span role="status" id="depCount"></span>'+
  '<button id="depPrev" aria-label="'+previous+'" title="'+previous+'">‹</button>'+
  '<button id="depNext" aria-label="'+next+'" title="'+next+'">›</button></div>'+
  '<div id="deps" tabindex="0" aria-label="'+tr('dependency')+'"></div>';
 const query=$('depQuery'),only=$('depIssues'),list=$('deps');
 const back=$('depPrev'),forward=$('depNext');
 let matches=rows,first=0;
 function rowHtml(row){
  const detail=row.cycle?tr('cycle'):row.missing?tr('missingFile'):row.generated?tr('generated'):format(sizes.get(row.key));
  const owner=row.cmd?esc(row.parent)+' · '+(row.line+1):'';
  return '<li'+(issue(row)?' class="lost"':'')+' style="--level:'+Math.min(8,row.depth)+'">'+
   '<span>'+(row.cmd?'<b title="'+owner+'">'+esc(row.cmd)+' · </b>':'')+esc(row.key)+
   (row.depth?'<small>'+owner+'</small>':'')+'</span><span>'+detail+'</span></li>';
 }
 function render(){
  const end=Math.min(first+limit,matches.length);
  $('depCount').textContent=matches.length?(first+1)+'–'+end+' / '+matches.length:'0 / '+rows.length;
  back.hidden=forward.hidden=matches.length<=limit;
  back.disabled=first===0;
  forward.disabled=end===matches.length;
  list.innerHTML='<strong>'+esc(fileName)+'</strong> · '+format(sourceBytes)+
   '<ul>'+matches.slice(first,end).map(rowHtml).join('')+'</ul>'+
   (rows.length&&!matches.length?t('Совпадений нет|No matches|没有匹配项'):'');
  list.scrollTop=0;
 }
 function filter(){
  const words=routeSearchKey(query.value).trim().split(/\s+/).filter(Boolean);
  matches=rows.filter(row=>{
   if(only.checked&&!issue(row))return false;
   if(!words.length)return true;
   row.search??=routeSearchKey((row.cmd||'')+' '+row.key);
   return words.every(word=>row.search.includes(word));
  });
  first=0;render();
 }
 query.oninput=only.onchange=filter;
 back.onclick=()=>{first-=limit;render();if(back.disabled)forward.focus()};
 forward.onclick=()=>{first+=limit;render();if(forward.disabled)back.focus()};
 panel.onkeydown=event=>{
  if(!['PageUp','PageDown'].includes(event.key))return;
  const button=event.key==='PageUp'?back:forward;
  if(button.disabled||button.hidden)return;
  event.preventDefault();
  first+=button===back?-limit:limit;
  render();
 };
 render();

 const select=$('refPath'),pathOption=p=>opt(p,p||'./');
 if(folders.size<=limit){
  select.innerHTML=Array.from(folders,pathOption).join('');
  return;
 }
 // A different directory for every profile must not create thousands of options.
 const field=document.createElement('input'),options=document.createElement('datalist');
 options.id='refChoices';
 field.id='refPath';field.setAttribute('list',options.id);
 field.setAttribute('aria-label',tr('sourceFolder'));
 field.value=folders.values().next().value;
 select.replaceWith(field,options);
 function suggest(){
  const key=routeSearchKey(field.value);
  const items=[];
  for(const folder of folders){
   if(routeSearchKey(folder).includes(key))items.push(pathOption(folder));
   if(items.length===limit)break;
  }
  options.innerHTML=items.join('');
  $('rebind').disabled=!folders.has(field.value);
 }
 field.oninput=suggest;
 field.onfocus=()=>field.select();
 suggest();
}

if(typeof module!=='undefined')module.exports=dependencyIndex;
