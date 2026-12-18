'use strict';
Object.assign(strings,{
 thermoLab:'Термодинамика|Thermodynamics|热力学',thermoHelp:'Одна независимая реакция. В таблице заданы n₀ в молях и активности a для расчёта μ. Равновесие рассчитывается отдельно при постоянных T, P по долям идеального газа и единичным активностям чистых фаз. Единственное допустимое направление изменения состава задано балансом атомов.|One independent reaction. Enter n₀ in mol and activities a for the μ calculation. Equilibrium uses ideal gas fractions and unit pure-phase activities at fixed T and P. Atom balance fixes the composition path.|单一独立反应。输入初始摩尔数和计算 μ 的活度。平衡采用恒温恒压理想气体摩尔分数和纯相单位活度，原子守恒确定组成路径。',
 thermoPreset:'Пример NIST|NIST example|NIST 示例',thermoManual:'Свои данные, постоянная Cp|Custom, constant Cp|自定义，恒定 Cp',thermoBuild:'Создать таблицу|Create table|创建表格',
 thermoError:'Проверьте баланс, единицы, диапазон T, положительные активности и исходные количества.|Check balance, units, T limits, positive activities and initial amounts.|检查配平、单位、温度范围、正活度和初始量。',
 thermoEq:'Равновесие|Equilibrium|平衡',thermoStandard:'Стандартное состояние|Standard state|标准态',
 thermoNist:'NIST Chemistry WebBook · газ, 1 бар, 500–1000 K. В таблице показаны исходные ΔHf° и S° при 298,15 K. Теплоёмкость интегрируется по Шомейту.|NIST Chemistry WebBook · gas, 1 bar, 500–1000 K. Reference ΔHf° and S° at 298.15 K. Shomate heat capacity integrals.|NIST Chemistry WebBook · 气体，1 bar，500–1000 K。参考值取 298.15 K，采用 Shomate 热容积分。'
});
// NIST Chemistry WebBook, SRD 69. Shomate A–G, Hf(298.15 K), S(298.15 K).
const shiftData=[
 ['CO','C630080',25.56759,6.09613,4.054656,-2.671301,.131021,-118.0089,227.3665,-110.5271,197.66],
 ['H2O','C7732185',30.092,6.832514,6.793435,-2.53448,.082139,-250.881,223.3967,-241.8264,188.835],
 ['CO2','C124389',24.99735,55.18696,-33.69137,7.948387,-.136638,-403.6075,228.2431,-393.5224,213.785],
 ['H2','C1333740',33.066178,-11.363417,11.432816,-2.772874,-.158558,-9.980797,172.707974,0,130.68]
];
function thermalState(row,T){
  let H,S,Cp;
  if(row.nist){
    const [name,id,A,B,C,D,E,F,G]=row.nist,t=T/1000;
    if(T<500||T>1000)throw Error('thermoError');
    Cp=A+B*t+C*t*t+D*t**3+E/t**2;
    H=A*t+B*t*t/2+C*t**3/3+D*t**4/4-E/t+F;
    S=A*Math.log(t)+B*t+C*t*t/2+D*t**3/3-E/(2*t*t)+G;
  }else{
    Cp=row.Cp;H=row.H+Cp*(T-298.15)/1000;S=row.S+Cp*Math.log(T/298.15);
  }
  return {H,S,Cp,G:H-T*S/1000};
}
function gibbsEquilibrium(b,rows,T,P,P0){
  if(![T,P,P0].every(v=>Number.isFinite(v)&&v>=1e-8&&v<=1e6)||T<1||T>1e4||
     rows.length!==b.names.length||rows.some(r=>![r.H,r.S,r.Cp,r.a,r.n].every(v=>Number.isFinite(v)&&Math.abs(v)<=1e12)||r.Cp<0||r.a<=0||r.n<0))throw Error('thermoError');
  const R=.00831446261815324,nu=b.coeff.map((v,j)=>j<b.n?-v:v);
  const states=rows.map(r=>thermalState(r,T));
  const sum=fn=>nu.reduce((s,c,i)=>s+c*fn(i),0);
  const dG0=sum(i=>states[i].G),lnK=-dG0/(R*T);
  const mu=rows.map((r,i)=>states[i].G+R*T*Math.log(r.a));
  const dG=sum(i=>mu[i]);
  const a=-Math.min(...rows.slice(b.n).map((r,j)=>r.n/nu[j+b.n]));
  const z=Math.min(...rows.slice(0,b.n).map((r,i)=>-r.n/nu[i]));
  if(!(a<z))throw Error('thermoError');
  function mixture(x){
    const n=rows.map((r,i)=>Math.max(0,r.n+nu[i]*x));
    const gas=n.reduce((v,t,i)=>v+(rows[i].phase==='g'?t:0),0);
    const logA=rows.map((r,i)=>r.phase==='g'?Math.log(Math.max(Number.MIN_VALUE,(n[i]/(gas||1))*P/P0)):0);
    const g=n.map((v,i)=>v*(states[i].G+R*T*logA[i]));
    return {n,g,total:g.reduce((s,v)=>s+v,0),slope:dG0+R*T*sum(i=>logA[i])};
  }
  // dG/dξ is monotone for the ideal mixture. Include both constrained endpoints.
  let lo=a,hi=z;
  for(let step=0;step<90;step++){
    const mid=(lo+hi)/2;
    if(mid===lo||mid===hi)break;
    if(mixture(mid).slope<0)lo=mid;else hi=mid;
  }
  const best=[(lo+hi)/2,a,z].map(x=>({extent:x,...mixture(x)})).sort((l,r)=>l.total-r.total)[0];
  return {T,P,P0,states,mu,dH:sum(i=>states[i].H),dS:sum(i=>states[i].S),dG0,dG,lnK,initialG:mixture(0).total,best};
}
function openThermo(){
  dialog(tr('thermoLab'),'<div class="scienceLab" id="thermoLabPanel"><small>'+tr('thermoHelp')+'</small><div class="measureTools"><button id="thermoPreset">'+tr('thermoPreset')+'</button><button id="thermoManual">'+tr('thermoManual')+'</button><input id="thEquation" style="max-width:260px;width:100%" maxlength="280"><button id="thermoBuild">'+tr('thermoBuild')+'</button></div>'+
    '<small id="thermoSource"></small><div class="measureTools">'+matInput('thT','T, K',700)+matInput('thP','P, bar',1)+matInput('thP0','P°, bar',1)+'</div><div id="thForms" style="overflow:auto"></div><div id="thResult" style="overflow:auto"></div><button id="thSave">JSON ↓</button></div>');
  let preset=true,b,data;
  const table=(header,body)=>'<table><thead><tr>'+header.map(v=>'<th>'+esc(v)+'</th>').join('')+'</tr></thead><tbody>'+body.map(line=>'<tr>'+line.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
  function fail(){$('thResult').textContent=tr('thermoError');$('thSave').disabled=true}
  function build(){
    $('thForms').replaceChildren();b=null;
    try{
      b=balanceReaction($('thEquation').value);
      $('thForms').innerHTML=table(['',tr('thermoStandard'),'n₀','a','ΔHf°₂₉₈, kJ/mol','S°₂₉₈, J/(mol·K)','Cp, J/(mol·K)'],b.names.map((name,i)=>{
        const d=preset?shiftData[i]:null;
        const entry=(k,v,lock=false)=>'<input aria-label="'+esc(name+' '+k)+'" style="width:86px" id="th'+i+k+'" type="number" step="any" value="'+v+'" '+(lock?'readonly':'')+'>';
        return [esc(name),'<select id="th'+i+'phase" '+(preset?'disabled':'')+'><option>g</option><option>s</option><option>l</option></select>',entry('n',i<b.n?1:0),entry('a',1),entry('H',d?d[9]:'',preset),entry('S',d?d[10]:'',preset),entry('Cp',0,preset)];
      }));
      render();
    }catch{fail()}
  }
  function render(){
    try{
      if(!b)throw Error();
      const T=$('thT').valueAsNumber;
      const rows=b.names.map((name,i)=>{
        const val=k=>$('th'+i+k).valueAsNumber;
        const row={name,phase:$('th'+i+'phase').value,H:val('H'),S:val('S'),Cp:val('Cp'),n:val('n'),a:val('a')};
        if(preset){row.nist=shiftData[i];row.Cp=thermalState(row,T).Cp;$('th'+i+'Cp').value=fmt(row.Cp,7)}
        return row;
      });
      const m=gibbsEquilibrium(b,rows,T,$('thP').valueAsNumber,$('thP0').valueAsNumber);
      const tmin=preset?500:Math.max(1,T*.7),tmax=preset?1000:Math.min(1e4,T*1.3);
      const curve=Array.from({length:61},(_,i)=>{
        const x=i/60,v=1/tmax+x*(1/tmin-1/tmax);
        const sum=rows.reduce((s,r,j)=>s+(j<b.n?-1:1)*b.coeff[j]*thermalState(r,1/v).G,0);
        return {x,invK:v,lnK:-sum*v/.00831446261815324};
      });
      data={reaction:b,rows,...m,curve};
      const x=(1/T-1/tmax)/(1/tmin-1/tmax);
      $('thResult').innerHTML=matTable({'ΔH°, kJ/mol':m.dH,'ΔS°, J/(mol·K)':m.dS,'ΔG°, kJ/mol':m.dG0,'ΔG, kJ/mol':m.dG,'ln K':m.lnK,'ξ, mol':m.best.extent})+
        '<strong>'+tr('thermoEq')+'</strong>'+table(['','μ(a), kJ/mol','n*, mol','n*μ*, kJ'],rows.map((r,i)=>[esc(r.name),fmt(m.mu[i],7),fmt(m.best.n[i],8),fmt(m.best.g[i],8)]))+
        '<small>G₀ → G* = '+fmt(m.initialG,8)+' → '+fmt(m.best.total,8)+' kJ</small>'+
        alloyChart(curve,[['lnK','ln K','#14648e']],x).replace('>0</text>','>'+fmt(1000/tmax,4)+'</text>').replace('>x</text>','>1000 K / T</text>').replace('x="670" y="116">1','x="655" y="116">'+fmt(1000/tmin,4));
      $('thSave').disabled=false;
    }catch{fail()}
  }
  function mode(usePreset){
    preset=usePreset;
    $('thEquation').readOnly=$('thP0').readOnly=preset;
    $('thEquation').value='CO + H2O -> CO2 + H2';$('thP0').value=1;
    $('thermoSource').textContent=preset?tr('thermoNist'):tr('thermoManual');
    if(preset)$('thT').value=700;
    build();
  }
  $('thermoPreset').onclick=()=>mode(true);$('thermoManual').onclick=()=>mode(false);
  $('thermoBuild').onclick=build;
  $('thermoLabPanel').oninput=e=>{
    if(e.target.id==='thEquation'){b=null;$('thForms').replaceChildren();fail()}else render();
  };
  $('thSave').onclick=()=>download('equilibrium.json',JSON.stringify(data,null,2),'application/json');
  mode(true);
}
