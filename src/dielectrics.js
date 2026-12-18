'use strict';
Object.assign(strings,{
 dielectricNote:'Параметры плёнок учебные. Φₑ и Φₕ — барьеры со стороны Si. Для SiCOH сферические поры с ε = 1 учитываются по Максвеллу — Гарнетту. Нижние слои используют табличные κ. Нулевая толщина исключает слой.|Illustrative films. Φₑ and Φₕ are barriers from Si. SiCOH uses Maxwell–Garnett spherical pores with ε = 1. Lower layers use preset κ. Zero thickness skips a layer.|薄膜参数为示例。Φₑ 和 Φₕ 为硅侧势垒。SiCOH 采用 Maxwell–Garnett 球形孔模型，孔内 ε = 1。下层取预设 κ，厚度为零时略过该层。',
 matPorosity:'Пористость|Porosity|孔隙率',matFilm:'Слой|Layer|层',matOxEq:'Эквивалентный SiO₂|Equivalent SiO₂|等效 SiO₂',
 trialFilm:'Учебное значение|Illustrative value|示例值'
});
const dielectricSet=[
 // code, formula, phase, density, static and optical permittivity, barriers on Si
 ['SiO2.thermal','SiO2','thermal',2.2,3.9,2.13,3.1,4.5],
 ['SiO2.CVD','SiO2','deposited',2.1,4.1,2.10,3,4.3],
 ['Si3N4.film','Si3N4','stoichiometric',3.17,7,4,2.1,2.08],
 ['SiON.film','SiON','amorphous oxynitride',2.5,5,2.89,2.5,3],
 ['Al2O3.amorphous','Al2O3','amorphous',3.1,8,3.05,1.6,3.68],
 ['HfO2.m','HfO2','monoclinic',9.68,16,4,1.5,3.18],
 ['HfO2.t','HfO2','tetragonal',9.9,35,4.2,1.5,3.18],
 ['HfO2.o','HfO2','orthorhombic',9.8,28,4.1,1.5,3.18],
 ['ZrO2.m','ZrO2','monoclinic',5.68,22,4.2,1.4,3.28],
 ['SiCOH.lowK','SiCOH','porous',1.6,3.1,2,2.6,3.1]
];
function effectiveK(k,pore){
  return k*(1+2*k+2*pore*(1-k))/(1+2*k-pore*(1-k));
}
function dielectricStack(code,p){
  const layers=[];
  function add(name,nm,k){
    if(nm>0)layers.push({name,nm,k,eot_nm:3.9*nm/k});
  }
  add(code,p.thickness,effectiveK(p.k,p.pore??0));
  for(let j=2;j<=4;j++){
    const name=p['layer'+j];
    add(name,p['t'+j],dielectricSet.find(row=>row[0]===name)[4]);
  }
  const eot=layers.reduce((v,l)=>v+l.eot_nm,0);
  return {layers,eot_nm:eot,capacitance_F_m2:8.8541878128e-12*3.9e9/eot,
    opticalK:effectiveK(p.optK,p.pore??0),films:labFilms(layers.map(l=>[l.name,l.nm]))};
}
for(const [code,formula,phase,rho,k,optK,barE,barH] of dielectricSet){
  const fields={thickness:[5,[.001,1e6],'d₁, nm'],k:[k,[1,1e4],'κ₁ (0)'],optK:[optK,[1,1e4],'ε₁ (∞)'],barE:[barE,[0,30],'Φₑ, eV'],barH:[barH,[0,30],'Φₕ, eV']};
  let derive;
  if(code==='SiON.film'){
    fields.ox=[1,[0,2],'x (O/Si)'];fields.nit=[2/3,[0,4/3],'y (N/Si)'];
    derive=p=>{
      if(p.ox+p.nit===0)throw Error('matInvalid');
      return {composition:{Si:1,O:p.ox,N:p.nit},molar_g_mol:atomicMass.Si+p.ox*atomicMass.O+p.nit*atomicMass.N,rho};
    };
  }
  if(code==='SiCOH.lowK'){
    fields.pore=[.2,[0,.75],()=>tr('matPorosity')];
    derive=p=>({rho:rho*(1-p.pore),molar_g_mol:formulaMass(formula)});
  }
  for(let j=2;j<=4;j++){
    fields['layer'+j]=['SiO2.thermal',dielectricSet.map(r=>[r[0],r[0]]),()=>tr('matFilm')+' '+j];
    fields['t'+j]=[0,[0,1e6],'d'+j+', nm'];
  }
  registerLab({code,formula,phase,rho,source:'Example · 300 K',fields,derive,help:'dielectricNote',calc:p=>dielectricStack(code,p),
    show:r=>{
      const m=r.result.model;
      $('matResult').innerHTML=matTable({'κ₁ eff':m.layers[0].k,'ε₁ (∞) eff':m.opticalK,'EOT, nm':m.eot_nm,'C/A, μF/cm²':100*m.capacitance_F_m2})+
        '<table><thead><tr><th>'+tr('matFilm')+'</th><th>nm</th><th>κ</th><th>'+tr('matOxEq')+', nm</th></tr></thead><tbody>'+
        m.layers.map(l=>'<tr><td>'+l.name+'</td><td>'+fmt(l.nm,7)+'</td><td>'+fmt(l.k,6)+'</td><td>'+fmt(l.eot_nm,7)+'</td></tr>').join('')+'</tbody></table><button id="eotStack">'+tr('matStack')+'</button>';
      $('eotStack').onclick=()=>editFilms(m.films,true);
    }});
}
