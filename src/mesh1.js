'use strict';
Object.assign(strings,{
  stepOx:'Шаг SiO₂, нм|SiO₂ step, nm|SiO₂ 步长，nm',stepSi:'Шаг Si, нм|Si step, nm|Si 步长，nm',
  refineFactor:'Сгущение у границы|Interface refinement|界面加密',stepBound:'Предел отношения шагов|Adjacent step ratio limit|相邻步长比上限',
  nearPeak:'Сгущать у экстремумов|Refine extrema|极值加密',thinFlat:'Объединять плато|Coarsen plateaus|合并平坦区',
  transferDose:'Перенос дозы|Dose transfer|剂量转移',cellError:'Погрешность в ячейке|Cell error|单元误差',
  meshHint:'Новая сетка хранит средние концентрации по ячейкам. Доза вычисляется интегрированием кусочно-линейного входа раздельно в SiO₂ и Si. Ошибка — средний модуль отклонения от этого входа внутри ячейки. Сравнение сеток не заменяет повторного решения диффузии. Предел оригинального решателя — 400 узлов.|The new mesh stores cell averages. Dose integrates the piecewise linear input separately in SiO₂ and Si. Error is the mean absolute deviation within a cell. Grid comparison does not re-solve diffusion. Original solver limit is 400 nodes.|新网格存储单元平均浓度。剂量分别在 SiO₂ 和 Si 中按分段线性输入积分。误差是单元内平均绝对偏差。网格比较不会重新求解扩散。原始求解器上限为 400 个节点。',
 meshLimit:'Проверьте параметры. До 30 000 ячеек в каждой сетке.|Check settings. Up to 30,000 cells per grid.|请检查参数。每个网格最多 30000 个单元。'
});
// Exact cell integrals of a piecewise linear profile, with no segment
// bridging the oxide segregation jump. Concentration in cm^-3, x in μm.
function meshSource(r,c){
  const si={x:r.x.slice(r.no),y:c.y.slice(r.no)};
  const ox={x:[0,...r.x.slice(0,r.no),r.ox],y:[c.y[0],...c.y.slice(0,r.no),c.boundary]};
  return r.ox>0?[ox,si]:[si];
}
function conservativeGrid(parts,settings,scale){
  const {stepOx,stepSi,ratio,refine,peaks,plateau}=settings;
  if(!(stepOx>0&&stepSi>0&&ratio>=2&&ratio<=10&&refine>=1&&refine<=100))throw Error('meshLimit');
  const zones=[],cells=[];
  let initial=0,transferred=0,absolute=0;
  for(const [part,s] of parts.entries()){
    const {x,y}=s,si=part===parts.length-1;
    const n=Math.max(1,Math.ceil((x.at(-1)-x[0])/((si?stepSi:stepOx)*scale)));
    if(n>30000)throw Error('meshLimit');
    const edit=new Set([x[0],x.at(-1)]);
    for(let i=1;i<n;i++){
      const p=i/n,r=refine===1?p:Math.expm1(p*Math.log(refine))/(refine-1);
      edit.add(si?x[0]+r*(x.at(-1)-x[0]):x.at(-1)-r*(x.at(-1)-x[0]));
    }
    for(let i=1;i<x.length;i++){
      initial+=(x[i]-x[i-1])*(y[i]+y[i-1])/2;
      if(peaks&&i<x.length-1&&(y[i]-y[i-1])*(y[i+1]-y[i])<0){
        edit.add(x[i]);edit.add((x[i-1]+x[i])/2);edit.add((x[i]+x[i+1])/2);
      }
    }
    const sorted=[...edit].sort((a,b)=>a-b),boundaries=[x[0]];
    for(let i=1;i<sorted.length-1;i++){
      const a=sorted[i],b=sorted[i+1];
      if(a-boundaries.at(-1)<1e-12||x.at(-1)-a<1e-12)continue;
      if(plateau){
        const j=cellIndex(x,boundaries.at(-1)),k=cellIndex(x,b);
        if(j>=0&&k>=0&&y.slice(j,k+2).every(q=>q===y[j]))continue;
      }
      boundaries.push(a);
    }
    boundaries.push(x.at(-1));
    for(let i=1;i<boundaries.length;i++)zones.push({a:boundaries[i-1],b:boundaries[i],part,material:si?'Si':'SiO₂'});
  }
  // Split the larger of two adjacent cells until both ratios satisfy the bound.
  for(let i=1;i<zones.length;){
    if(zones.length>30000)throw Error('meshLimit');
    const p=zones[i-1],q=zones[i],a=p.b-p.a,b=q.b-q.a;
    if(Math.max(a,b)<=Math.min(a,b)*ratio*(1+1e-9)){i++;continue}
    const j=a>b?i-1:i,cell=zones[j],mid=(cell.a+cell.b)/2;
    if(mid===cell.a||mid===cell.b)throw Error('meshLimit');
    zones.splice(j,1,{...cell,b:mid},{...cell,a:mid});i=Math.max(1,j);
  }
  for(const cell of zones){
    const {a,b}=cell,{x,y}=parts[cell.part],segments=[];
    let integral=0;
    for(let j=cellIndex(x,a);j>=0&&j<x.length-1&&x[j]<b;j++){
      const l=Math.max(a,x[j]),r=Math.min(b,x[j+1]),slope=(y[j+1]-y[j])/(x[j+1]-x[j]);
      const u=y[j]+(l-x[j])*slope,v=y[j]+(r-x[j])*slope;
      integral+=(r-l)*(u+v)/2;segments.push([r-l,u,v]);
    }
    const average=integral/(b-a);
    let deviation=0;
    for(const [d,u,v] of segments){
      const left=u-average,right=v-average;
      deviation+=d*(left*right<0?(left*left+right*right)/Math.abs(left-right):Math.abs(left)+Math.abs(right))/2;
    }
    absolute+=deviation;transferred+=integral;
    cells.push({...cell,average,error:deviation/(b-a)});
  }
  return {scale,cells,initial:initial*1e-4,dose:transferred*1e-4,L1:absolute/(Math.abs(initial)||1)};
}
$('meshOne').onclick=()=>{
  const r=current;if(!r)return;
  dialog(tr('meshOne'),'<div id="meshLab" class="scienceLab"><div class="measureTools"><select id="meshElement">'+r.curves.map((c,i)=>opt(i,c.symbol)).join('')+'</select>'+
    Object.entries({stepOx:.25,stepSi:5,refineFactor:2,stepBound:2}).map(([k,v])=>'<label>'+tr(k)+'<input type="number" id="'+k+'" value="'+v+'" step="any"></label>').join('')+checkBox('nearPeak',tr('nearPeak'),true)+checkBox('thinFlat',tr('thinFlat'),false)+'</div>'+
    '<small>'+tr('meshHint')+'</small><div id="meshResult"></div><div id="meshPlot"></div><div class="measureTools"><select id="meshScale">'+[2,1,.5].map((v,i)=>opt(i,'Δx × '+v)).join('')+'</select><button id="meshCSV">CSV ↓</button></div></div>');
  let grids;
  function update(){
    try{
      const parts=meshSource(r,r.curves[+$('meshElement').value]);
      const settings={stepOx:+$('stepOx').value/1000,stepSi:+$('stepSi').value/1000,ratio:+$('stepBound').value,refine:+$('refineFactor').value,peaks:$('nearPeak').checked,plateau:$('thinFlat').checked};
      grids=[2,1,.5].map(s=>conservativeGrid(parts,settings,s));
      $('meshResult').innerHTML='<p>Q₀ = '+fmt(grids[0].initial,9)+' cm⁻²</p><div style="overflow:auto"><table><thead><tr><th>Δx</th><th>N</th><th>Q [cm⁻²]</th><th>ΔQ/Q₀</th><th>L₁</th></tr></thead><tbody>'+grids.map(g=>'<tr><td>× '+g.scale+'</td><td>'+g.cells.length+'</td><td>'+fmt(g.dose,9)+'</td><td>'+exp((g.dose-g.initial)/(g.initial||1))+'</td><td>'+exp(g.L1)+'</td></tr>').join('')+'</tbody></table></div>';
      $('meshCSV').disabled=false;graph();
    }catch{$('meshCSV').disabled=true;$('meshResult').textContent=tr('meshLimit');$('meshPlot').replaceChildren()}
  }
  function graph(){
    if($('meshCSV').disabled)return;
    const g=grids[+$('meshScale').value],X=v=>65+650*v/g.cells.at(-1).b;
    const peak=Math.max(0,...g.cells.map(c=>c.error));
    const path=g.cells.map(c=>'M'+X(c.a).toFixed(3)+' 150V'+(150-115*c.error/(peak||1)).toFixed(3)+'H'+X(c.b).toFixed(3)+'V150Z').join('');
    $('meshPlot').innerHTML='<svg viewBox="0 0 740 185" width="100%"><text x="65" y="20">'+tr('cellError')+' · max '+exp(peak)+' cm⁻³</text><path fill="#2a93ab" stroke="#237989" stroke-width=".5" d="'+path+'"/><path stroke="#e56a2c" d="M'+X(r.ox)+' 30V150"/><text x="65" y="174">0</text><text x="555" y="174">'+fmt(g.cells.at(-1).b,6)+' µm</text></svg>';
  }
  $('meshScale').value=1;
  $('meshLab').onchange=e=>e.target.id==='meshScale'?graph():update();
  $('meshCSV').onclick=()=>download('cells.csv','material,left_um,right_um,average_cm-3,error_cm-3\n'+grids[+$('meshScale').value].cells.map(c=>[c.material,c.a,c.b,c.average,c.error].join(',')).join('\n'),'text/csv');
  update();
};
