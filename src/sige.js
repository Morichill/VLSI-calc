'use strict';
Object.assign(strings,{
 alloyR:'Релаксация R|Relaxation R|弛豫度 R',alloyGe:'Доля Ge|Ge fraction|Ge 摩尔分数',alloyB:'Прогиб, эВ|Bowing, eV|弯曲系数，eV',
 geModel:'300 K. R = 0 задаёт когерентный слой на Si, R = 1 — релаксированный. ε∥ относится к плоскости слоя. Щель объёмного материала с настраиваемым прогибом показана отдельно от справочных минимумов Δ и L. Теплопроводность вне 0,2 < x < 0,85 интерполирована к чистым материалам.|300 K. R = 0 is coherent on Si, R = 1 relaxed. ε∥ is in-plane strain. Bulk gap with adjustable bowing is separate from tabulated Δ and L minima. Outside 0.2 < x < 0.85 conductivity interpolates to the pure endpoints.|300 K。R = 0 表示与 Si 共格，R = 1 表示完全弛豫。ε∥ 为面内应变。可调弯曲的体带隙与 Δ、L 谷参考值分开列出。区间 0.2 < x < 0.85 外的热导率插值至纯材料端点。',
 alloyMap:'Карта состава|Composition map|组分图',alloyMix:'Интерполяция|Interpolation|插值'
});
const interpolateMat=(a,b,x)=>a+(b-a)*x;
function siGePoint(x,R,b){
  if(![x,R,b].every(Number.isFinite)||x<0||x>1||R<0||R>1)throw Error('matInvalid');
  const a=interpolateMat(5.431,5.658,x),aParallel=interpolateMat(5.431,a,R);
  const middle=4.6+8.4*x;
  const thermal=x<=.2?interpolateMat(130,6.28,x/.2):x>=.85?interpolateMat(11.74,58,(x-.85)/.15):middle;
  return {x,a_A:a,parallel_A:aParallel,misfit:(a-5.431)/5.431,strain:(aParallel-a)/a,
    Eg_eV:interpolateMat(1.12,.66,x)-b*x*(1-x),delta_eV:x<.85?1.12-.41*x+.008*x*x:null,
    L_eV:x>.85?1.86-1.2*x:null,k_W_mK:thermal,interpolated:x>0&&x<=.2||x>=.85&&x<1};
}
function alloyChart(data,fields,selected){
  const X=v=>70+602*v;
  const panels=fields.map(([key,name,col],index)=>{
    const values=data.map(x=>x[key]),low=Math.min(...values),high=Math.max(...values),y=index*106;
    return '<g transform="translate(0,'+y+')"><text x="10" y="16" font-weight="bold">'+esc(name)+'</text><text x="8" y="38">'+fmt(high,4)+'</text><text x="8" y="94">'+fmt(low,4)+'</text><path d="M70 25V90H672" fill="none" stroke="#97afbf"/><polyline stroke="'+col+'" stroke-width="2.3" fill="none" points="'+data.map(p=>X(p.x)+','+(90-65*(p[key]-low)/(high-low||1))).join(' ')+'"/><path d="M'+X(selected)+' 20V90" stroke="#da6a2d" stroke-dasharray="4 3"/></g>';
  });
  const h=fields.length*106;
  return '<svg id="alloyChart" viewBox="0 0 710 '+(h+25)+'" width="100%" style="max-height:340px;font-size:13px;fill:#21446a">'+panels.join('')+'<text x="65" y="'+(h+10)+'">0</text><text x="360" y="'+(h+10)+'">x</text><text x="670" y="'+(h+10)+'">1</text></svg>';
}
function matTable(values){
  return '<div class="measureTools">'+Object.entries(values).map(([k,v])=>'<span>'+esc(k)+' <b>'+esc(v==null?'—':typeof v==='number'?fmt(v,7):v)+'</b></span>').join('')+'</div>';
}
function matCurveCSV(name,rows){
  const keys=Object.keys(rows[0]);
  download(name,keys.join(',')+'\n'+rows.map(row=>keys.map(k=>row[k]).join(',')).join('\n'),'text/csv');
}
function showSiGe(r){
  const m=r.result.model;
  $('matResult').innerHTML=matTable({'a, Å':m.a_A,'a∥, Å':m.parallel_A,'f, %':100*m.misfit,'ε∥, %':100*m.strain,'Eg, eV':m.Eg_eV,'Δ, eV':m.delta_eV,'L, eV':m.L_eV,'κ, W/(m·K)':m.k_W_mK})+
    '<small>'+tr('geModel')+' '+matNSM+'SiGe/ · bandstr.html · thermal.html</small>';
  if(r.code!=='SiGe.bulk')return;
  const rows=Array.from({length:101},(_,i)=>siGePoint(i/100,r.params.R,r.params.b));
  $('matResult').insertAdjacentHTML('beforeend','<button id="alloyCSV">'+tr('alloyMap')+' · CSV ↓</button>'+alloyChart(rows,[['a_A','a, Å','#07847a'],['Eg_eV','Eg, eV','#305aa4'],['k_W_mK','κ, W/(m·K)','#c8741b']],m.x));
  $('alloyCSV').onclick=()=>matCurveCSV('SiGe.csv',rows);
}
materialTemplate('Ge.bulk','Ge','diamond',5.3234,5.9,matNSM+'Ge/basic.html',matNSM+'SiGe/thermal.html');
matModels.set('Ge.bulk',{read:()=>({}),form:()=>'',calc:()=>siGePoint(1,1,0),show:showSiGe});
materialTemplate('SiGe.bulk','SiGe','diamond alloy',3.8,0,'ρ = M(x) / Vₘ(x) · Si, Ge · NSM','300 K only');
matModels.set('SiGe.bulk',{
  read:p=>matParams(p,{x:.3,R:.5,b:0},{x:[0,1],R:[0,1],b:[-2,2]}),
  form:p=>matField('x',tr('alloyGe'),p.x)+matField('R',tr('alloyR'),p.R)+matField('b',tr('alloyB'),p.b),
  derive:({x})=>{
    const M=interpolateMat(atomicMass.Si,atomicMass.Ge,x);
    const V=interpolateMat(atomicMass.Si/2.329,atomicMass.Ge/5.3234,x);
    return {rho:M/V,molar_g_mol:M,composition:{Si:1-x,Ge:x}};
  },
  calc:p=>siGePoint(p.x,p.R,p.b),show:showSiGe
});
