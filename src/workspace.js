'use strict';
// Shared desktop conventions with RFE Studio. Keep command handlers and project
// serialization in the application. This shell only routes existing actions.
Object.assign(strings,{
 studioFile:'Файл|File|文件',focusScene:'Развернуть рабочую область|Expand workspace|展开工作区',
 shelfPrev:'Предыдущие инструменты|Previous tools|上一组工具',shelfNext:'Следующие инструменты|More tools|更多工具',
 splitScene:'Высота модели|Model height|模型高度'
});
function setupWorkspace(){
 const toggle=$('fileToggle'),menu=$('fileMenu'),shelf=$('studioTools'),split=$('sceneSplit');
 function close(){menu.hidden=true;toggle.setAttribute('aria-expanded','false')}
 toggle.onclick=()=>{
  if(!menu.hidden)return close();
  menu.replaceChildren();
  function add(label,action){
   const command=document.createElement('button');
   command.textContent=label;
   command.onclick=()=>{close();toggle.focus({preventScroll:true});action()};
   menu.append(command);
   return command;
  }
  for(const id of ['newTab','open','save','project','export','printing']){
   add(tr(id),()=>$(id).click()).disabled=$(id).disabled;
  }
  if(window.studioDesktop?.runtimeSettings){
   add(runtimeTitle(),showRuntime).id='runtimeMenu';
  }
  menu.hidden=false;toggle.setAttribute('aria-expanded','true');menu.firstChild.focus();
 };
 document.addEventListener('pointerdown',e=>{if(!$('fileGroup').contains(e.target))close()});
 $('fileGroup').onfocusout=e=>{if(!e.currentTarget.contains(e.relatedTarget)&&e.relatedTarget)close()};
 $('fileGroup').onkeydown=e=>{
  if(menu.hidden)return;
  const dir=e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0;
  if(dir){
   e.preventDefault();
   const all=[...menu.children].filter(b=>!b.disabled);
   all[(all.indexOf(e.target)+dir+all.length)%all.length]?.focus();
  }
  if(e.key==='Escape'){e.stopPropagation();close();toggle.focus()}
 };
 const update=()=>{
  const overflow=shelf.scrollWidth>shelf.clientWidth+1;
  $('shelfPrev').disabled=!overflow||shelf.scrollLeft<1;
  $('shelfNext').disabled=!overflow||shelf.scrollLeft+shelf.clientWidth>=shelf.scrollWidth-1;
 };
 $('shelfPrev').onclick=()=>shelf.scrollBy(-shelf.clientWidth*.7,0);
 $('shelfNext').onclick=()=>shelf.scrollBy(shelf.clientWidth*.7,0);
 shelf.onscroll=update;
 new ResizeObserver(update).observe(shelf);
 new MutationObserver(update).observe(shelf,{subtree:true,childList:true});
 const scene=$('scene'),focus=$('focusScene');
 function expand(on){
  document.body.classList.toggle('sceneFocus',on);
  focus.setAttribute('aria-pressed',String(on));requestAnimationFrame(draw);
 }
 focus.onclick=()=>expand(!document.body.classList.contains('sceneFocus'));
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!$('dialog').open&&document.body.classList.contains('sceneFocus'))expand(false);
 });
 new MutationObserver(()=>{if(scene.hidden)expand(false)}).observe(scene,{attributes:true,attributeFilter:['hidden']});
 let ratio=48;
 try{ratio=Number(classroomStore.getItem('vlsi.scene.height'))||48}catch{}
 function adjust(v,save){
  ratio=Math.round(Math.max(30,Math.min(65,v)));
  scene.style.setProperty('--sceneHeight',ratio+'%');
  split.setAttribute('aria-valuenow',ratio);
  split.setAttribute('aria-label',tr('splitScene'));
  split.title=tr('splitScene')+' · '+ratio+'%';
  if(save)try{classroomStore.setItem('vlsi.scene.height',String(ratio))}catch{}
 }
 adjust(ratio,false);
 new MutationObserver(()=>adjust(ratio,false)).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 split.onpointerdown=e=>{if(!e.button)split.setPointerCapture(e.pointerId)};
 split.onpointermove=e=>{
  if(!split.hasPointerCapture(e.pointerId))return;
  const box=scene.parentElement.getBoundingClientRect();
  adjust(100*(e.clientY-box.top)/box.height,false);
 };
 split.onlostpointercapture=()=>adjust(ratio,true);
 split.ondblclick=()=>adjust(48,true);
 split.onkeydown=e=>{
  if(['ArrowUp','ArrowDown','Home','End','Enter'].includes(e.key)){
   e.preventDefault();
   adjust(({Home:30,End:65,Enter:48})[e.key]??ratio+(e.key==='ArrowUp'?-3:3),true);
  }
 };
}
setupWorkspace();
