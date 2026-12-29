'use strict';
Object.assign(strings,{
 materials:'Материалы|Materials|材料',matKey:'Код|Code|代码',matFormula:'Формула|Formula|分子式',matPhase:'Фаза|Phase|物相',
 matStandard:'Вернуть образец|Reset template|重置模板',matAuthor:'Источник ρ₃₀₀|Source of ρ₃₀₀|ρ₃₀₀ 来源',matSlope:'Источник α|Source of α|α 来源',
 matRevision:'Ревизии проекта|Project revisions|项目修订版',matCommit:'Сохранить результат|Save result|保存结果',
 matRange:'Температура вне диапазона. Экстраполяция отключена.|Temperature out of range. Extrapolation disabled.|温度超出范围，不允许外推。',
 matInvalid:'Проверьте формулу, значения и источники. Один код задаёт одно вещество и фазу.|Check formula, values and sources. A code represents one substance and phase.|请检查化学式、数值和来源。代码唯一对应物质和相。',
 matHint:'Для новой карточки измените код. Введите формулу со скобками или без них, например Al2(SO4)3. Относительная неопределённость ρ задаётся в %. Пустое поле означает, что оценка отсутствует. Ревизии сохраняются в проекте .vlsi.|Change the code for a new card. Use formulas such as Al2(SO4)3. Relative uncertainty of ρ in %. Leave blank if unknown. Revisions are stored in .vlsi projects.|更改代码新建卡片。分子式例如 Al2(SO4)3。ρ 相对不确定度以百分比计，未知请留空。修订版保存在 .vlsi 项目中。',
 matUnknown:'Не указана|Unknown|未指定',matRestore:'Восстановить|Restore|恢复',matTemplate:'Образец|Template|模板',
 matExtras:'Модели и параметры|Models and parameters|模型与参数',matExamples:'Учебные параметры|Illustrative values|教学参数',
 matStack:'Перенести в стек|Apply to layer stack|应用到叠层',matUpdated:'Добавлена ревизия|Revision saved|已保存版本'
});
const atomicMass={H:1.008,Li:6.94,Be:9.0122,B:10.81,C:12.011,N:14.007,O:15.999,F:18.998,Na:22.990,Mg:24.305,Al:26.982,Si:28.085,P:30.974,S:32.06,Cl:35.45,Ca:40.078,K:39.098,Ti:47.867,Cr:51.996,Mn:54.938,Fe:55.845,Co:58.933,Ni:58.693,Cu:63.546,Zn:65.38,Ga:69.723,Ge:72.630,As:74.922,Se:78.971,Zr:91.224,Mo:95.95,Ag:107.87,Cd:112.41,In:114.82,Sn:118.71,Sb:121.76,Te:127.60,Hf:178.49,Ta:180.95,W:183.84,Pt:195.08,Au:196.97,Pb:207.2};
function formulaMass(formula){
  if(/[()\[\]·^]/.test(formula))return parseSpecies(formula).mass;
  let M=0,i=0;
  for(const m of formula.matchAll(/([A-Z][a-z]?)(\d+(?:\.\d+)?)?/g)){
    const n=Number(m[2]??1);
    if(m.index!==i||!Object.hasOwn(atomicMass,m[1])||!(n>0&&n<1e5))throw Error('matInvalid');
    M+=atomicMass[m[1]]*n;i+=m[0].length;
  }
  if(!M||i!==formula.length)throw Error('matInvalid');
  return M;
}
const matNSM='https://www.ioffe.ru/SVA/NSM/Semicond/';
const matTemplates=new Map(),matModels=new Map();
const matKeys=['code','formula','phase','rho','alpha','u','min','max','temp','author','slope'];
function materialTemplate(code,formula,phase,rho,alpha,source,thermal=source){
  matTemplates.set(code,{code,formula,phase,rho,alpha,u:null,min:300,max:300,temp:300,author:source,slope:thermal});
}
materialTemplate('Si.diamond','Si','diamond',2.329,2.6,matNSM+'Si/basic.html',matNSM+'SiGe/thermal.html');
function evaluateMaterial(data){
  const {code,phase,formula,rho,alpha,u,min,max,temp,author,slope}=data;
  if(![code,phase,formula,author,slope].every(v=>typeof v==='string'&&v.trim().length>0&&v.length<=240)||
    !/^[A-Za-z][A-Za-z0-9._-]{0,31}$/.test(code)||![rho,alpha,min,max,temp].every(Number.isFinite)||
    !(rho>0&&rho<=100&&min>0&&min<=300&&max>=300&&max<1e5&&Math.abs(alpha)<1e4)||
    !(u===null||Number.isFinite(u)&&u>=0&&u<=100))throw Error('matInvalid');
  if(temp<min||temp>max)throw Error('matRange');
  const scale=1+alpha*1e-6*(temp-300);
  if(scale<=0)throw Error('matInvalid');
  const computed=rho/scale**3;
  return {molar_g_mol:formulaMass(formula),density_g_cm3:computed,uncertainty_g_cm3:u===null?null:computed*u/100};
}
function validateCard(data,history=[],firstByCode=null){
  const card=Object.fromEntries(matKeys.map(k=>[k,data[k]]));
  const base=matTemplates.get(card.code)||(firstByCode?firstByCode.get(card.code):history.find(r=>r.code===card.code));
  if(base&&(card.formula!==base.formula||card.phase!==base.phase))throw Error('matInvalid');

  const model=matModels.get(card.code);
  if(model)card.params=model.read(data.params);
  const mix=model?.derive?.(card.params);
  if(mix)card.rho=mix.rho;
  if(model&&card.temp!==300&&card.code!=='Si.diamond')throw Error('matRange');
  card.result=evaluateMaterial(card);
  card.result.modelVersion=1;
  card.result.massSource='https://ciaaw.org/abridged-atomic-weights.htm';
  if(base)card.result.modifiedInputs=matKeys.filter(k=>k!=='temp'&&card[k]!==base[k]&&!(mix&&k==='rho'));
  if(mix)Object.assign(card.result,mix);
  if(model){
    card.result.model=model.calc(card.params,card);
  }
  return card;
}
function readMaterials(book){
  if(book==null)return;
  if(!Array.isArray(book)||book.length>200)throw Error('matInvalid');
  const validated=[],firstByCode=new Map();
  for(const data of book){
    const card=validateCard(data,validated,firstByCode);
    card.rev=validated.length+1;
    validated.push(card);
    if(!firstByCode.has(card.code))firstByCode.set(card.code,card);
  }
  return validated;
}
function matInput(id,label,value,type='number'){
  return '<label>'+esc(label)+'<input id="'+id+'" type="'+type+'" '+(type==='number'?'step="any"':'maxlength="240"')+' value="'+esc(value??'')+'"></label>';
}
function matField(name,label,value){return matInput('mat_'+name,label,value)}
const matNumber=k=>$('mat_'+k).valueAsNumber;
function matSelect(k,label,items){
  return '<label>'+esc(label)+'<select id="mat_'+k+'">'+items.map(([v,t])=>opt(v,t)).join('')+'</select></label>';
}
function matParams(obj,defaults,spec){
  const p={};
  for(const key of Object.keys(defaults)){
    const value=obj===undefined?defaults[key]:obj[key],range=spec[key];
    if(typeof defaults[key]==='number'?!(Number.isFinite(value)&&value>=range[0]&&value<=range[1]):!range.includes(value))throw Error('matInvalid');
    p[key]=value;
  }
  return p;
}
function openMaterials(){
  const doc=docs[active],history=doc.materials||[];
  const labels=[tr('matKey'),tr('matFormula'),tr('matPhase'),'ρ₃₀₀, g/cm³','α, 10⁻⁶ K⁻¹','u(ρ), %','T min, K','T max, K','T, K',tr('matAuthor'),tr('matSlope')];
  dialog(tr('materials'),'<div class="scienceLab" id="matPanel"><div class="measureTools"><label>'+tr('matTemplate')+'<select id="matList"><option disabled value="">—</option>'+[...matTemplates.keys()].map(v=>opt(v,v)).join('')+'</select></label><button id="sharedMaterialPassport">'+labText(materialPassportTitle)+'</button><button id="samplePassport">'+labText(specimenTitle)+'</button><button id="interfaceLab">'+tr('interfaceLab')+'</button><button id="matReset">'+tr('matStandard')+'</button><label>'+tr('matRevision')+'<select id="matHistory"></select></label><button id="matRestore">'+tr('matRestore')+'</button></div>'+
    '<small>'+tr('matHint')+'</small><div id="matForm"></div><div id="matPreview" aria-live="polite"></div><div id="matResult"></div><div class="measureTools"><button id="matCommit" class="primary">'+tr('matCommit')+'</button><button id="matJson">JSON ↓</button><span id="matStatus"></span></div></div>');
  let selected=null;
  function list(){
    $('matHistory').innerHTML=history.map(r=>opt(r.rev,'#'+r.rev+' · '+r.code+' · '+r.temp+' K')).reverse().join('');
    $('matRestore').disabled=!history.length;
  }
  function loadCard(r){
    selected=r.rev||null;
    $('matList').value=matTemplates.has(r.code)?r.code:'Si.diamond';
    const model=matModels.get(r.code);
    $('matForm').innerHTML='<div class="matFields">'+matKeys.map((k,i)=>matInput('mat_'+k,labels[i],r[k],i<3||i>=9?'text':'number')).join('')+'</div><div id="matParams" class="measureTools">'+(model?model.form(model.read(r.params)):'')+'</div>';
    $('mat_rho').readOnly=!!model?.derive;
    if(model)for(const [k,v] of Object.entries(model.read(r.params)))if($('mat_'+k))$('mat_'+k).value=v;
    update();
  }
  function currentCard(){
    const raw=Object.fromEntries(matKeys.map((k,i)=>[k,i<3||i>=9?$('mat_'+k).value.trim():k==='u'&&!$('mat_u').value?null:matNumber(k)]));
    const model=matModels.get(raw.code);
    if(model&&raw.code!==$('matList').value)throw Error('matInvalid');
    if(model)raw.params=Object.fromEntries(Object.entries(model.read()).map(([k,v])=>[k,typeof v==='number'?matNumber(k):$('mat_'+k).value]));
    return validateCard(raw,history);
  }
  function update(){
    $('matStatus').textContent='';$('matResult').replaceChildren();
    $('matCommit').disabled=$('matJson').disabled=true;
    try{
      const r=currentCard(),x=r.result;
      $('matPreview').textContent=(selected?'#'+selected+' · ':'')+'M = '+fmt(x.molar_g_mol,8)+' g/mol   ·   ρ('+r.temp+' K) = '+fmt(x.density_g_cm3,8)+' g/cm³   ·   u = '+(x.uncertainty_g_cm3==null?tr('matUnknown'):fmt(x.uncertainty_g_cm3,5)+' g/cm³');
      const model=matModels.get(r.code);
      $('mat_rho').readOnly=!!model?.derive;
      if(model?.derive)$('mat_rho').value=fmt(r.rho,9);
      if(model)model.show(r);
      $('matCommit').disabled=history.length>=200;$('matJson').disabled=!selected;
    }catch(e){$('matPreview').textContent=tr(e.message==='matRange'?'matRange':'matInvalid')}
  }
  $('sharedMaterialPassport').onclick=()=>labSheet(researchSheets.materialPassportLab);
  $('samplePassport').onclick=()=>labSheet(researchSheets.specimenLab);
  $('interfaceLab').onclick=openPairs;
  $('matReset').onclick=$('matList').onchange=()=>loadCard(matTemplates.get($('matList').value));
  $('matRestore').onclick=()=>loadCard(history[+$('matHistory').value-1]);
  $('matForm').oninput=()=>{selected=null;$('matParams').hidden=$('mat_code').value!==$('matList').value;update()};
  $('matCommit').onclick=()=>{
    const card=currentCard();
    selected=history.length+1;
    history.push({...card,rev:selected});doc.materials=history;
    changed=true;renderTabs();scheduleDraft();list();update();
    $('matStatus').textContent=tr('matUpdated')+' #'+selected;
  };
  $('matJson').onclick=()=>download('material-'+selected+'.json',JSON.stringify(history[selected-1],null,2),'application/json');
  list();loadCard(history.at(-1)||matTemplates.values().next().value);
}
$('materials').onclick=openMaterials;
