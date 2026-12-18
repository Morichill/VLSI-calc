'use strict';
Object.assign(strings,{
 interfaceLab:'Пары фаз|Phase pairs|相对',pairSwap:'Поменять стороны|Reverse order|交换两侧',
 pairHint:'Пара A → B. K = Cᵦ/Cₐ, ΔV = Vᵦ − Vₐ. При развороте меняются местами скорости и углы сторон. Qf — заряд в единицах q на см². Для спектра укажите один узел E,Dit в строке, E от общей точки отсчёта. Пустые поля означают отсутствие данных.|Order A → B. K = Cᵦ/Cₐ, ΔV = Vᵦ − Vₐ. Reversing swaps surface velocities and angles. Qf is in elementary charges/cm². Enter one E,Dit pair per line using a common energy reference. Blank means unknown.|顺序 A → B。K = Cᵦ/Cₐ，ΔV = Vᵦ − Vₐ。反向时交换速度和接触角。Qf 为每平方厘米元电荷数。谱按每行 E,Dit 输入，能量采用共同参考点。空白表示未知。',
 unknownPair:'Нет данных|Missing data|缺失数据',pairInput:'Стороны должны различаться. Проверьте диапазоны и возрастающий порядок E.|Select distinct phases. Check ranges and increasing E.|两相应不同，请检查范围与 E 的递增顺序。',
 pairSaved:'Сохранено в маршруте|Saved to route|已存入流程',pairNote:'Условия и источник|Conditions and source|条件与来源'
});
const pairFields={gamma:['γ, J/m²',0,1e5],R:['Rₜ, m²·K/W',0,1e10],K:['K',1e-20,1e20],
 vA:['Sₐ, cm/s',0,1e12],vB:['Sᵦ, cm/s',0,1e12],Q:['Qf/q, cm⁻²',-1e20,1e20],jump:['ΔV, V',-1e5,1e5],
 thetaA:['θₐ, °',0,180],thetaB:['θᵦ, °',0,180]};
