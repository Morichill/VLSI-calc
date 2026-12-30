'use strict';
Object.assign(strings,{
 pinLeft:'Слева|Left|左侧',pinRight:'Справа|Right|右侧',offPanel:'Скрыть|Hide|隐藏',iconsOnly:'Только значки|Icons only|仅图标',
 detach:'График в отдельном окне|Open chart window|在新窗口显示图表',widthPanel:'Ширина инспектора, px|Inspector width, px|属性宽度，px',split:'Второй документ|Second document|第二个文档',
 projection:'Режим проектора|Projector mode|投影模式',monitor:'Экран|Display|显示器',monitorAccess:'Различать мониторы|Identify displays|识别显示器',
 resetLayout:'Сбросить раскладку|Reset layout|重置布局',student:'Студент|Student|学生',researcher:'Исследователь|Researcher|研究者',workspace:'Рабочее место|Workspace|工作区',noWindow:'Разрешите всплывающие окна для графика|Allow popups for the chart|请允许弹出窗口',
 swap:'Поменять местами|Swap|交换',pin:'Закрепление панелей|Panel docking|停靠面板',displayHint:'Без разрешения браузера раскладка привязана к размеру экрана.|Without display permission, layouts follow screen resolution.|未授权显示器访问时按分辨率保存布局。'
});
let chartWindow=null,displays=null,splitDoc=null,layoutState,monitorId,profileId='researcher';
const layoutDefaults=()=>({left:'left',right:'right',width:0,icons:false,project:false});
function screenKey(){
  const m=displays?.currentScreen||screen;
  return [m.label||'',m.width,m.height,m.left??'',m.top??''].join('.');
}
function layoutKey(){return 'vlsi.ui.1.'+monitorId+'.'+profileId}
function applyLayout(save=true){
  const {left,right,width,icons,project}=layoutState,root=document.body;
  root.dataset.workspace=profileId;
  root.classList.toggle('iconsOnly',icons);root.classList.toggle('projecting',project);
  root.style.setProperty('--inspector',width?width+'px':'clamp(268px,22vw,365px)');
  const tree=$('processTree'),inspector=$('properties');
  tree.hidden=left==='none';inspector.hidden=right==='none';
  tree.style.order=left==='right'?3:0;inspector.style.order=right==='right'?4:1;
  $('grip').classList.toggle('leftEdge',right==='right');
  if(save)try{classroomStore.setItem(layoutKey(),JSON.stringify(layoutState));classroomStore.setItem('vlsi.profile',profileId)}catch{}
  if(page==='sensitivity'||page==='optimization')if(profileId==='student')switchView('visual');
  draw();
}
function loadLayout(){
  monitorId=screenKey();layoutState=layoutDefaults();
  try{Object.assign(layoutState,JSON.parse(classroomStore.getItem(layoutKey())||'{}'))}catch{}
  applyLayout(false);
}
async function identifyDisplays(){
  if(!window.getScreenDetails)return;
  try{
    displays=await window.getScreenDetails();
    displays.addEventListener('currentscreenchange',loadLayout);
    loadLayout();
  }catch{displays=null}
}
function refreshSplit(){
  if(!docs.includes(splitDoc)||docs[active]===splitDoc)splitDoc=null;
  $('secondDoc').hidden=!splitDoc;
  if(!splitDoc)return;
  $('secondTitle').textContent=splitDoc.name;
  $('secondCode').textContent=splitDoc.source;
}
function updateChartWindow(){
  if(!chartWindow||chartWindow.closed)return;
  let w;
  try{w=chartWindow.document}catch{chartWindow=null;return}
  const dest=w.getElementById('copyChart');if(!dest)return;
  w.title='VLSI Studio · '+fileName;
  for(const id of ['stage','quantity']){
    const select=w.getElementById(id);
    select.replaceChildren(...[...$(id).options].map(o=>o.cloneNode(true)));
    select.value=$(id).value;
  }
  dest.replaceChildren();
  for(const child of [$('legend'),$('canvas')])dest.append(child.cloneNode(true));
  for(const el of dest.querySelectorAll('[data-k]'))el.onclick=()=>$('legend').querySelector('[data-k="'+el.dataset.k+'"]')?.click();
  w.getElementById('chartName').textContent=fileName;
}
function detachChart(){
  if(!chartWindow||chartWindow.closed)chartWindow=window.open('','_blank','popup,width=980,height=640');
  if(!chartWindow)return dialog(tr('layout'),tr('noWindow'));
  $('dialog').close();
  if($('graphs').hidden)switchView('profiles');
  const w=chartWindow.document;
  w.body.innerHTML='<style>body{margin:0;font:14px Segoe UI,Arial;color:#193457}header{padding:14px;display:flex;gap:14px;color:white;align-items:center;background:#0b1c38}select,button{font:inherit;padding:6px;border:1px solid #d8e2f2;background:white;border-radius:4px}#legend{display:flex;gap:6px;flex-wrap:wrap;margin:12px}button.off{opacity:.4}i{display:inline-block;border-top:3px solid;width:18px;margin-right:6px}svg{width:100%;height:calc(100vh - 140px)}td{padding:3px 10px}</style><header><strong id="chartName"></strong><select id="stage"></select><select id="quantity"></select></header><div id="copyChart"></div>';
  for(const id of ['stage','quantity'])w.getElementById(id).onchange=e=>{
    $(id).value=e.target.value;$(id).dispatchEvent(new Event('change'));
  };
  updateChartWindow();chartWindow.focus();
}
function showLayout(){
  const select=(id,key,options,value)=>'<label class="row">'+tr(key)+'<select id="'+id+'">'+options.map(([v,k])=>'<option value="'+v+'" '+(String(v)===String(value)?'selected':'')+'>'+esc(k)+'</option>').join('')+'</select></label>';
  const positions=[['left',tr('pinLeft')],['right',tr('pinRight')],['none',tr('offPanel')]];
  dialog(tr('layout'),select('workspace','workspace',[['student',tr('student')],['researcher',tr('researcher')]],profileId)+
    '<h3>'+tr('pin')+'</h3>'+select('pinTree','recipe',positions,layoutState.left)+select('pinInspector','props',positions,layoutState.right)+
    '<label class="row">'+tr('widthPanel')+'<input id="panelWidth" type="range" min="220" max="500" value="'+(layoutState.width||Math.max(268,$('properties').offsetWidth))+'"></label>'+
    '<div class="checks">'+checkBox('collapseTree',tr('iconsOnly'),layoutState.icons)+checkBox('projector',tr('projection'),layoutState.project)+'</div>'+
    select('sideBySide','split',[[-1,tr('offPanel')],...docs.flatMap((d,i)=>i===active?[]:[[i,d.name]])],docs.indexOf(splitDoc))+
    '<div class="actions">'+btn('chartPop','detach',true)+btn('defaultLayout','resetLayout')+'</div><p>'+tr('monitor')+' · '+esc(displays?.currentScreen?.label||screen.width+' × '+screen.height)+'</p>'+
    (!displays?'<p>'+tr('displayHint')+'</p>'+(window.getScreenDetails?btn('getScreens','monitorAccess'):''):''));
  $('workspace').onchange=e=>{profileId=e.target.value;loadLayout();applyLayout();showLayout()};
  for(const [id,k] of [['pinTree','left'],['pinInspector','right'],['collapseTree','icons'],['projector','project'],['panelWidth','width']]){
    $(id).oninput=e=>{layoutState[k]=e.target.type==='checkbox'?e.target.checked:id==='panelWidth'?+e.target.value:e.target.value;applyLayout()};
  }
  $('sideBySide').onchange=e=>{splitDoc=docs[+e.target.value];refreshSplit()};
  $('chartPop').onclick=detachChart;
  if($('getScreens'))$('getScreens').onclick=async()=>{await identifyDisplays();showLayout()};
  $('defaultLayout').onclick=()=>{
    layoutState=layoutDefaults();splitDoc=null;refreshSplit();applyLayout();chartWindow?.close();chartWindow=null;$('dialog').close();
  };
}
$('layout').onclick=showLayout;
$('swapDocs').onclick=()=>{const other=docs.indexOf(splitDoc);if(other<0)return;splitDoc=docs[active];activate(other)};
$('hideSecond').onclick=()=>{splitDoc=null;refreshSplit()};
$('grip').onpointerdown=e=>{
  const start=e.clientX,width=$('properties').offsetWidth;
  $('grip').setPointerCapture(e.pointerId);
  $('grip').onpointermove=m=>{layoutState.width=Math.max(220,Math.min(500,width+(layoutState.right==='right'?-1:1)*(m.clientX-start)));applyLayout()};
  $('grip').onlostpointercapture=()=>{$('grip').onpointermove=null};
};
function setupLayout(){
  profileId=classroomProfile?.role==='student'?'student':'researcher';
  try{
    const saved=classroomStore.getItem('vlsi.profile');
    if(saved==='student'||saved==='researcher')profileId=saved;
  }catch{}
  loadLayout();
  window.addEventListener('resize',()=>{if(screenKey()!==monitorId)loadLayout()});
  window.addEventListener('pagehide',()=>chartWindow?.close());
  if(window.getScreenDetails)navigator.permissions?.query({name:'window-management'}).then(p=>{if(p.state==='granted')identifyDisplays()}).catch(()=>{});
  new MutationObserver(updateChartWindow).observe($('graphs'),{childList:true,subtree:true});
}
