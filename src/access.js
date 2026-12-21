'use strict';
Object.assign(strings,{
 palette:'Команды и доступность|Commands and accessibility|命令和辅助功能',paletteFind:'Команда или параметр|Command or parameter|命令或参数',keyboard:'Сочетания клавиш|Shortcuts|键盘快捷键',highContrast:'Высокий контраст|High contrast|高对比度',focusMap:'Порядок фокуса|Focus order|焦点顺序',graphLabels:'Подписи графика|Graph labels|图表标签',overflowCheck:'Проверка переполнения|Check text overflow|检查文字溢出',clipped:'Не помещается текст|Text overflow|文字溢出',hotkeyHint:'Выберите поле и нажмите сочетание с Alt или Ctrl. Для палитры всегда доступно Ctrl + K.|Focus a key field and press an Alt or Ctrl combination. Ctrl + K always opens the palette.|选中输入框后按 Alt 或 Ctrl 组合键。Ctrl + K 始终打开命令面板。',resetKeys:'Вернуть клавиши|Restore keys|重置快捷键',
});
const tipsICE={
 ENERGY:'Энергия одного падающего иона определяет параметры пробега в материале.|Energy per incident ion determines the range parameters in the material.|每个入射离子的能量决定其在材料中的射程参数。',
 DOSE:'Число ионов на единицу площади. Для объёмной концентрации используется другая размерность.|Number of ions per unit area. Volume concentration uses different units.|单位面积的离子数，与体浓度的单位不同。',
 CONC:'Объёмная концентрация легирующей примеси в подложке.|Volume concentration of the substrate dopant.|衬底中掺杂剂的体浓度。',
 DXSI:'Запрошенный шаг сетки в кремнии. После перестроения проверьте фактический шаг под графиком.|Requested silicon mesh spacing. Check the actual spacing below the graph after remeshing.|硅中的目标网格步长，重新划分后请检查实际步长。',
 XMAX:'Глубина расчётной области с учётом расхода кремния.|Simulation depth accounting for consumed silicon.|考虑硅消耗的计算区域深度。',
 TEMP:'Температура в начале термического шага.|Temperature at the start of a thermal step.|热处理开始时的温度。',
 TIME:'Длительность технологической операции.|Duration of the process step.|工艺步骤持续时间。',
 OXTHI:'Заданная толщина оксида к завершению операции.|Target oxide thickness at the end of the operation.|工艺结束时目标氧化层厚度。',
 TRTE:'Изменение температуры за минуту. Отрицательное значение означает охлаждение.|Temperature change per minute. A negative value indicates cooling.|每分钟温度变化。负值表示冷却。',
};
function termDialog(cmd,k){
  const type=fieldSpec(cmd)[k]||'';
  const render=locale=>{
    const word=strings[k]?.split('|')[locale]||k;
    return '<b>'+esc(word)+'</b><p>'+esc(tipsICE[k]?.split('|')[locale]||[strings[cmd]?.split('|')[locale]||cmd,k,type].join(' · '))+'</p>';
  };
  dialog(cmd+' · '+k+' · '+(symbolsICE[k]||'')+' '+type,'<select id="termLang">'+$('lang').innerHTML+'</select><div id="termText"></div><hr>'+['RU','EN','中文'].map((s,j)=>'<p>'+s+' · '+esc(strings[k]?.split('|')[j]||k)+'</p>').join(''));
  $('termLang').selectedIndex=lang;$('termLang').onchange=()=>$('termText').innerHTML=render($('termLang').selectedIndex);$('termLang').onchange();
}
const defaultKeys={run:'Ctrl+Enter',open:'Alt+KeyO',export:'Alt+KeyE',newTab:'Alt+KeyN',layout:'Alt+KeyL',project:'Alt+KeyJ',code:'Alt+KeyI'};
const synonyms={
 IMPLANT:'доза внедрение пучок ионы легирование beam doping dose 离子 掺杂',OXIDIZE:'диффузия термообработка нагрев отжиг diffusion anneal oxidation 氧化 退火 扩散',SUBSTR:'пластина подложка wafer silicon substrate 晶圆 衬底',
 DEPOSIT:'плёнка пленка напыление осаждение film 沉积',PLOT:'кривая график profile graph 曲线',GRID:'шаг сетка mesh 网格',ETCH:'удаление травитель etching 蚀刻',
 PRINT:'принтер таблица бумага listing printer 表格',EPITAXY:'наращивание рост growth 生长'
};
const access={keys:{...defaultKeys},contrast:false,labels:100,focus:false,check:false};
const chord=e=>[e.ctrlKey?'Ctrl':'',e.altKey?'Alt':'',e.shiftKey?'Shift':'',e.code].filter(Boolean).join('+');
function focusNumbers(){
  const box=$('focusOrder');box.replaceChildren();
  if(!access.focus)return;
  let n=0;
  const root=$('dialog').open?$('dialog'):document;
  if(box.parentNode!==($('dialog').open?$('dialog'):document.body))($('dialog').open?$('dialog'):document.body).append(box);
  for(const el of root.querySelectorAll('button,input,textarea,select,summary,a[href],[tabindex]')){
    if(el.disabled||el.tabIndex<0||!el.getClientRects().length)continue;
    const r=el.getBoundingClientRect();n++;
    if(r.bottom<0||r.top>innerHeight)continue;
    const badge=document.createElement('span');badge.textContent=n;
    Object.assign(badge.style,{left:Math.max(0,r.left-3)+'px',top:Math.max(0,r.top-3)+'px'});box.append(badge);
  }
}
function checkOverflow(){
  const pane=$('dialog'),note=$('overflowAlert');
  if(!access.check||!pane.open){note.hidden=true;return}
  if(note.parentNode!==pane)pane.append(note);
  const issues=[...pane.querySelectorAll('button,select,label,h2,p,summary')].filter(el=>el.offsetWidth&&
    (el.scrollWidth>el.clientWidth+2||el.getBoundingClientRect().right>pane.getBoundingClientRect().right+1));
  const text=issues.map(el=>el.id||el.textContent.slice(0,24)).join(', ');
  note.textContent=text?tr('clipped')+' · '+text:tr('noIssues');
  note.classList.toggle('lost',!!text);note.hidden=false;
}
function applyAccess(){
  document.body.classList.toggle('contrast',!!access.contrast);
  document.documentElement.style.setProperty('--labelSize',Math.min(175,Math.max(80,+access.labels))+'%');
  for(const el of document.querySelectorAll('#canvas svg text'))el.style.fontSize=(Number(el.getAttribute('font-size'))*access.labels/100)+'px';
  try{localStorage.setItem('vlsi.access',JSON.stringify(access))}catch{}
  focusNumbers();checkOverflow();
}
function palette(){
  if($('dialog').open)return;
  commitFields();
  const actions=Object.entries({run:'run',open:'open',newTab:'newTab',project:'project',layout:'layout',export:'export',code:'code',services:'services',printing:'printing',analysis:'analysis'}).map(([id,k])=>({name:tr(k),alt:strings[k],invoke:()=>$(id).click()}));
  actions.push({name:labText('Рецензирование|Review|评审')+' · F2',invoke:rvOpen});
  for(const cmd of Object.keys(templates)){
    actions.push({name:cmd+' · '+tr(cmd),alt:[strings[cmd],synonyms[cmd]].join(' '),invoke:()=>{
      const i=blocks().find(b=>b.cmd==='END')?.line??sourceLines().length;
      replace({line:i,end:i-1},[recipe(cmd)]);
    }});
  }
  for(const [id,sheet] of Object.entries(coatingSheets)){
    actions.push({name:tr('coatings')+' / '+labText(sheet.title),alt:sheet.title+' '+id,invoke:()=>labSheet(sheet)});
  }
  const seen=new Set();
  for(const cmd of commands)for(const k in fieldSpec(cmd)){
    if(seen.has(k))continue;seen.add(k);
    actions.push({name:k+' · '+tr(k),alt:strings[k],invoke:()=>termDialog(cmd,k)});
  }
  dialog(tr('palette')+' · Ctrl + K','<input id="paletteSearch" placeholder="'+tr('paletteFind')+'"><div id="paletteResults"></div>'+
    '<div class="checks">'+checkBox('contrast',tr('highContrast'),access.contrast)+checkBox('focus',tr('focusMap'),access.focus)+checkBox('check',tr('overflowCheck'),access.check)+'</div>'+
    '<label class="row">'+tr('graphLabels')+' <input type="range" min="80" max="175" id="labelsSize" value="'+access.labels+'"></label>'+
    '<details><summary>'+tr('keyboard')+'</summary><p>'+tr('hotkeyHint')+'</p>'+Object.keys(defaultKeys).map(k=>'<label class="row">'+tr(k)+'<input readonly data-key="'+k+'" value="'+esc(access.keys[k])+'"></label>').join('')+btn('resetKeys','resetKeys')+'</details>');
  const search=$('paletteSearch');
  search.oninput=()=>{
    const str=search.value.toLowerCase();
    const found=actions.filter(a=>(a.name+' '+(a.alt||'')).toLowerCase().includes(str));
    $('paletteResults').innerHTML=found.map((a,j)=>'<button data-action-index="'+j+'">'+esc(a.name)+'</button>').join('');
    for(const el of $('paletteResults').children)el.onclick=()=>{$('dialog').close();found[+el.dataset.actionIndex].invoke()};
    focusNumbers();
  };
  search.onkeydown=e=>{if(e.key==='Enter'||e.key==='ArrowDown'){
    e.preventDefault();const first=$('paletteResults').firstElementChild;
    if(e.key==='Enter')first?.click();else first?.focus();
  }};
  search.oninput();search.focus();
  $('labelsSize').oninput=e=>{access.labels=+e.target.value;applyAccess()};
  for(const k of ['contrast','focus','check'])$(k).onchange=e=>{access[k]=e.target.checked;applyAccess()};
  for(const el of $('content').querySelectorAll('[data-key]'))el.onkeydown=e=>{
    if(!(e.altKey||e.ctrlKey)||!/^Key[A-Z]$|^Enter$|^Digit\d$/.test(e.code))return;
    e.preventDefault();const key=chord(e);
    if(['Ctrl+KeyK','Ctrl+KeyP','Ctrl+KeyS'].includes(key)||Object.values(access.keys).includes(key))return;
    el.value=access.keys[el.dataset.key]=key;applyAccess();
  };
  $('resetKeys').onclick=()=>{access.keys={...defaultKeys};applyAccess();$('dialog').close()};
}
function setupAccess(){
  try{
    const data=JSON.parse(localStorage.getItem('vlsi.access'));
    if(data?.keys){for(const k of Object.keys(defaultKeys))if(typeof data.keys[k]==='string')access.keys[k]=data.keys[k];
      for(const k of ['contrast','check','focus'])access[k]=!!data[k];access.labels=Number(data.labels)||100}
  }catch{}
  $('palette').onclick=palette;
  document.addEventListener('keydown',e=>{
    if($('dialog').open)return;
    const key=chord(e);
    if(key==='Ctrl+KeyK'){e.preventDefault();palette();return}
    for(const id of Object.keys(access.keys))if(access.keys[id]===key){e.preventDefault();$(id).click();break}
  });
  const refresh=()=>{focusNumbers();checkOverflow()};
  new MutationObserver(refresh).observe($('content'),{childList:true,subtree:true});
  $('dialog').addEventListener('close',refresh);
  window.addEventListener('resize',refresh);
  document.addEventListener('scroll',()=>{if(access.focus)focusNumbers()},true);
  applyAccess();
}
