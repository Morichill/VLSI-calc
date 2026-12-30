'use strict';

function nonuniformDoseMap(r,iz){
 const t=labText,{x,y}=r.edgesUm;
 const [nx,ny]=r.shape;
 const width=x.at(-1)-x[0],height=y.at(-1)-y[0];
 const scale=Math.min(560/width,300/height),W=width*scale,H=height*scale;
 const px=value=>56+(value-x[0])*scale,py=value=>20+(y.at(-1)-value)*scale;
 const rows=r.rows.slice(iz*nx*ny,(iz+1)*nx*ny);
 const maxDose=Math.max(...r.rows.map(row=>row.doseGy));
 const maxContribution=Math.max(...r.rows.map(row=>Math.abs(row.responseContribution)));
 const doseUnit='Gy('+r.units.absorber+')',unit=r.units.response;
 const label=t('Доза и вклад в отклик по слою|Dose and response contribution by slice|分层剂量与响应分量');
 let cells='',markers='';
 for(const row of rows){
  const {ix,iy,doseGy,responseContribution,overlapUm3}=row;
  const left=px(x[ix]),right=px(x[ix+1]),top=py(y[iy+1]),bottom=py(y[iy]);
  const w=right-left,h=bottom-top;
  const opacity=maxDose?doseGy/maxDose:0;
  const details=doseUnit+' '+labNumber(doseGy)+' · µm³ '+labNumber(overlapUm3)+' · Δ '+labNumber(responseContribution)+' '+unit;
  const color='hsl(208, '+(42+36*opacity)+'%, '+(98-63*opacity)+'%)';
  cells+='<rect x="'+left+'" y="'+top+'" width="'+w+'" height="'+h+'" fill="'+color+'" stroke="#8da7bd" stroke-width=".4"'+
   ' data-ix="'+ix+'" data-iy="'+iy+'" data-dose="'+doseGy+'" data-volume="'+overlapUm3+'"><title>'+esc(details)+'</title></rect>';
  if(overlapUm3>0){
   const relative=maxContribution?Math.sqrt(Math.abs(responseContribution)/maxContribution):0;
   const radius=Math.min(w,h)*(.13+.3*relative);
   const shiftColor=responseContribution<0?'#00695c':responseContribution>0?'#c35220':'#64748b';
   markers+='<circle cx="'+((left+right)/2)+'" cy="'+((top+bottom)/2)+'" r="'+radius+'" fill="'+shiftColor+
    '" stroke="white" stroke-width="1.3" data-ix="'+ix+'" data-iy="'+iy+'" data-contribution="'+responseContribution+
    '"><title>'+esc(details)+'</title></circle>';
  }
 }
 const svg='<svg id="nonuniformDoseGrid" role="img" aria-label="'+esc(label)+'" viewBox="0 0 '+(W+100)+' '+(H+63)+
  '" width="100%" style="max-height:370px;color:inherit;font-size:12px;display:block">'+cells+markers+
  '<text x="'+px(x[0])+'" y="'+(20+H+15)+'" fill="currentColor">'+labNumber(x[0])+'</text>'+
  '<text x="'+px(x.at(-1))+'" y="'+(20+H+15)+'" text-anchor="end" fill="currentColor">'+labNumber(x.at(-1))+'</text>'+
  '<text x="'+(56+W/2)+'" y="'+(20+H+33)+'" text-anchor="middle" fill="currentColor">x · µm</text>'+
  '<text x="2" y="13" fill="currentColor">y · µm</text>'+
  '<text x="50" y="24" text-anchor="end" fill="currentColor">'+labNumber(y.at(-1))+'</text>'+
  '<text x="50" y="'+(20+H)+'" text-anchor="end" fill="currentColor">'+labNumber(y[0])+'</text></svg>';
 const legend=t('Синий фон · доза|Blue background · dose|蓝色背景 · 剂量')+' 0 … '+labNumber(maxDose)+' '+doseUnit+
  ' · '+t('Круг · вклад в средний отклик|Circle · contribution to mean response|圆点 · 对平均响应的贡献')+
  ' (±'+labNumber(maxContribution)+' '+unit+') · '+t('оранжевый +, зелёный −|orange +, green −|橙色 +，绿色 −');
 const layer=r.layers[iz];
 return svg+'<small>'+esc(legend)+'</small>'+labMetrics({
  'z · µm':labNumber(layer.zMinUm)+' … '+labNumber(layer.zMaxUm),
  [t('Объём в слое · мкм³|Volume in slice · µm³|层内体积 · µm³')]:layer.overlapUm3,
  [t('Средняя доза слоя|Slice mean dose|层平均剂量')+' · '+doseUnit]:layer.meanDoseGy,
  [t('Вклад слоя|Slice contribution|分层贡献')+' · '+unit]:layer.responseContribution
 });
}

