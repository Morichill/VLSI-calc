'use strict';
Object.assign(strings,{
 defectLab:'Точечные дефекты|Point defects|点缺陷',
 defectHint:'Крёгер — Винк · учебный кристалл A⁺B⁻, по N мест A, B и i. Укажите число одиночных дефектов и связанных пар отдельно. Концентрация узлов каждой подрешётки — 10²² см⁻³.|Kröger–Vink · model A⁺B⁻ with N sites each of A, B and i. Count isolated defects and bound pairs separately. Site density per sublattice is 10²² cm⁻³.|克罗格–温克符号 · 模型 A⁺B⁻，A、B、i 各 N 个位置。孤立缺陷与束缚对分别计数。每个亚晶格密度为 10²² cm⁻³。',
 defectF:'Френкель|Frenkel|弗伦克尔',defectS:'Шоттки|Schottky|肖特基',
 defectD:'Дополнительный центр D с фиксированной концентрацией и тремя зарядовыми состояниями. H(q) = H₀(q) + qEꜰ от края валентной зоны, в эВ. Равные вырождения, статистика Больцмана. Бирюзовая линия — минимум H, пунктир — электронейтральность.|Additional center D of fixed density with three charge states. H(q) = H₀(q) + qEꜰ from the valence edge, in eV. Equal degeneracies, Boltzmann statistics. Teal line is minimum H, dashed line is charge neutrality.|附加中心 D 具有固定浓度和三种电荷态。H(q) = H₀(q) + qEꜰ，以价带顶为零点，单位 eV。等简并度，玻尔兹曼统计。青线为最低形成能，虚线为电中性解。',
 defectMissing:'В щели нет решения|No root in the gap|带隙内无解',defectError:'Проверьте число узлов, занятость подрешёток и параметры D.|Check site counts, sublattice occupations and D parameters.|检查位置数、亚晶格占据和 D 参数。'
});
function defectEnsemble(c){
  const {N,vA,vB,iA,iB,AB,BA,F,S,Eg,T,Nc,Nv,D,Hplus,H0,Hminus}=c;
  const bad=()=>{throw Error('defectError')};
  if(![N,vA,vB,iA,iB,AB,BA,F,S].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1e12)||!N)bad();
  const sites={A:{A:N-vA-BA-F-S,B:BA,V:vA+F+S},B:{A:AB,B:N-vB-AB-S,V:vB+S},i:{A:iA+F,B:iB,V:N-iA-iB-F}};
  if(Object.values(sites).some(s=>s.A<0||s.B<0||s.V<0))bad();
  const atomsA=sites.A.A+AB+sites.i.A,atomsB=sites.B.B+BA+sites.i.B,Q=atomsA-atomsB;
  if(![Eg,T,Nc,Nv,D,Hplus,H0,Hminus].every(Number.isFinite)||!(Eg>0&&Eg<=20&&T>=1&&T<=5000&&Nc>0&&Nv>0&&D>=0)||
    Math.max(Nc,Nv,D)>1e25||Math.max(Math.abs(Hplus),Math.abs(H0),Math.abs(Hminus))>100)bad();
  const kT=8.617333262e-5*T, fixed=Q*1e22/N;
  function at(E){
    const H=[Hplus+E,H0,Hminus-E],min=Math.min(...H);
    const w=H.map(h=>Math.exp((min-h)/kT)),sum=w[0]+w[1]+w[2];
    const qD=D*(w[0]-w[2])/sum,n=Nc*Math.exp((E-Eg)/kT),p=Nv*Math.exp(-E/kT);
    return {E,H,min,n,p,qD,residual:(fixed+qD)+(p-n)};
  }
  // Intersections on the lower envelope only, including a direct +/− transition.
  const a=H0-Hplus,b=Hminus-H0;
  const levels=(a<b?[{E:a,pair:'+/0'},{E:b,pair:'0/−'}]:[{E:(Hminus-Hplus)/2,pair:a===b?'+/0/−':'+/−'}]).filter(l=>l.E>=0&&l.E<=Eg);
  let lo=0,hi=Eg,equilibrium=null;
  if(at(lo).residual>=0&&at(hi).residual<=0){
    for(let j=0;j<90;j++){
      const mid=(lo+hi)/2,q=at(mid).residual;
      if(q===0){lo=hi=mid;break}
      if(q>0)lo=mid;else hi=mid;
    }
    equilibrium=at((lo+hi)/2);
  }
  const curve=Array.from({length:101},(_,j)=>at(Eg*j/100));
  return {inputs:c,sites,atomsA,atomsB,Q,fixed,levels,equilibrium,curve};
}
function defectDiagram(r){
  const {curve,levels,equilibrium,inputs:{Eg}}=r;
  const all=curve.flatMap(x=>x.H),lo=Math.min(...all),hi=Math.max(...all);
  const X=x=>80+560*x/Eg,Y=y=>176-142*(y-lo)/(hi-lo||1);
  const text=(x,y,s)=>'<text x="'+x+'" y="'+y+'">'+esc(s)+'</text>';
  let svg='<svg viewBox="0 0 720 210" width="100%" style="font-size:13px;fill:#21446a"><path d="M80 29V176H640" fill="none" stroke="#97afbf"/>';
  for(let i=0;i<3;i++){
    const line=curve.map(v=>X(v.E)+','+Y(v.H[i])).join(' ');
    svg+='<polyline points="'+line+'" fill="none" stroke="#91a1b5"/>'+text(646,Y(curve.at(-1).H[i]),['D⁺','D⁰','D⁻'][i]);
  }
  const points=[curve[0],...levels.map(l=>({E:l.E,min:Math.min(r.inputs.Hplus+l.E,r.inputs.H0,r.inputs.Hminus-l.E)})),curve.at(-1)];
  svg+='<polyline points="'+points.map(v=>X(v.E)+','+Y(v.min)).join(' ')+'" stroke="#007e76" stroke-width="3" fill="none"/>';
  for(const l of levels)svg+=text(X(l.E)-10,24,l.pair)+'<path d="M'+X(l.E)+' 30V176" stroke="#97649e"/>';
  if(equilibrium)svg+='<path d="M'+X(equilibrium.E)+' 30V176" stroke="#d96921" stroke-dasharray="5 3"/>';
  return svg+text(4,19,'H, eV')+text(3,37,fmt(hi,4))+text(3,176,fmt(lo,4))+text(76,200,'0')+text(346,200,'Eꜰ, eV')+text(632,200,fmt(Eg,4))+'</svg>';
}
function openDefectLab(){
  const fields=items=>'<div class="matFields">'+items.map(([k,l,v])=>matInput('pt_'+k,l,v??0).replace(/([VAB])_([ABi])([•′]+)/g,'$1<sub>$2</sub><sup>$3</sup>')).join('')+'</div>';
  dialog(tr('defectLab'),'<div id="ptPanel" class="scienceLab"><small>'+tr('defectHint')+'</small>'+
    fields([['N','N',100000],['vA','V_A′'],['vB','V_B•'],['iA','A_i•'],['iB','B_i′'],['AB','A_B••'],['BA','B_A′′'],['F',tr('defectF')+' [V_A′ A_i•]×',1],['S',tr('defectS')+' [V_A′ V_B•]×']])+
    '<div id="ptSites"></div><small>'+tr('defectD')+'</small>'+
    fields([['T','T, K',600],['Eg','Eg, eV',1.2],['Nc','Nc, cm⁻³',1e19],['Nv','Nv, cm⁻³',1e19],['D','D, cm⁻³',1e17],['Hplus','H₀(+)',.75],['H0','H₀(0)',1],['Hminus','H₀(−)',1.95]])+
    '<button id="ptSave">JSON ↓</button><div id="ptView"></div></div>');
  let data;
  function render(){
    try{
      data=defectEnsemble(Object.fromEntries(Array.from($('ptPanel').querySelectorAll('input'),e=>[e.id.slice(3),e.valueAsNumber])));
      const q=data.equilibrium;
      $('ptSites').innerHTML=Object.entries(data.sites).map(([k,v])=>matTable({['A_'+k]:v.A,['B_'+k]:v.B,['V_'+k]:v.V})).join('')+matTable({'Σ A':data.atomsA,'Σ B':data.atomsB,'Q/e':data.Q});
      $('ptView').innerHTML=matTable(Object.fromEntries(data.levels.map(l=>['ε('+l.pair+'), eV',l.E])))+
        (q?matTable({'Eꜰ, eV':q.E,'p, cm⁻³':q.p,'n, cm⁻³':q.n,'D⟨q⟩, cm⁻³':q.qD,'H*, eV':q.min}):tr('defectMissing'))+defectDiagram(data);
      $('ptSave').disabled=false;
    }catch{$('ptView').textContent=tr('defectError');$('ptSites').replaceChildren();$('ptSave').disabled=true}
  }
  $('ptSave').onclick=()=>download('defects.json',JSON.stringify(data,null,2),'application/json');
  $('ptPanel').oninput=render;render();
}
