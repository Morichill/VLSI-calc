'use strict';
// Sample metadata are editable. Numeric examples are synthetic, not reference data.
const specimenTypes=[
 ['c-Si','diamond','CZ'],['a-Si','amorphous','PECVD'],['poly-Si','polycrystalline','LPCVD'],
 ['Ge','diamond','MBE'],['SiGe','diamond','CVD'],['3C-SiC','3C','CVD'],['4H-SiC','4H','PVT'],
 ['6H-SiC','6H','PVT'],['GaAs','zinc blende','MBE'],['GaN','wurtzite','MOCVD'],
 ['AlN','wurtzite','MOCVD'],['InP','zinc blende','MBE'],['SiO₂','amorphous','oxidation'],
 ['Si₃N₄','amorphous','LPCVD'],['HfO₂','monoclinic','ALD'],['Al₂O₃','amorphous','ALD'],
 ['TiN','rock salt','PVD'],['Cu','fcc','PVD'],['W','bcc','PVD'],['Al','fcc','PVD']
];
const specimenUnits={rho:'kg/m³',ax:'10⁻⁶ K⁻¹',ay:'10⁻⁶ K⁻¹',az:'10⁻⁶ K⁻¹',cp:'J/(kg K)',parallel:'W/(m K)',normal:'W/(m K)',n:'1',k:'1'};
const specimenOptical=k=>k==='n'||k==='k';
const specimenDemo=['source,property,x,value,u'];
for(const [i,key] of Object.keys(specimenUnits).entries()){
 for(const source of ['A','B'])for(const j of [0,1,2]){
  const x=specimenOptical(key)?400+200*j:250+100*j;
  const v=[2300-2*j,2+j,3+j,4+j,650+60*j,120-12*j,80-5*j,3.8-.2*j,.08-.02*j][i];
  specimenDemo.push([source,key,x,+(v*(source==='A'?1:1.03)).toPrecision(6),+(v*.02).toPrecision(6)].join(','));
 }
}
const specimenTable=specimenDemo.join('\n');
const specimenC=Array.from({length:6},(_,i)=>Array.from({length:6},(_,j)=>i===j?(i<3?160:50):i<3&&j<3?60:0).join(' ')).join('\n');
function specimenElastic(text){
 labCheck(!/(^|[,;])[^\S\n]*([,;]|$)/m.test(text));
 const c=text.split(/\r?\n/).map(s=>s.trim().split(/[\s,;]+/).map(Number));
 const error='Нужна симметричная положительно определённая матрица 6×6, ГПа|Expected symmetric positive definite 6×6 matrix in GPa|需要对称正定 6×6 矩阵，单位 GPa';
 labCheck(c.length===6&&c.every(r=>r.length===6&&r.every(v=>Number.isFinite(v)&&Math.abs(v)<1e7)),error);
 const l=c.map(r=>r.map(()=>0)),scale=Math.max(...c.map((r,i)=>r[i]));
 for(let i=0;i<6;i++)for(let j=0;j<=i;j++){
  labCheck(c[i][j]===c[j][i],error);
  let v=c[i][j];
  for(let k=0;k<j;k++)v-=l[i][k]*l[j][k];
  if(i===j)labCheck(v>scale*1e-12,error);
  l[i][j]=i===j?Math.sqrt(v):v/l[j][j];
 }
 return c;
}
function specimenSeries(text){
 const data={A:{},B:{}};
 for(const [i,line] of text.split(/\r?\n/).entries()){
  if(!line.trim()||(!i&&line.trim()===specimenDemo[0]))continue;
  const parts=line.trim().split(/[,;]/).map(v=>v.trim());
  const [s,key]=parts,[x,y,u]=parts.slice(2).map(Number);
  labCheck(parts.length===5&&parts.every(Boolean)&&Object.hasOwn(data,s)&&Object.hasOwn(specimenUnits,key)&&
   x>0&&x<1e9&&Math.abs(y)<1e12&&u>=0&&u<1e12&&(key.startsWith('a')||y>0||key==='k'&&y===0),
   'Ошибка CSV, строка '+(i+1)+'|Invalid CSV row '+(i+1)+'|CSV 错误行 '+(i+1));
  (data[s][key]??=[]).push({x,y,u});
 }
 return data;
}
function specimenAt(points,x,name){
 const msg=name+' · ';
 labCheck(points?.length>=2,msg+'мало точек|'+msg+'need two points|'+msg+'至少需要两个点');
 points.sort((a,b)=>a.x-b.x);
 labCheck(points.every((v,i)=>!i||v.x>points[i-1].x),msg+'повтор координаты|'+msg+'duplicate coordinate|'+msg+'坐标重复');
 const min=points[0].x,max=points.at(-1).x;
 labCheck(x>=min&&x<=max,msg+x+' ∉ ['+min+', '+max+']');
 const j=Math.max(1,points.findIndex(v=>v.x>=x)),a=points[j-1],b=points[j];
 const t=(x-a.x)/(b.x-a.x),value=(1-t)*a.y+t*b.y;
 const u=Math.hypot((1-t)*a.u,t*b.u);
 return {min,max,value,u,lo:value-1.96*u,hi:value+1.96*u};
}
function specimenRun(p){
 labCheck(specimenTypes.some(v=>v[0]===p.material)&&[p.sample,p.phase,p.method,p.refA,p.refB].every(s=>s.trim()&&s.length<=300)&&p.refA!==p.refB,
  'Заполните паспорт и укажите два разных источника|Complete the sample and cite two distinct sources|请填写样品并提供两个不同来源');
 const C=specimenElastic(p.C),data=specimenSeries(p.table);
 const rows=Object.entries(specimenUnits).map(([key,unit])=>{
  const optical=specimenOptical(key),x=optical?p.lambda:p.T;
  const a=specimenAt(data.A[key],x,'A '+key),b=specimenAt(data.B[key],x,'B '+key);
  const delta=b.value-a.value,margin=1.96*Math.hypot(a.u,b.u);
  return {key,unit,x,axis:optical?'nm':'K',min:Math.max(a.min,b.min),max:Math.min(a.max,b.max),
   A:a.value,A_low:a.lo,A_high:a.hi,B:b.value,B_low:b.lo,B_high:b.hi,delta,delta_low:delta-margin,delta_high:delta+margin};
 });
 return {C,data,rows,example:p.table===specimenTable||p.C===specimenC||p.refA==='Demo A'||p.refB==='Demo B'};
}
function specimenView(r){
 const p=r.input,t=labText;
 const interval=(value,lo,hi)=>labNumber(value)+' ['+labNumber(lo)+', '+labNumber(hi)+']';
 const table=r.rows.map(v=>({
  [t('Свойство|Property|属性')]:v.key+' · '+v.unit,
  [t('Диапазон|Range|范围')]:v.min+'…'+v.max+' '+v.axis,
  'A · 95%':interval(v.A,v.A_low,v.A_high),'B · 95%':interval(v.B,v.B_low,v.B_high),
  'B − A · 95%':interval(v.delta,v.delta_low,v.delta_high)
 }));
 const key=p.graph,x=specimenOptical(key)?p.lambda:p.T;
 const chart=['A','B'].map(s=>{
  const points=r.data[s][key],curve=[];
  for(let j=0;j<points.length;j++){
   const a=points[j],b=points[j+1],steps=b&&points.length<100?12:1;
   for(let i=0;i<steps;i++){
    const t=i/steps,v=b||a,y=(1-t)*a.y+t*v.y,u=Math.hypot((1-t)*a.u,t*v.u);
    curve.push({x:(1-t)*a.x+t*v.x,y,lo:y-1.96*u,hi:y+1.96*u});
   }
  }
  return labPlot(curve,
  'x',[['y',s],['lo','−1.96u'],['hi','+1.96u']],specimenOptical(key)?'nm':'K',key+' · '+specimenUnits[key],x)}).join('');
 return '<h3>'+[p.sample,p.material,p.phase,p.method].map(esc).join(' · ')+'</h3>'+
  (r.example?'<strong>'+t('Есть учебные данные|Includes synthetic examples|含示例数据')+'</strong> · ':'')+
  t('C устойчива|Stable C|C 稳定')+'<p>A — '+esc(p.refA)+'<br>B — '+esc(p.refB)+'</p>'+
  rsTable(table)+'<small>'+t('95% при независимых нормальных ошибках. Погрешность модели не включена.|95% assuming independent normal errors. Model error excluded.|95% 区间假设独立正态误差，不含模型误差。')+'</small>'+chart;
}
const specimenTitle='Паспорт образца|Sample passport|样品档案';
researchLab({
 name:'specimen',title:specimenTitle,
 hint:'Числа в примере синтетические для всех материалов. Замените CSV и матрицу C своими данными. В CSV укажите A или B, свойство, T (K) или λ (нм) для n и k, значение и стандартную неопределённость.|All materials use synthetic example numbers. Replace CSV and C. Enter A or B, property, T (K) or λ (nm) for n and k, value and standard uncertainty.|所有材料均使用模拟示例。请替换 CSV 和 C。填写 A 或 B、属性、温度 K（n 和 k 用波长 nm）、数值和标准不确定度。',
 fields:[['material','Материал|Material|材料',specimenTypes.map(([m])=>[m,m])],
 ['T','T, K',300,1,1e6],['lambda','λ, nm',550,.01,1e8],
 ['sample','Образец|Sample ID|样品编号','S-01'],['phase','Фаза|Phase|物相','diamond'],['method','Получение|Preparation|制备','CZ'],
 ['refA','Источник A|Citation A|来源 A','Demo A'],['refB','Источник B|Citation B|来源 B','Demo B'],
 ['C','C, GPa · xx yy zz yz xz xy',specimenC],
 ['table','CSV · '+Object.entries(specimenUnits).map(([k,u])=>k+' ('+u+')').join(', '),specimenTable],
 ['graph','График|Plot|图表',Object.keys(specimenUnits).map(k=>[k,k])]],
 file:'table',run:specimenRun,view:specimenView,
 setup({id,calculate,invalidate}){
  const el=k=>$(id(k));
  el('material').onchange=()=>{
   const [,phase,method]=specimenTypes.find(v=>v[0]===el('material').value);
   el('phase').value=phase;el('method').value=method;
  };
  el('graph').onchange=calculate;
  const restore=document.createElement('input');
  restore.type='file';restore.accept='.json';restore.id='specimenRestore';
  const label=document.createElement('label');
  label.textContent=labText('Открыть паспорт JSON|Open sample JSON|打开样品 JSON');
  label.append(restore);$('sheetRoot').querySelector('.labGrid').before(label);
  restore.onchange=async()=>{
   const f=restore.files[0];if(!f)return;
   try{
    labCheck(f.size<2000000);
    const input=JSON.parse(await f.text()).input;
    if(!restore.isConnected||restore.files[0]!==f)return;
    const fields=researchSheets.specimenLab.fields;
    for(const [k,,v,min,max] of fields){
     const a=input[k];
     labCheck(Array.isArray(v)?v.some(([key])=>key===a):typeof v==='number'?Number.isFinite(a)&&a>=min&&a<=max:typeof a==='string'&&a.length<=48000);
    }
    specimenRun(input);
    for(const [k] of fields)el(k).value=input[k];
    calculate();
   }catch{
    if(restore.isConnected){invalidate();$('sheetError').textContent=labText('Ошибка паспорта JSON|Invalid sample JSON|样品 JSON 错误')}
   }
  };
 }
});