radSheets.push({
 name:'nonuniformDose',rad:true,
 title:'Расчёт отклика на неоднородное облучение|Response to nonuniform irradiation|非均匀辐照响应',
 hint:'Задайте воксельную карту поглощённой дозы, размеры и углы поворота чувствительного объёма и локальный закон отклика.|Enter a voxel map of absorbed dose, dimensions and rotation of the sensitive volume, and the local response law.|输入吸收剂量体素图、敏感体积尺寸与旋转角度，以及局部响应定律。',
 fields:[['spec','Карта и объём · JSON|Map and volume · JSON|分布与体积 · JSON',/*NONUNIFORM_DOSE_EXAMPLE*/'']],
 file:'spec',
 run:({spec})=>({...solveNonuniformDose(spec),input:undefined}),
 view(r){
  const t=labText,{source,response,sensitive}=r.conditions,{summary}=r;
  const dose=r.units.dose+'('+r.units.absorber+')',unit=r.units.response;
  const peak=r.layers.reduce((a,b)=>a.overlapUm3>=b.overlapUm3?a:b);
  const options=r.layers.map(layer=>'<option value="'+layer.iz+'"'+(layer.iz===peak.iz?' selected':'')+'>'+
   labNumber(layer.zMinUm)+' … '+labNumber(layer.zMaxUm)+' µm</option>').join('');
  return '<div id="nonuniformDoseSummary" data-dose="'+summary.meanDoseGy+'" data-response="'+summary.meanResponse+
   '" data-volume="'+r.sensitive.coveredUm3+'">'+labMetrics({
    [t('Источник|Source|来源')]:source.id+' · '+source.revision,
    [t('Объём|Volume|体积')]:sensitive.id,
    [t('Величина|Quantity|物理量')]:response.id,
    [t('Чувствительный объём · мкм³|Sensitive volume · µm³|敏感体积 · µm³')]:r.sensitive.volumeUm3,
    [t('Объёмное среднее дозы|Volume mean dose|体积平均剂量')+' · '+dose]:summary.meanDoseGy,
    [t('Объёмное среднее отклика|Volume mean response|体积平均响应')+' · '+unit]:summary.meanResponse,
    [t('Отклик при средней дозе|Response at mean dose|平均剂量下的响应')+' · '+unit]:summary.responseAtMeanDose
   })+'</div><label>'+t('Слой карты|Map slice|分层')+' <select id="nonuniformDoseSlice">'+options+'</select></label>'+
   '<div id="nonuniformDoseMap"></div><button id="nonuniformDoseInputs">'+
   t('Карта и условия JSON|Map and conditions JSON|分布与条件 JSON')+' ↓</button>';
 },
 mount(r){
  const select=$('nonuniformDoseSlice');
  const paint=()=>$('nonuniformDoseMap').innerHTML=nonuniformDoseMap(r,+select.value);
  select.oninput=event=>{event.stopPropagation();paint()};
  paint();
  $('nonuniformDoseInputs').onclick=()=>download('nonuniform-dose-conditions.json',JSON.stringify(r.conditions),'application/json');
 }
});