function validatePair(r,codes){
  if(!codes.has(r.a)||!codes.has(r.b)||r.a===r.b||typeof r.note!=='string'||r.note.length>300)throw Error('pairInput');
  const q={a:r.a,b:r.b,note:r.note};
  for(const [k,[label,lo,hi]] of Object.entries(pairFields)){
    const v=r[k];
    if(v!==null&&(!Number.isFinite(v)||v<lo||v>hi))throw Error('pairInput');
    q[k]=v;
  }
  if(!Array.isArray(r.spectrum)||r.spectrum.length>512)throw Error('pairInput');
  q.spectrum=r.spectrum.map((v,i)=>{
    if(!Array.isArray(v)||v.length!==2||!v.every(Number.isFinite)||Math.abs(v[0])>100||v[1]<0||v[1]>1e24||i&&v[0]<=r.spectrum[i-1][0])throw Error('pairInput');
    return v.slice();
  });
  return q;
}
function pairCodes(materials){return new Set([...matTemplates.keys(),...(materials||[]).map(m=>m.code)])}
function reversePair(q){
  return {...q,a:q.b,b:q.a,K:q.K===null?null:1/q.K,jump:q.jump===null?null:-q.jump,
    vA:q.vB,vB:q.vA,thetaA:q.thetaB,thetaB:q.thetaA};
}
function samePair(x,a,b){return x.a===a&&x.b===b||x.a===b&&x.b===a}
function readPairs(items,materials){
  if(items==null)return;
  if(!Array.isArray(items)||items.length>200)throw Error('pairInput');
  const codes=pairCodes(materials),out=[];
  for(const r of items){
    if(out.some(x=>samePair(x,r.a,r.b)))throw Error('pairInput');
    out.push(validatePair(r,codes));
  }
  return out;
}
function openPairs(){
  const doc=docs[active],pairs=doc.pairs||[],codes=pairCodes(doc.materials);
  const options=[...codes].map(s=>opt(s,s)).join('');
  dialog(tr('interfaceLab'),'<div class="scienceLab" id="pairLab"><small>'+tr('pairHint')+'</small><div class="measureTools"><label>A<select id="sideA">'+options+'</select></label><button id="pairSwap">'+tr('pairSwap')+'</button><label>B<select id="sideB">'+options+'</select></label><select id="pairList"></select></div>'+
    '<div class="matFields">'+Object.entries(pairFields).map(([k,[label]])=>matInput('pair_'+k,label,null)).join('')+'</div>'+
    '<label>E (eV), Dit (cm⁻² eV⁻¹)<textarea id="pairDit" rows="4" maxlength="24000" style="width:100%"></textarea></label>'+
    '<label>'+tr('pairNote')+'<input id="pairNote" style="width:85%;max-width:none" maxlength="300"></label><p id="pairMsg" role="status"></p>'+
    '<div class="measureTools"><button id="pairStore" class="primary">'+tr('save')+'</button><button id="pairJSON">JSON ↓</button><button id="pairBack">'+tr('materials')+'</button></div></div>');
  function list(){
    $('pairList').innerHTML=opt('',tr('interfaceLab')+' · '+pairs.length)+pairs.map((p,j)=>opt(j,p.a+' → '+p.b)).join('');
  }
  function currentPair(){
    const q={a:$('sideA').value,b:$('sideB').value,note:$('pairNote').value};
    for(const key in pairFields){
      const el=$('pair_'+key);
      q[key]=el.value||el.validity.badInput?el.valueAsNumber:null;
    }
    const text=$('pairDit').value.trim();
    q.spectrum=text?text.split(/\r?\n/).map(s=>s.split(',').map(v=>v.trim()?Number(v):NaN)):[];
    return validatePair(q,codes);
  }
  function preview(){
    try{
      const r=currentPair();
      const missing=Object.keys(pairFields).filter(k=>r[k]===null).map(k=>pairFields[k][0]);
      const arr=r.spectrum;
      if(!arr.length)missing.push('Dit');
      let area=0;
      for(let i=1;i<arr.length;i++)area+=(arr[i][0]-arr[i-1][0])*(arr[i][1]+arr[i-1][1])/2;
      $('pairMsg').textContent=(arr.length>1?'∫Dit dE = '+fmt(area,7)+' cm⁻² · ':'')+tr('unknownPair')+' — '+(missing.join(' · ')||'0');
      $('pairJSON').disabled=$('pairSwap').disabled=false;
      $('pairStore').disabled=(missing.length===10&&!r.note.trim())||(pairs.length>=200&&!pairs.some(x=>samePair(x,r.a,r.b)));
    }catch{
      $('pairMsg').textContent=tr('pairInput');
      $('pairStore').disabled=$('pairJSON').disabled=$('pairSwap').disabled=true;
    }
  }
  function display(a,b,record){
    $('sideA').value=a;$('sideB').value=b;
    const found=record||pairs.find(x=>samePair(x,a,b));
    const r=found&&found.a!==a?reversePair(found):found;
    for(const k in pairFields)$('pair_'+k).value=r?.[k]??'';
    $('pairNote').value=r?.note||'';$('pairDit').value=r?.spectrum.map(row=>row.join(',')).join('\n')||'';
    preview();
  }
  $('pairLab').oninput=preview;
  $('sideA').onchange=$('sideB').onchange=()=>{list();display($('sideA').value,$('sideB').value)};
  $('pairList').onchange=()=>{const r=pairs[$('pairList').value];if(r)display(r.a,r.b)};
  $('pairSwap').onclick=()=>{const r=currentPair();display(r.b,r.a,r)};
  $('pairStore').onclick=()=>{
    const r=currentPair(),index=pairs.findIndex(x=>samePair(x,r.a,r.b));
    pairs[index<0?pairs.length:index]=r;doc.pairs=pairs;changed=true;renderTabs();scheduleDraft();list();preview();
    $('pairMsg').textContent=tr('pairSaved')+' · '+$('pairMsg').textContent;
  };
  $('pairJSON').onclick=()=>download('interface.json',JSON.stringify(currentPair(),null,2),'application/json');
  $('pairBack').onclick=openMaterials;
  list();display(pairs[0]?.a||'Si.diamond',pairs[0]?.b||'SiO2.thermal');
}
