'use strict';
Object.assign(strings,{
 physics:'Физические параметры|Physical parameters|物理参数',geometry:'Размеры|Geometry|几何尺寸',conditions:'Режим процесса|Process settings|工艺设置',
 composition:'Состав|Composition|组分',outputFields:'Данные и вывод|Data and output|数据和输出',assigned:'Задано|Explicit|显式',inherited:'Унаследовано|Inherited|继承',defaults:'По умолчанию|Default|默认',
 restoreOne:'Вернуть значение|Revert value|还原数值',bulk:'Изменить в нескольких шагах|Edit across steps|批量修改',previewChange:'Сравнить до и после|Compare before and after|比较更改前后',oldPlot:'До|Before|更改前',newPlot:'После|After|更改后',
 dosePreview:'Полная концентрация, лог. шкала|Total concentration, log scale|总浓度，对数刻度',noPreview:'Для сравнения нужен рассчитанный профиль|A profile is required to compare|需要已计算的分布',applyBatch:'Применить к выбранным|Apply to selected|应用到选中项',fieldUnit:'Единица|Unit|单位',fieldValue:'Значение|Value|值',
});
const symbolsICE={TEMP:'T',TIME:'t',TRTE:'dT/dt',NI:'nᵢ',PRES:'p',ELEM:'X',DOSE:'Φ',ENERGY:'E',CONC:'C',OXTHI:'dₒₓ',SIDIS:'Δx',WAFTHI:'dₛᵢ',DXSI:'Δxₛᵢ',XMAX:'xₘₐₓ',GROWTHR:'v',RESIST:'ρ',NSS:'Nₛₛ',ORNT:'(hkl)',DOTPRES:'pₓ'};
const unitScale={nm:.001,um:1,eV:.001,keV:1,s:1/60,min:1,h:60,'°C':1,oC:1};
const canonicalUnit=x=>({μm:'um',µm:'um',C:'oC'}[x]||x);
function fieldGroup(k){
  if(/^(DXSI|XMAX|WAFTHI|OXTHI|SIDIS|XLEN|YLEN|W-LEFT|W-RIGHT)$/.test(k))return 'geometry';
  if(/^(ELEM|NOELEM|CONC|DOSE|ENERGY|HICONC|MFCONC|RESIST|DOTPRES)/.test(k))return 'composition';
  if(/^(MODE|TEMP|TIME|TRTE|PRES|ORNT|HCL|GROWTHR)$/.test(k))return 'conditions';
  if(/^(FILE|PLOTFIL|REFFIL|TEXT|PAPER|SCREEN|COMMAND|RESULTS)/.test(k))return 'outputFields';
  return 'physics';
}
function decimal(v){return v.replace(/^([+-]?\d*),(\d+)/,'$1.$2')}
function splitValue(v){return decimal(v).match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eEdD][+-]?\d+)?)([^\[]*?)(\[S\])?$/i)}
function normalizeValue(cmd,key,value){
  const kind=fieldSpec(cmd)[key];
  return kind&&kind!=='*'&&splitValue(value)?decimal(value):value;
}
function autoFields(b){
  const values=[];
  const defaults={SUBSTR:{ORNT:100,WAFTHI:'525um'},OXIDIZE:{TRTE:'0oC/min',NI:'FNI(T)',PRES:'1bar'},EPITAXY:{TRTE:'0oC/min',NI:'FNI(T)',DOTPRES:'1e-10bar'},PARAMS:{NDEC:4,NUCUR:8,XLEN:'14cm',YLEN:'16cm'},DOCUMENT:{'N-MODEL':'Masetti et al.','P-MODEL':'Masetti et al.'}};
  const inherited={};
  if(['DOCUMENT','PARAMS'].includes(b.cmd)){
    for(const item of blocks().filter(r=>r.line<b.line&&r.cmd===b.cmd)){
      if(/^true$/i.test(item.p.CLEAR||item.p.RESET))for(const k in inherited)delete inherited[k];
      for(const [key,v] of Object.entries(item.p))if(!['CLEAR','RESET','COMMAND','RESULTS','PRO-PAR'].includes(key))inherited[key]=v;
    }
    if(/^true$/i.test(b.p.CLEAR||b.p.RESET))for(const k in inherited)delete inherited[k];
  }
  for(const [k,v] of Object.entries({...defaults[b.cmd],...inherited})){
    if(k in b.p||k==='PRES'&&(!b.p.MODE||/^inert/i.test(b.p.MODE)))continue;
    values.push('<div><b>'+esc(k)+'</b> · '+esc(v)+'<small> '+tr(k in inherited?'inherited':'defaults')+'</small></div>');
  }
  if(b.cmd==='DEPOSIT'||b.cmd==='OXIDIZE'){
    const count=Object.keys(b.p).filter(k=>/^ELEM[1-6]$/.test(k)).length;
    if(!b.p.NOELEM)values.push('<div>NOELEM = Σ ELEMⱼ = '+count+' · '+tr('defaults')+'</div>');
  }
  if(b.cmd==='IMPLANT'&&b.p.ENERGY)values.push('<div>Rₚ, σ, γ₁, γ₂ = IMPPAR(X, E) · '+tr('defaults')+'</div>');
  return values.length?'<div class="defaults">'+values.join('')+'</div>':'';
}
function formValues(b,keys){
  return Object.fromEntries(keys.map((k,j)=>[k,normalizeValue(b.cmd,k,$('field'+j).value)]));
}
function disabledFields(cmd,p){
  const exclude=new Set();
  if(cmd==='OXIDIZE'){
    if(!p.MODE||/^inert|^high temperature/i.test(p.MODE)){exclude.add('PRES');exclude.add('OXTHI')}
    if(!/^dry/i.test(p.MODE))exclude.add('HCL');
    if(p.OXTHI&&!exclude.has('OXTHI'))exclude.add('TIME');
  }
  if(cmd==='DATA'){
    if(!/composite/i.test(p.MODE))for(const k of ['COMPOWER','NV1','DRV1','YMAX','NL1','DRL1','NV2','NL2','YPOS','IGNVRSN','NOOXDOT'])exclude.add(k);
    if(/^load:/i.test(p.MODE))for(const k of ['NV1','DRV1','YMAX','NL1','DRL1','NV2','NL2'])exclude.add(k);
    else for(const k of ['YPOS','IGNVRSN','NOOXDOT'])exclude.add(k);
  }
  return exclude;
}
function formText(b,keys){
  const values=formValues(b,keys);
  let text=updateFields(b.raw,values);
  if(values.MODE!==b.p.MODE){
    const excluded=disabledFields(b.cmd,values);
    for(const f of iceFields(text).reverse())if(excluded.has(f.key))text=text.slice(0,f.index)+text.slice(f.end);
  }
  return text;
}
let previewWorker=null;
function stopMini(){previewWorker?.terminate();previewWorker=null}
function previewEdit(b){
  stopMini();
  const box=$('miniResult'),code=sourceLines().slice(0,b.line).join('\n')+'\n',snapshot=inspectorText();
  const url=URL.createObjectURL(new Blob([$('worker').textContent],{type:'text/javascript'}));
  previewWorker=new Worker(url);URL.revokeObjectURL(url);
  const samples=[];
  box.textContent=tr('wait');
  const send=text=>previewWorker.postMessage([code+text,files,null]);
  previewWorker.onmessage=({data})=>{
    if(data.cmd)return;
    if(!data.result){box.textContent=tr('noPreview')+' · '+(data.error||'');stopMini();return}
    samples.push(data.result.plots.at(-1));
    if(samples.length===1){send(snapshot);return}
    stopMini();
    const maxX=Math.max(...samples.map(r=>r.x.at(-1)));
    const top=Math.max(...samples.flatMap(r=>r.curves.map(c=>Math.log10(Math.max(1,...c.y)))));
    const colors=['#8191a7','#007d7c'];
    const lines=samples.map((r,j)=>r.curves.map(c=>'<polyline stroke="'+colors[j]+'" fill="none" stroke-width="1.8" stroke-dasharray="'+(j?'':'4 2')+'" points="'+r.x.map((x,i)=>(4+222*x/maxX)+','+(8+75*Math.min(1,(top-Math.log10(Math.max(1,c.y[i])))/8))).join(' ')+'"/>').join('')).join('');
    box.innerHTML='<small>'+tr('dosePreview')+'</small><svg viewBox="0 0 230 90">'+lines+'</svg>'+samples.map((r,i)=>'<div style="color:'+colors[i]+'">'+tr(i?'newPlot':'oldPlot')+' · SiO₂ '+fmt(r.ox*1000,5)+' '+tr('nm')+' · '+r.x.length+' '+tr('nodes')+'</div>').join('');
  };
  previewWorker.onerror=()=>{box.textContent=tr('noPreview');stopMini()};
  send(b.raw);
}
function bulkFields(b,keys){
  const values=formValues(b,keys),list=blocks();
  dialog(tr('bulk'),'<select id="batchKey">'+keys.map(k=>opt(k,k)).join('')+'</select><input id="batchValue" aria-label="'+tr('fieldValue')+'"><div id="batchList"></div>'+btn('batchApply','applyBatch',true));
  $('batchKey').onchange=()=>{
    const k=$('batchKey').value;$('batchValue').value=values[k];
    $('batchList').innerHTML=list.map((r,i)=>r.p[k]!==undefined&&fieldSpec(r.cmd)[k]===fieldSpec(b.cmd)[k]?checkBox('row'+i,(i+1)+' · '+r.cmd+' · '+r.p[k],r.cmd===b.cmd):'').join('');
  };
  $('batchKey').onchange();
  $('batchApply').onclick=()=>{
    const k=$('batchKey').value,lines=sourceLines(),v=normalizeValue(b.cmd,k,$('batchValue').value);
    for(let i=list.length-1;i>=0;i--){
      const r=list[i],local=r.line===b.line;
      if(!local&&!$('row'+i)?.checked)continue;
      const raw=local?formText(b,keys):r.raw;
      lines.splice(r.line,r.end-r.line+1,$('row'+i)?.checked?updateFields(raw,{[k]:v}):raw);
    }
    rewriteLines(lines,b.line);
  };
}
function decorateFields(b,keys){
  const parent=$('inspector'),actions=parent.querySelector('.actions'),groups=new Map(),spec=fieldSpec(b.cmd);
  for(const [j,k] of keys.entries()){
    const el=$('field'+j),row=el.closest('.row'),kind=spec[k],group=fieldGroup(k);
    if(!groups.has(group)){
      const host=document.createElement('div');host.innerHTML='<div class="fieldTitle">'+tr(group)+' · '+tr('assigned')+'</div>';
      actions.before(host);groups.set(group,host);
    }
    groups.get(group).append(row);
    row.querySelector('span').textContent=tr(k)+(symbolsICE[k]?' · '+symbolsICE[k]:'');
    const controls=document.createElement('div');controls.className='fieldControls';row.append(controls);controls.append(el);
    const choices=unitChoices[kind];
    if(choices&&splitValue(el.value)){
      const selector=document.createElement('select');
      selector.id='unit'+j;selector.ariaLabel=tr('fieldUnit')+' '+k;
      selector.innerHTML=choices.map(u=>opt(u,u)).join('');controls.append(selector);
      const sync=()=>{selector.value=canonicalUnit(splitValue(el.value)?.[2]||kind)};
      let anchor=el.value,converting=false;
      el.addEventListener('input',()=>{if(!converting)anchor=el.value;sync()});sync();
      selector.onchange=()=>{
        const m=splitValue(anchor);if(!m)return sync();
        const current=canonicalUnit(m[2]||kind),unit=selector.value;
        if(!choices.includes(current))return sync();
        const val=Number(m[1].replace(/[dD]/,'e'))*(unitScale[current]||1)/(unitScale[unit]||1);
        if(!Number.isFinite(val)||(!val&&Number(m[1].replace(/[dD]/,'e'))))return sync();
        converting=true;
        el.value=current===unit?anchor:fmt(val,16)+unit+(m[3]||'');
        el.dispatchEvent(new Event('input',{bubbles:true}));
        converting=false;navLog('UNIT_CHANGE');
      };
    }
    row.querySelector('span').insertAdjacentHTML('beforeend','<button type="button" class="termHelp" title="'+tr('help')+'">?</button>');
    row.querySelector('.termHelp').onclick=e=>{e.preventDefault();termDialog(b.cmd,k)};
    const reset=document.createElement('button');reset.type='button';reset.innerHTML=icon('undo');reset.id='resetField'+j;reset.title=reset.ariaLabel=tr('restoreOne');
    reset.onclick=e=>{e.preventDefault();if(choices)navLog('UNIT_RESET');el.value=b.p[k];el.dispatchEvent(new Event('input',{bubbles:true}))};controls.append(reset);
  }
  const update=()=>{
    const hidden=disabledFields(b.cmd,formValues(b,keys));
    keys.forEach((k,j)=>$('field'+j).closest('.row').hidden=hidden.has(k));
    stopMini();$('miniResult').textContent='';
  };
  actions.insertAdjacentHTML('beforebegin',autoFields(b));
  actions.insertAdjacentHTML('afterend','<div id="batchControls">'+btn('bulkFields','bulk')+btn('mini','previewChange')+'</div><div id="miniResult"></div>');
  $('bulkFields').onclick=()=>bulkFields(b,keys);
  $('mini').onclick=()=>previewEdit(b);
  parent.onchange=update;update();
}
