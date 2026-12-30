'use strict';
Object.assign(strings,{
  reached:'Достигнута заданная точность|Target accuracy reached|已达到目标精度',notReached:'Заданная точность не достигнута|Target accuracy not reached|未达到目标精度',stepIndex:'Итерация|Iteration|迭代',summary:'Сводка|Summary|汇总',
  model:'Модель|Model|模型',charts:'Профили|Profiles|分布',electro:'Электрофизика|Electrical|电学特性',SENSITIV:'Чувствительность|Sensitivity|灵敏度',OPTIMIZE:'Оптимизация|Optimization|优化',DOCUMENT:'Модели подвижности|Mobility models|迁移率模型',
  props:'Свойства этапа|Step properties|步骤属性',slice:'Сечение|Section|截面',ramp:'Термоцикл|Thermal cycle|热循环',filter:'Найти этап  /|Find step  /|查找步骤  /',undo:'Отменить|Undo|撤销',redo:'Повторить|Redo|重做',up:'Выше|Move up|上移',down:'Ниже|Move down|下移',copy:'Дублировать|Duplicate|复制',
  fit:'Подбор толщины оксида|Oxide thickness fit|氧化层厚度拟合',rho:'Удельное сопротивление|Resistivity|电阻率',sigma:'Проводимость|Conductivity|电导率',phi:'Потенциал|Potential|电势',muN:'Подвижность электронов|Electron mobility|电子迁移率',muP:'Подвижность дырок|Hole mobility|空穴迁移率',ni:'Эффективная nᵢ|Effective nᵢ|有效本征浓度',electrons:'Электроны|Electrons|电子',holes:'Дырки|Holes|空穴',charge:'Nᴀ − Nᴅ (акт.)|Active Nᴀ − Nᴅ|电活性 Nᴀ − Nᴅ',
  'N-MODEL':'Электроны|Electrons|电子','P-MODEL':'Дырки|Holes|空穴',NSS:'Заряд NSS, см⁻²|NSS charge, cm⁻²|界面电荷 NSS，cm⁻²',RESIST:'Сопротивление, Ом·см|Resistivity, Ω·cm|电阻率，Ω·cm',
  gate:'Пороговое напряжение|Threshold voltage|阈值电压',sheet:'Слоевое сопротивление|Sheet resistance|方块电阻',junction:'Глубина p–n перехода|Junction depth|结深',best:'Лучший результат|Best result|最佳结果',use:'Применить и пересчитать|Apply and run|应用并计算',baseline:'Исходное|Baseline|基准值',error:'Ошибка|Error|误差',
  VARIED:'Пометьте от 1 до 20 ненулевых параметров|Mark 1 to 20 nonzero parameters|标记 1 至 20 个非零参数',TARGET:'Проверьте цель оптимизации|Check optimization target|请检查优化目标',
  guideS:'Выберите параметры процесса. Каждый из них увеличивается на 5% по отдельности. Таблица показывает относительное изменение результата, делённое на 0,05. Нулевые исходные значения пропущены.|Select process parameters. Each is increased by 5% separately. The table gives the relative change in output divided by 0.05. Zero baselines are omitted.|请选择工艺参数。每个参数单独增加 5%。表中显示结果的相对变化除以 0.05，省略基准为零的项目。',
  guideO:'Выберите параметры и цель. Поиск изменяет отмеченные значения. В графике остаётся исходный расчёт до применения результата.|Select parameters and a target. The search varies the marked values. The chart keeps the original result until you apply the fit.|请选择参数和目标。搜索将调整所选参数。应用拟合结果前，图表保留初始计算结果。',
  target:'Цель|Target|目标',configure:'Настроить|Configure|设置',vary:'Варьировать|Vary|调整',schematic:'Схема · толщина слоёв условная|Schematic · layers not to scale|示意图 · 层厚不按比例',noHeat:'В процессе нет термообработки|No thermal steps|无热处理步骤',
  ACCUR:'Точность|Accuracy|精度',MXSTEP:'Максимум шагов|Step limit|最大步数',VTH:'Порог, В|Threshold, V|阈值，V',GATE:'Затвор|Gate|栅极',DO:'Выполнить|Run|执行',PROFILE:'Профиль|Profile|分布',refFit:'Профиль REFFIL|REFFIL profile|REFFIL 分布',report:'Печать отчёта|Print report|打印报告',params:'Параметры|Parameters|参数',end:'Итог|Result|结果'
});
const units={electrons:'cm⁻³',holes:'cm⁻³',ni:'cm⁻³',phi:'V',muN:'cm²/(V·s)',muP:'cm²/(V·s)',rho:'Ω·cm',sigma:'S/cm',charge:'cm⁻³'};
const modelNames=['','Caughey and Thomas','Baccarani and Ostoja','Wagner','Antoniadis et al.','Plunkett et al.','Galloni and Sardo','Masetti et al.'];
let page='visual',focused,edited=false,historyList=[],historySizes=[],pointer=0,thermalView=false;
function reduceEditorHistory(){
  const doc=docs[active];
  const result=compactRouteHistory(historyList,historySizes,pointer,doc.historyBudget??routeHistoryDefaultBudget);
  pointer=result.pointer;
  doc.historyFolded=(doc.historyFolded??0)+result.removed;
  doc.historyRedoDiscarded=(doc.historyRedoDiscarded??0)+result.removedRedo;
  const deltas=recording?.deltas;
  if(deltas){
    if(result.removed){deltas.splice(0,result.removed);delete deltas[0]}
    if(result.removedRedo)deltas.splice(historyList.length);
  }
  $('undo').disabled=!pointer;$('redo').disabled=pointer===historyList.length-1;
}
function remember(){
  const value=$('editor').value;
  if(historyList[pointer]!==value){
    editorRevision();
    recordEdit(historyList[pointer]||"",value);
    historyList.splice(pointer+1);historyList.push(value);
    historySizes.splice(pointer+1);historySizes.push(routeHistoryBytes(value));
    pointer=historyList.length-1;reduceEditorHistory();
  }
  if(recording)delete recording.delta;
  $('undo').disabled=!pointer;$('redo').disabled=pointer===historyList.length-1;
}
function restore(dir){
  if(historyList[pointer+dir]===undefined)return;
  editorRestore(dir);
  $('editor').value=historyList[pointer+=dir];mark();flow()
}
$('undo').onclick=()=>restore(-1);$('redo').onclick=()=>restore(1);
$('inspector').oninput=()=>{edited=true;changed=true;scheduleDraft();$('apply').classList.add('primary')};
function filterTree(){
  const str=$('filter').value.toLowerCase();
  for(const b of $('flow').children)b.hidden=!(b.title+' '+b.textContent).toLowerCase().includes(str);
}
$('filter').oninput=filterTree;
document.addEventListener('keydown',e=>{
  if(e.key==='/'&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)&&!$('dialog').open){e.preventDefault();$('filter').focus()}
});
for(const [name,d] of [['up',-1],['down',1],['copy',0]])$(name).onclick=()=>{
  const rows=blocks(),idx=rows.findIndex(b=>b.line===focused),b=rows[idx],other=rows[idx+d];
  if(!b||!other)return;
  if(!d)return replace({line:b.end+1,end:b.end},[b.raw]);
  const [before,after]=d===1?[b,other]:[other,b];
  const middle=$('editor').value.split('\n').slice(before.end+1,after.line);
  replace({line:before.line,end:after.end},[after.raw,...middle,before.raw]);
  edit(blocks()[idx+d]);
};
function switchView(id){
  if(edited)$('apply')?.click();
  page=id;visual=id!=='code';
  for(const el of document.querySelectorAll('nav button'))el.classList.toggle('on',el.id===id);
  $('editor').hidden=visual;
  $('scene').hidden=id!=='visual';
  $('dashboard').hidden=!['sensitivity','optimization','electro'].includes(id);
  $('graphs').hidden=!['visual','profiles','electro'].includes(id);
  $('dashboard').classList.toggle('compact',id==='electro');
  if(id==='electro'&&!($('quantity').value in units))$('quantity').value='electrons';
  if(id==='visual'&&$('quantity').value in units){$('quantity').value='total';log=true}
  hidden.clear();draw();
  if(!visual)$('editor').focus();syncCode();
}
for(const el of document.querySelectorAll('nav button'))el.onclick=()=>switchView(el.id);
$('slice').onclick=()=>{thermalView=false;scene(current)};
$('ramp').onclick=()=>{thermalView=true;scene(current)};
function scene(r){
  $('slice').classList.toggle('active',!thermalView);$('ramp').classList.toggle('active',thermalView);
  $('sceneTitle').textContent=r?labels[r.i]:'';
  $('evolve').disabled=!r||!result?.frames?.length;
  $('layerLab').disabled=!r;
  const target=$('wafer');
  if(!r){target.textContent=tr(worker?'wait':'missing');return}
  const svg=body=>'<svg viewBox="0 0 720 250" width="100%" height="100%" fill="#c8e6fa" font-size="14">'+body+'</svg>';
  if(thermalView){
    let t=0,max=1,segments=[];
    let start;
    for(const f of result.frames.slice(0,r.frameCount)){
      if(f.experiment!==r.experiment)continue;
      if(f.kind==='start')start=f;
      if(f.kind==='end'&&start){
        segments.push([start.time,start.temperature,f.time,f.temperature]);
        max=Math.max(max,start.temperature,f.temperature);t=f.time;start=null;
      }
    }
    if(!t){target.textContent=tr('noHeat');return}
    const X=x=>65+620*x/t,Y=y=>210-175*y/max;
    target.innerHTML=svg(Array.from({length:5},(_,i)=>'<path stroke="#35506c" d="M65 '+Y(max*i/4)+'H685"/><text x="55" y="'+(Y(max*i/4)+5)+'" text-anchor="end">'+fmt(max*i/4,4)+'</text><text x="'+X(t*i/4)+'" y="231" text-anchor="middle">'+fmt(t*i/4,4)+'</text>').join('')+
      segments.map(([x,a,y,b])=>'<path d="M'+X(x)+' '+Y(a)+'L'+X(y)+' '+Y(b)+'" stroke="#35e3de" stroke-width="3"/><circle cx="'+X(x)+'" cy="'+Y(a)+'" r="3"/>').join('')+'<text x="24" y="18">°C</text><text x="380" y="247">'+tr('min')+'</text>');
    return;
  }
  const net=r.x.slice(r.no).map((_,i)=>r.curves.reduce((v,c)=>v+c.y[r.no+i]*c.sign,0));
  const peak=Math.max(1,...net.map(Math.abs));
  const stops=net.map((v,i)=>{
    const k=Math.max(0,1+Math.log10(Math.max(1,Math.abs(v))/peak)/r.decades);
    return '<stop offset="'+i/(net.length-1)+'" stop-color="hsl('+(v>0?265:191)+' '+(32+54*k)+'% '+(29+33*k)+'%)"/>';
  }).join('');
  const label=(x,y,text)=>'<text x="'+x+'" y="'+y+'">'+esc(text)+'</text>';
  target.innerHTML=svg('<defs><linearGradient id="depth" x2="0" y2="1">'+stops+'</linearGradient><linearGradient id="glass"><stop stop-color="#348394"/><stop offset=".55" stop-color="#82d5d5"/><stop offset="1" stop-color="#4f9eac"/></linearGradient><pattern id="mesh" width="38" height="15" patternUnits="userSpaceOnUse" patternTransform="skewX(-58)"><path d="M0 15V0H38" stroke="#e5ffff" stroke-opacity=".36" fill="none"/></pattern></defs>'+
    '<g stroke="#91cdec" stroke-linejoin="round"><path d="M104 98H444V202H104Z" fill="url(#depth)"/><path d="M444 98L550 38V142L444 202Z" fill="#254769"/><path d="M104 98V80H444L550 20V38L444 98Z" fill="#368d9f"/><path id="surface" d="M104 80L210 20H550L444 80Z" fill="url(#glass)"/><path d="M104 80L210 20H550L444 80Z" fill="url(#mesh)"/><path d="M444 80V98M91 80H80V202H91M80 98H91M322 91H468L546 55H576M322 153H474L538 117H576" fill="none"/></g>'+
    '<g fill="#d0ffff"><circle cx="322" cy="91" r="3"/><circle cx="322" cy="153" r="3"/></g>'+
    label(585,52,'SiO₂')+label(585,72,fmt(r.ox*1000,4)+' '+tr('nm'))+label(585,116,'Si · '+r.curves.map(c=>c.symbol).join(', '))+label(585,136,fmt(r.x.at(-1)-r.ox,4)+' '+tr('um'))+
    label(44,86,'0')+label(13,206,fmt(r.x.at(-1),3))+label(104,232,tr('schematic'))+
    '<rect x="485" y="221" width="13" height="12" rx="2" fill="#23cce6"/>'+label(504,232,'Nᴅ > Nᴀ')+'<rect x="585" y="221" width="13" height="12" rx="2" fill="#a982ef"/>'+label(604,232,'Nᴀ > Nᴅ'));
}
function electricalInfo(r,full){
  const e=r?.electric;
  if(!e)return '<p>'+tr('noActive')+'</p>';
  const values=(xs,unit)=>xs.map(x=>x===null?'—':fmt(x,5)+' '+unit).join(' · ')||'—';
  const row=(key,x)=>'<div class="datum"><span>'+tr(key)+'</span><b>'+x+'</b></div>';
  return (e.flags?'<p>'+tr('MODEL')+'</p>':'')+row('sheet',values(e.sheet,'Ω/□'))+row('junction',values(e.junctions,tr('um')))+
    (full?row('gate',['Al','n⁺ poly','p⁺ poly'].map((k,i)=>k+' '+values([e.vth[i]],'V')).join('  /  '))+row('DOCUMENT',e.models.map((id,j)=>(j?'p · ':'n · ')+modelNames[id]).join('  /  '))+row('NSS',exp(e.nss)):'');
}
function convergence(s){
  const errors=s.history.map(row=>row.error),hi=Math.max(1e-12,...errors.filter(x=>x<1e15));
  const X=j=>84+550*j/Math.max(1,errors.length-1),Y=v=>122-95*Math.min(1,v/hi);
  let best=Infinity;
  const trace=errors.map((v,j)=>{
    best=Math.min(best,v);
    return X(j)+','+Y(best);
  }).join(' ');
  return '<div class="trace"><svg viewBox="0 0 660 158" aria-label="'+tr('error')+'"><path d="M84 27H634M84 75H634M84 122H634" stroke="#dfe7f4"/>'+
    '<text x="75" y="31" text-anchor="end">'+fmt(hi,4)+'</text><text x="75" y="126" text-anchor="end">0</text>'+
    '<text x="84" y="15">'+tr('error')+'</text><text x="84" y="142">0</text><text x="635" y="142" text-anchor="end">'+(errors.length-1)+'</text><text x="359" y="148" text-anchor="middle">'+tr('stepIndex')+'</text>'+
    '<polyline points="'+trace+'" stroke="#008780" fill="none" stroke-width="2.5"/>'+
    errors.map((v,j)=>'<circle cx="'+X(j)+'" cy="'+Y(v)+'" r="3" fill="'+(v===s.best.error?'#008780':'#3272dd')+'"><title>'+j+' · '+fmt(v,6)+'</title></circle>').join('')+'</svg></div>'+
    '<p class="outcome">'+tr(s.best.error<=s.accuracy?'reached':'notReached')+' · '+tr('ACCUR')+' '+fmt(s.accuracy,5)+'</p>';
}
function studioDraw(){
  $('undo').disabled=!pointer;$('redo').disabled=pointer>=historyList.length-1;
  if(page==='visual')scene(current);
  $('summary').innerHTML=current?'<h3>'+tr('electro')+' · '+esc(labels[current.i])+'</h3>'+electricalInfo(current,false):'';
  const panel=$('dashboard');
  if(panel.hidden)return;
  if(page==='electro'){
    panel.innerHTML='<div class="head"><h2>'+tr('electro')+' · '+esc(current?labels[current.i]:'')+'</h2><button id="umodView">'+tr('umodView')+'</button><button id="models">'+tr('DOCUMENT')+'</button></div>'+(current?electricalInfo(current,true):tr('missing'));
    $('umodView').onclick=showMobility;
    $('models').onclick=()=>{
      const b=blocks().find(b=>b.cmd==='DOCUMENT');
      if(b)edit(b);else replace({line:0,end:-1},[recipe('DOCUMENT')]);
    };
    return;
  }
  const sens=page==='sensitivity',cmd=sens?'SENSITIV':'OPTIMIZE';
  const studies=result?.studies.filter(v=>v.cmd===cmd)||[];
  const header='<div class="head"><h2>'+tr(cmd)+'</h2><button id="configure">'+icon('PARAMS')+tr('configure')+'</button></div><p>'+tr(sens?'guideS':'guideO')+'</p>';
  panel.innerHTML=header+studies.map((s,k)=>{
    const th=s.params.map(v=>'<th>'+esc(v.key)+' · '+v.line+'</th>').join('');
    const cells=xs=>xs.map(v=>'<td>'+fmt(v,6)+'</td>').join('');
    const body=sens?s.metrics.map(m=>'<tr><td>'+m.name+'</td><td>'+fmt(m.value,6)+'</td>'+m.coeff.map(x=>'<td style="background:rgba('+(x<0?'255,140,50,':'13,179,164,')+Math.min(.46,.45*Math.abs(x))+')">'+fmt(x,5)+'</td>').join('')+'</tr>').join(''):
      s.history.map((m,i)=>'<tr '+(m.error===s.best.error?'class="best"':'')+'><td>'+i+'</td><td>'+fmt(m.error,6)+'</td>'+cells(m.x)+'</tr>').join('');
    return '<h3>'+tr('line')+' '+s.line+'</h3>'+(sens?'':convergence(s)+'<p><b>'+tr('best')+' · '+fmt(s.best.error,6)+'</b> &nbsp; '+s.params.map((v,i)=>esc(v.key)+' = '+fmt(s.best.x[i],6)+' '+esc(v.unit)).join(', ')+'</p><button class="primary" data-best="'+k+'">'+tr('use')+'</button>'+branchControls(s,k))+
      '<div class="gridScroll"><table><thead><tr><th>#</th><th>'+tr(sens?'baseline':'error')+'</th>'+th+'</tr></thead><tbody>'+body+'</tbody></table></div>';
  }).join('')+(studies.length?'':'<button id="startStudy" class="primary">'+tr('params')+'</button>');
  if(!sens)bindBranches(panel,studies);
  panel.querySelectorAll('[data-best]').forEach(el=>el.onclick=()=>{
    $('editor').value=studies[+el.dataset.best].source;mark();switchView('visual');run();
  });
  $('configure').onclick=()=>configure(sens);
  if($('startStudy'))$('startStudy').onclick=$('configure').onclick;
}
function configure(sens){
  const list=blocks(),cmd=sens?'SENSITIV':'OPTIMIZE',old=list.find(b=>b.cmd===cmd);
  const end=list.find(b=>b.cmd==='END')?.line??$('editor').value.split('\n').length;
  const choices=[];
  for(const b of list)if(b.line<(old?.line??end)&&!['TITLE','COMMENT','OPTIMIZE','SENSITIV','PARAMS','PRINT','PLOT'].includes(b.cmd)){
    for(const [k,x] of Object.entries(b.p))if(parseFloat(x)&&!['ORNT','NOELEM'].includes(k))choices.push({b,k,x});
  }
  dialog(tr(cmd),'<p>'+tr('vary')+' · [S]</p>'+choices.map(({b,k,x},i)=>'<label class="pick"><input type="checkbox" id="vary'+i+'" '+(/\[S\]/i.test(x)?'checked':'')+'>'+esc((b.line+1)+' · '+tr(b.cmd)+' / '+k+' = '+x)+'</label>').join('')+
    (sens?'':'<p>'+tr('target')+'</p><select id="goal">'+opt('OXTHI',tr('oxide')+', '+tr('um'))+['Al','N-Poly','P-Poly'].map(k=>opt(k,k+' · Vth, V')).join('')+opt('PROFILE',tr('refFit'))+'</select> <input type="number" id="goalVal" step="any" value="0.08"><p>'+tr('ACCUR')+' <input type="number" id="tol" value="0.01" min="0" step="any"></p><p>'+tr('MXSTEP')+' <input type="number" id="limit" min="1" max="500" value="40"></p>')+
    '<p id="validation"></p><button class="primary" id="goStudy">'+tr('run')+'</button>');
  if(!sens){
    $('goal').onchange=()=>{$('goalVal').hidden=$('goal').value==='PROFILE'};
    if(old){
      $('goal').value=old.p.VTH?(old.p.GATE||'Al'):old.p.PROFILE?'PROFILE':'OXTHI';
      $('goalVal').value=parseFloat(old.p.VTH||old.p.OXTHI||'.08');
      $('tol').value=old.p.ACCUR||'.01';$('limit').value=old.p.MXSTEP||40;$('goal').onchange();
    }
  }
  $('goStudy').onclick=()=>{
    const count=choices.filter((_,i)=>$('vary'+i).checked).length;
    if(!count||count>20){$('validation').textContent=tr('VARIED');return}
    let rows=$('editor').value.split('\n');
    for(const b of new Set(choices.map(v=>v.b))){
      const text=b.raw.replace(/("[^"]*")|([\w/-]+)(\s*=\s*)([^\s"]+)/g,(all,q,k,sep,x)=>{
        const i=choices.findIndex(v=>v.b===b&&v.k===k?.toUpperCase());
        return i<0?all:k+sep+x.replace(/\[S\]$/i,'')+($('vary'+i).checked?'[S]':'');
      });
      rows.splice(b.line,b.end-b.line+1,...text.split('\n'));
    }
    const goal=sens?'':$('goal').value;
    const args=sens?'DO=TRUE':(goal==='PROFILE'?'PROFILE=TRUE':goal==='OXTHI'?'OXTHI='+$('goalVal').value+'um':'GATE='+goal+' VTH='+$('goalVal').value+'V')+' ACCUR='+$('tol').value+' MXSTEP='+$('limit').value;
    rows.splice(old?.line??end,old?old.end-old.line+1:0,cmd+' '+args);
    $('dialog').close();$('editor').value=rows.join('\n');mark();run();
  };
}
function extraExports(actions,stem){
  if(result.plots.some(r=>r.electric&&!(r.electric.flags&2)&&r.x.length>r.no)){
    actions.push(['CSV · '+tr('electro'),()=>download(stem+'-electrical.csv',profileCSV(result.plots,true),'text/csv')]);
  }
  const summary=['stage,line,oxide_um,sheet_ohm_sq,junction_um,Vth_Al_V,Vth_npoly_V,Vth_ppoly_V,NSS_cm-2,N_model,P_model,flags'];
  result.plots.forEach((r,j)=>{
    const e=r.electric;
    if(e)summary.push([j+1,r.line,r.ox,e.sheet.join(' '),e.junctions.join(' '),...e.vth,e.nss,...e.models.map(id=>modelNames[id]),e.flags].join(','));
  });
  if(summary.length>1)actions.push(['CSV · '+tr('summary'),()=>download(stem+'-summary.csv',summary.join('\r\n'),'text/csv')]);
  for(const s of result.studies){
    const rows=s.metrics?s.metrics.map(m=>[m.name,m.value,...m.coeff]):s.history.map((m,i)=>[i,m.error,...m.x]);
    rows.unshift(['metric',s.metrics?'value':'error',...s.params.map(v=>v.key+'_'+v.line)]);
    actions.push(['CSV · '+tr(s.cmd)+' · '+s.line,()=>download(stem+'-'+s.cmd+s.line+'.csv',rows.map(r=>r.join(',')).join('\r\n'),'text/csv')]);
  }
  for(const [label,ext,mode,power] of [
    [tr('formats').split(';')[5],'sta','internal status file'],
    ['Philips','dev','Philips device interface'],
    ['COMPOSITE 1.6','cmp','COMPOSITE & COMPOWER format'],
    ['COMPOWER 1.4','cpw','COMPOSITE & COMPOWER format',true]
  ])actions.push([label+' · .'+ext,()=>run({index:current.i,name:stem+'-'+(current.i+1)+'.'+ext,mode:'save: '+mode.toLowerCase(),power})]);
  actions.push([tr('report'),()=>setTimeout(printSetup,0)]);
}

