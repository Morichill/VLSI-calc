'use strict';
const ionOptions=implantIons.map(k=>[k,k]);
function rangeAt(rows,e){
  const lo=rows[0][0],hi=rows.at(-1)[0];
  labCheck(e>=lo&&e<=hi,'E ∉ ['+lo+', '+hi+'] keV');
  const i=rows.findIndex(r=>r[0]>=e);
  if(rows[i][0]===e)return rows[i].slice(1);
  const a=rows[i-1],b=rows[i],u=(e-a[0])/(b[0]-a[0]);
  return a.slice(1).map((q,j)=>q+u*(b[j+1]-q));
}
const rangesSheet={
 name:'ranges',implant:true,title:'Пробеги|Ranges|射程',
 hint:'IMPPAR · узлы и дополнительные точки Win386. Между строками только линейная оценка. Для сравнения вставьте столбцы E (кэВ), Rp, σz, σ⊥ (мкм) по возрастанию E без заголовка. σ⊥ = b·σz — пользовательская оценка. Rp не задаёт максимум итогового профиля.|IMPPAR · Win386 nodes and extra samples. Linear estimates between rows only. Compare with E (keV), Rp, σz, σ⊥ (µm), increasing E, no header. σ⊥ = b·σz is a user estimate. Rp does not specify the final peak.|IMPPAR · Win386 节点及附加点。行间仅为线性估算。输入按能量递增的 E (keV)、Rp、σz、σ⊥ (µm)，无表头。σ⊥ = b·σz 为用户估计。Rp 并非最终峰位。',
 fields:[['ion','Ion',ionOptions],['E','E, keV',80,1,7100],['dose','D, cm⁻²',1e15,1,1e22],['medium','Rp',[['1','Si'],['0','SiO₂'],['2','AM']]],['b','b',.65,0,10],['d','d, µm',.1,1e-6,100],
 ['data','E, Rp, σz, σ⊥','']],file:'data',
 run({ion,E,medium,b,d,data,dose}){
   const source=legacyReference('impGrid')[ion],values=rangeAt(source,E);
   const sets=['SiO₂','Si','AM'].map((medium,i)=>{
     const [Rp,sigma,skew,kurt]=values.slice(4*i,4*i+4);
     return {medium,Rp,sigma,skew,kurt,lateral:b*sigma,ratio:Rp/d};
   });
   const current=sets[+medium],tab=labNumericLines(data,4);
   let comparison=null;
   if(tab.length){
     labCheck(tab.length>1&&tab.every(([e,r,s,l],i)=>e>0&&(!i||e>tab[i-1][0])&&r>=0&&s>0&&l>=0));
     const [Rp,sigma,lateral]=rangeAt(tab,E);
     comparison={Rp,sigma,lateral,deltaR:Rp-current.Rp,deltaZ:sigma-current.sigma,deltaT:lateral-current.lateral};
   }
   const rows=source.map(([keV,...v])=>({keV,ox_um:v[0],Si_um:v[4],AM_um:v[8],R_um:v[4*medium],sigmaZ_um:v[4*medium+1],sigmaT_um:b*v[4*medium+1],skew:v[4*medium+2],kurt:v[4*medium+3]}));
   const baseDose=Math.fround(E)>=1000?null:legacyReference('amorphDoses')[ion];
   const ratio=baseDose===null?5:Math.fround(100*dose/(dose+baseDose));
   return {baseDose,ratio,exact:source.some(x=>x[0]===E),sets,rows,comparison,tab};
 },
 view({exact,sets,rows,comparison:q,input,baseDose,ratio}){
   return '<strong>'+esc(input.ion)+' · '+input.E+' keV · '+(exact?'IMPPAR':labText('Интерполяция|Interpolated|插值'))+'</strong>'+
   labMetrics({"AMOIMP · AM-DOSE, cm⁻²":baseDose,"AMD/D, %":ratio})+
   sets.map(r=>labMetrics({[r.medium+' · Rp, µm']:r.Rp,'σz, µm':r.sigma,'σ⊥, µm':r.lateral,'γ₁':r.skew,'β₂':r.kurt,'Rp/d':r.ratio})).join('')+
   (q?labMetrics({'Rp (file), µm':q.Rp,'ΔRp, µm':q.deltaR,'Δσz, µm':q.deltaZ,'Δσ⊥, µm':q.deltaT}):'')+
   labPlot(rows,'keV',[['ox_um','SiO₂'],['Si_um','Si'],['AM_um','AM']],'E, keV','Rp, µm',input.E)+
   '<table><thead><tr><th>keV</th><th>Rp, µm</th><th>σz, µm</th><th>σ⊥, µm</th><th>γ₁</th><th>β₂</th></tr></thead><tbody>'+
   rows.map(r=>'<tr>'+[r.keV,r.R_um,r.sigmaZ_um,r.sigmaT_um,r.skew,r.kurt].map(v=>'<td>'+labNumber(v,6)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
 }
};
