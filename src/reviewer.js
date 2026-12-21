'use strict';
// Each entry points at an actual Studio control, in roadmap order.
const rvTools=[
 ['code','editor','Редактор команд|Command editor|命令编辑器','DXSI · µm','Шаг сетки в Si. Сравните DXSI с XMAX.|Mesh step in Si. Compare DXSI with XMAX.|硅中网格步长。请比较 DXSI 和 XMAX。'],
 ['layerLab stackEdit','fb','Редактор слоёв|Layer editor|层编辑器','z · nm','Нижняя граница слоя должна быть глубже верхней.|The bottom boundary must be deeper than the top.|下边界必须深于上边界。'],
 ['lithography maskEditLab','editBias','Редактор масок|Mask editor|掩模编辑器','Δ · µm','Положительное смещение расширяет фигуры.|A positive offset expands shapes.|正偏移扩大图形。'],
 ['implants','beam_U','Мастер имплантации|Implant wizard|注入向导','U · kV','Энергия иона зависит от напряжения и заряда.|Ion energy depends on voltage and charge.|离子能量取决于电压和电荷。'],
 ['printing','margin','Окно печати|Print setup|打印设置','mm','Поля уменьшают доступную ширину страницы.|Margins reduce printable page width.|页边距减小可打印宽度。'],
 ['materials','matList','Каталог материалов|Material catalogue|材料目录','ρ · g/cm³','Сверьте плотность с фазой материала.|Check density against the material phase.|核对密度和材料相态。'],
 ['layerLab','layerScale','Просмотр сечения|Cross section|截面视图','z · nm','Сравните масштабный и условный вид границ.|Compare scaled and schematic boundaries.|比较实际比例与示意边界。'],
 ['profiles meshOne','stepSi','Редактор сетки|Mesh editor|网格编辑器','Δz · nm','Уменьшите шаг у пика профиля.|Decrease spacing near the profile peak.|减小峰值附近的步长。'],
 ['waferDesign','wafer_diameter','Карта пластины|Wafer map|晶圆图','Ø · mm','Диаметр и отступ от края ограничивают рабочую площадь.|Diameter and edge exclusion limit usable area.|直径和边缘排除限制有效面积。'],
 ['profiles view','quantity','Таблица узлов|Node table|节点表','z · µm / N · cm⁻³','Выберите величину и сравните соседние узлы.|Choose a quantity and compare adjacent nodes.|选择物理量并比较相邻节点。'],
 ['coatings epiCvdLab','epiCvd_T','Панель роста|Growth panel|生长面板','T · K','Для роста SiGe температура задаётся в кельвинах.|SiGe growth temperature is in kelvin.|SiGe 生长温度使用开尔文。'],
 ['coatings ebeamFilmLab [data-section=columns]','columns_width','Микроструктура|Microstructure|微结构','W · nm','Ширина поля задаёт размер области наблюдения.|Field width sets the observation region.|宽度决定观测区域。'],
 ['coatings epiCvdLab [data-section=misfitNet]','misfitNet_f','Дислокации|Dislocations|位错','f · %','Рассогласование решётки вводится в процентах.|Enter lattice mismatch as a percentage.|晶格失配使用百分数。'],
 ['sensitivity configure','vary0','Чувствительность|Sensitivity|灵敏度','[S] · %','Отметьте параметр для оценки влияния его изменения.|Mark the parameter to probe its influence.|选择参数以评估其影响。'],
 ['optimization configure','goalVal','Оптимизация|Optimization|优化','OXTHI · µm / VTH · V','Проверьте единицы выбранной цели.|Check the unit of the selected target.|核对目标单位。'],
 ['research measureImportLab','measureImport_data','Импорт эксперимента|Measurement import|测量导入','x · µm / N · cm⁻³','Укажите единицы исходных столбцов до пересчёта.|Set source column units before conversion.|转换前指定原始列单位。'],
 ['profiles seriesLab','labBase','Сравнение вариантов|Compare variants|方案比较','ΔN · cm⁻³','Выберите базовую серию для разности.|Select the baseline series for differences.|选择差值的基准系列。'],
 ['course labBookLab','labBook_notes','Журнал практикума|Lab notebook|实验日志','t · s / T · °C','Запишите условия и вывод до следующего опыта.|Record conditions and conclusion before the next experiment.|下一次实验前记录条件和结论。'],
 ['profiles export','rvFormat','Экспорт публикации|Publication export|出版导出','SVG / CSV · µm','Проверьте подписи осей и выберите формат.|Check axis labels and choose a format.|检查轴标签并选择格式。'],
 ['project','projectName','Настройки проекта|Project settings|项目设置','.vlsi · UTF-8','Задайте имя для передачи проекта.|Name the project before sharing.|共享前命名项目。']
];
const rvBook=[];
let rvLast=0,rvBase=null;
function rvScope(){
 if($('dialog').open){
  for(const [i,[,id]] of rvTools.entries()){
   if(i===13&&$('goal'))continue;
   if($('content').querySelector('#'+id))return i;
  }
  return -1;
 }
 return !$('editor').hidden&&$('editor').offsetWidth?0:page==='profiles'&&table?9:-1;
}
function rvFields(i){
 const parent=$('dialog').open?$('content'):document;
 const ids=i===0?['editor']:i===9?['quantity','stage']:null;
 const nodes=ids?ids.map($):parent.querySelectorAll('input[id],select[id],textarea[id]');
 const fields={};
 for(const e of nodes){
  if(!e||['file','password','hidden','button'].includes(e.type)||!e.id||e.id==='refPath')continue;
  fields[e.id]=e.type==='checkbox'||e.type==='radio'?String(e.checked):e.value;
 }
 if(i===2&&$('editView').reviewShapes)fields.shapes=JSON.stringify($('editView').reviewShapes());
 if(i===1||i===6)fields.films=JSON.stringify(docs[active].films||[]);
 if(i!==0)fields.ICE=$('editor').value;
 return fields;
}
function rvChanges(a,b){
 return [...new Set([...Object.keys(a),...Object.keys(b)])].filter(k=>a[k]!==b[k]).map(k=>({key:k,from:a[k]??'—',to:b[k]??'—'}));
}
function rvValidate(v){
 const str=(s,max)=>typeof s==='string'&&s.length<=max;
 if(v?.format!=='VLSI-review/1'||!Number.isInteger(v.tool)||!rvTools[v.tool]||
  !str(v.name,80)||!v.name.trim()||!str(v.project,256)||!str(v.route,256)||!str(v.version,80)||!v.version||
  !v.fields||typeof v.fields!=='object'||Array.isArray(v.fields)||!Object.hasOwn(v.fields,rvTools[v.tool][1])||
  Object.keys(v.fields).some(k=>!/^\w{1,80}$/.test(k)||!str(v.fields[k],500000))||
  !Array.isArray(v.notes)||v.notes.length>100||v.notes.some(n=>!n||n.version!==v.version||!str(n.object,80)||!Object.hasOwn(v.fields,n.object)||!str(n.text,2000))||
  JSON.stringify(v).length>600000)throw Error('review');
 return v;
}
function rvExcerpt(text,other){
 if(text.length<180)return esc(text);
 let i=0;
 while(i<text.length&&text[i]===other[i])i++;
 const start=Math.max(0,i-64),end=Math.min(text.length,i+256);
 return (start?'…':'')+esc(text.slice(start,end))+(end<text.length?'…':'');
}
function rvDiff(a,b){
 const changes=rvChanges(a,b);
 return changes.length?changes.map(d=>'<article><b>'+esc(d.key)+'</b><pre>− '+rvExcerpt(d.from,d.to)+'</pre><pre>+ '+rvExcerpt(d.to,d.from)+'</pre></article>').join(''):
  labText('Изменений нет|No changes|没有更改');
}
function rvLaunch(i){
 const [path,id,title,unit,tip]=rvTools[i];
 if(rvScope()!==i){
  if($('dialog').open)$('dialog').close();
  for(const key of path.split(' ')){
   if(key==='view'&&table)continue;
   const control=key.startsWith('[')?document.querySelector(key):$(key);
   if(!control||control.disabled)return false;
   control.click();
  }
 }
 const field=$(id);
 if(!field||field.disabled||!field.getClientRects().length)return false;
 field.setAttribute('aria-description',labText(tip)+' · '+unit+' · F2');
 if(!field.labels?.length&&!field.hasAttribute('aria-label'))field.setAttribute('aria-label',labText(title)+' · '+unit);
 field.classList.add('rvTarget');
 const container=$('dialog').open?$('content'):document.body;
 document.querySelectorAll('#rvLive').forEach(e=>e.remove());
 const live=document.createElement('span');
 live.id='rvLive';live.setAttribute('role','status');live.setAttribute('aria-live','polite');
 container.append(live);

 if(!field.dataset.rvTracked){
  field.dataset.rvTracked='1';
  field.addEventListener('change',()=>{
   const out=$('rvLive');
   if(out&&rvScope()===i)out.textContent=labText(title)+' · '+field.id+' · '+(field.validity?.valid?'✓ '+(field.type==='checkbox'?field.checked:field.value.slice(0,100)):field.validationMessage);
  });
 }
 for(const error of container.querySelectorAll('#error,#validation,#filmError,#sheetError,#maskError,[id$="Error"]'))error.setAttribute('role','alert');
 field.focus();field.scrollIntoView({block:'nearest'});
 return true;
}
function rvOpen(){
 if($('rvDialog'))return;
 const t=labText,scope=rvScope(),focus=document.activeElement?.id;
 if(scope>=0)rvLast=scope;
 const box=document.createElement('dialog');
 box.id='rvDialog';box.setAttribute('aria-labelledby','rvTitle');
 document.body.append(box);
 const heading=t('Рецензирование|Review|评审');
 box.innerHTML='<header><b id="rvTitle">'+heading+' · F2</b><button id="rvClose">'+t('Закрыть|Close|关闭')+' · Esc</button></header>'+
 '<div class="rvBody"><label>'+t('Инструмент|Tool|工具')+' <select autofocus id="rvTool">'+rvTools.map((v,i)=>opt(String(i),t(v[2]))).join('')+'</select></label>'+
 '<div class="rvActions"><select id="rvGloss" aria-label="'+t('Язык подсказки|Hint language|提示语言')+'">'+['RU','EN','中文'].map((l,i)=>opt(String(i),l)).join('')+'</select><div id="rvHint" role="status"></div></div><div class="rvActions"><button id="rvGo" class="primary">'+t('К полю|Go to field|转到字段')+'</button><button id="rvExample">'+t('Пример проекта|Example project|项目示例')+' ↓</button></div>'+
 '<small>'+t('F2 возвращает к рецензии. Снимок включает текст ICE и поля инструмента. Сохраните JSON до закрытия приложения.|F2 returns to review. A snapshot includes ICE source and tool fields. Save JSON before closing the app.|F2 返回评审。快照含 ICE 源码和工具字段。关闭前保存 JSON。')+'</small>'+
 '<div id="rvStatus" role="status" aria-live="polite"></div><div id="rvError" role="alert"></div>'+
 '<div class="rvActions"><label>'+t('Имя снимка|Snapshot name|快照名称')+' <input id="rvName" maxlength="80"></label><button id="rvSave">'+t('Снять состояние|Capture|保存快照')+'</button></div>'+
 '<div class="rvActions"><label>'+t('Версия|Version|版本')+' <select id="rvList"></select></label><button id="rvExport">JSON ↓</button><label>'+t('Открыть|Import|导入')+' <input id="rvFile" type="file" accept=".json"></label></div>'+
 '<div id="rvRecord"><p id="rvIdentity"></p><div class="rvActions"><label>'+t('Объект|Object|对象')+' <select id="rvObject"></select></label>'+
 '<label>'+t('Замечание|Comment|意见')+' <input id="rvNote" maxlength="2000"></label><button id="rvAdd">'+t('Добавить|Add|添加')+'</button></div>'+
 '<ol id="rvNotes"></ol><details><summary>'+t('Поля снимка|Snapshot fields|快照字段')+'</summary><pre id="rvState"></pre></details>'+
 '<label>'+t('Сравнить с|Compare with|比较对象')+' <select id="rvOther"></select></label><div id="rvDiff"></div></div></div>';
 const mode=$('rvTool'),list=$('rvList'),other=$('rvOther'),obj=$('rvObject');
 const error=()=>{$('rvError').textContent=t('Проверьте данные, имя и размер снимка.|Check the data, name and snapshot size.|检查数据、名称和快照大小。')};
 const announce=s=>{$('rvError').textContent='';$('rvStatus').textContent=s};
 const selected=()=>rvBook[+list.value];
 function diff(){
  const target=other.value==='now'?(scope===+mode.value?rvFields(scope):null):rvBook[+other.value]?.fields;
  $('rvDiff').innerHTML=target?rvDiff(selected().fields,target):t('Откройте инструмент для сравнения.|Open the tool to compare.|请打开工具以比较。');
 }
 function show(){
  const v=selected();
  rvBase=rvBook.indexOf(v);
  if(!v)return;
  $('rvIdentity').textContent=[v.project,v.route,v.version].join(' · ');
  obj.innerHTML=Object.keys(v.fields).map(k=>opt(k,k===rvTools[v.tool][1]?k+' · '+rvTools[v.tool][3]:k)).join('');
  obj.value=Object.hasOwn(v.fields,focus)?focus:rvTools[v.tool][1];
  $('rvNotes').innerHTML=v.notes.map(n=>'<li>'+esc(n.object)+' · '+esc(n.text)+'</li>').join('');
  $('rvState').textContent=JSON.stringify(v.fields,null,2);
  other.innerHTML=opt('now',t('Текущее состояние|Current state|当前状态'))+[...list.options].filter(o=>o.value!==list.value).map(o=>opt(o.value,o.text)).join('');
  diff();
 }
 const gloss=$('rvGloss');
 gloss.value=String(lang);
 gloss.onchange=()=>{
  const m=rvTools[+mode.value],l=+gloss.value;
  $('rvHint').textContent=m[2].split('|')[l]+' · '+m[3]+' · '+m[4].split('|')[l];
 };
 function refresh(){
  const i=rvLast=+mode.value;
  gloss.onchange();
  $('rvSave').disabled=scope!==i;
  list.innerHTML=rvBook.map((v,j)=>v.tool===i?opt(String(j),v.name+' · '+(j+1)):'').join('');
  if(rvBook[rvBase]?.tool===i)list.value=String(rvBase);
  const empty=!list.options.length;
  list.disabled=$('rvExport').disabled=$('rvRecord').hidden=empty;
  announce(scope===i?t('Инструмент открыт|Tool open|工具已打开'):t('Выберите «К полю», затем F2.|Choose Go to field, then F2.|选择“转到字段”，然后按 F2。'));
  if(!empty)show();
 }
 function keep(v){
  rvValidate(v);
  if(rvBook.length>=32){$('rvError').textContent=t('Лимит сеанса · 32 снимка|Session limit · 32 snapshots|会话上限 · 32 个快照');return}
  rvBase=rvBook.push(v)-1;mode.value=String(v.tool);refresh();announce('✓ '+v.name);
 }
 mode.value=String(rvLast);mode.onchange=refresh;list.onchange=show;other.onchange=diff;
 $('rvSave').onclick=()=>{
  try{
   const i=+mode.value;
   if(i!==rvScope())throw Error();
   keep({format:'VLSI-review/1',name:$('rvName').value.trim(),tool:i,project:projectName,route:docs[active].name||'ICE',
    version:new Date().toISOString()+'-'+(rvBook.length+1),fields:rvFields(i),notes:[]});
  }catch{error()}
 };
 $('rvAdd').onclick=()=>{
  const text=$('rvNote').value.trim(),v=selected();
  if(!text)return error();
  const note={version:v.version,object:obj.value,text};
  try{rvValidate({...v,notes:[...v.notes,note]})}catch{return error()}
  v.notes.push(note);$('rvNote').value='';
  const item=document.createElement('li');item.textContent=note.object+' · '+text;$('rvNotes').append(item);announce('✓ '+note.object);
 };
 $('rvExport').onclick=()=>download('review-'+(rvBase+1)+'.json',JSON.stringify(selected()),'application/json');
 $('rvFile').onchange=async e=>{
  const picker=e.target,file=picker.files[0];if(!file)return;
  try{
   if(file.size>2400000)throw Error();
   const v=JSON.parse(await file.text());
   if(box.open&&file===picker.files[0])keep(v);
  }catch{if(box.open)error()}
  picker.value='';
 };
 $('rvExample').onclick=()=>{
  const i=+mode.value,key=[13,14].includes(i)?'fit.ice':'lab.ice';
  const route={name:key,source:examples[key]||examples['lab.ice'],files:{}};
  download('example-'+(7301+i*10)+'.vlsi',JSON.stringify({format:'VLSI-Studio',version:1,name:t(rvTools[i][2]),active:0,routes:[route]}),'application/json');
 };
 $('rvClose').onclick=()=>box.close();
 box.addEventListener('close',()=>box.remove());
 $('rvGo').onclick=()=>{
  const i=+mode.value;
  box.close();box.remove();
  if(!rvLaunch(i)){rvOpen();$('rvError').textContent=t('Сначала рассчитайте маршрут или откройте пример.|Run the route or open the example first.|请先运行流程或打开示例。')}
 };
 refresh();box.showModal();mode.focus();
}
document.addEventListener('keydown',e=>{
 if(e.key==='F2'&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
  e.preventDefault();e.stopImmediatePropagation();
  if(!e.repeat){if($('rvDialog'))$('rvDialog').close();else rvOpen()}
 }
},true);
