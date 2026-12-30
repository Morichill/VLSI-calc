'use strict';

const interlayerMapViews={
 sensitivity:'Чувствительность к положению|Sensitivity to defect location|缺陷位置灵敏度',
 upperStressMPa:'Напряжение верхней поверхности · МПа|Upper surface stress · MPa|上表面应力 · MPa',
 coverage:'Маска расслоения|Delamination mask|分层掩膜'
};

function interlayerMap(result,key){
 const t=labText,{domain,defect,indicators}=result.conditions;
 const [width,height]=domain.sizeUm,[dx,dy]=result.mask.cellSizeUm;
 const title=t(interlayerMapViews[key]);
 const scale=Math.min(560/width,328/height);
 const W=width*scale,H=height*scale;
 const x=value=>44+value*scale,y=value=>19+H-value*scale;
 const box=(left,top,w,h)=>' x="'+x(left)+'" y="'+y(top)+'" width="'+w*scale+'" height="'+h*scale+'"';
 const signed=key==='upperStressMPa';
 const max={sensitivity:result.maxSensitivity,upperStressMPa:result.peaks.upperStressMPa,coverage:1}[key];
 const color=value=>{
  if(value===null)return '#e5e7eb';
  const amount=max?Math.min(1,Math.abs(value)/max):0;
  const hue=signed?(value<0?215:12):176;
  return 'hsl('+hue+', '+(amount?62:0)+'%, '+(98-60*amount)+'%)';
 };
 const grid=result.rows.map(row=>{
  const value=row[key],caption='x '+labNumber(row.xUm)+' · y '+labNumber(row.yUm)+' · '+(value===null?'—':labNumber(value));
  return '<rect'+box(row.col*dx,(row.row+1)*dy,dx,dy)+' fill="'+color(value)+'" data-col="'+row.col+
   '" data-row="'+row.row+'" data-value="'+(value??'')+'"><title>'+esc(caption)+'</title></rect>';
 }).join('');
 const defectBox=interlayerRect(defect.centerUm,[defect.spanUm,defect.frontLengthUm]);
 const outline='<rect'+box(defectBox.left,defectBox.top,defect.spanUm,defect.frontLengthUm)+
  ' fill="none" stroke="#234660" stroke-width="1.5" stroke-dasharray="5 3" pointer-events="none"/>';
 const probes=indicators.map(({id,centerUm:[a,b]})=>
  '<circle cx="'+x(a)+'" cy="'+y(b)+'" r="3" stroke="#102a43" fill="#fff"><title>'+esc(id)+'</title></circle>').join('');
 const low=signed?-(max||0):0;
 const legend=key==='sensitivity'?t('Серый · центр вне допустимой области|Grey · invalid center position|灰色 · 中心位置超出范围'):'';
 return '<svg id="interlayerGrid" role="img" aria-label="'+esc(title)+'" viewBox="0 0 '+(W+100)+' '+(H+55)+
  '" width="100%" style="max-height:380px;color:inherit;font-size:12px;display:block">'+grid+outline+probes+
  '<rect'+box(0,height,width,height)+' fill="none" stroke="#65758b" pointer-events="none"/>'+
  '<text x="'+x(width/2)+'" y="'+(y(0)+31)+'" text-anchor="middle" fill="currentColor">x · µm</text>'+
  '<text x="2" y="13" fill="currentColor">y · µm</text>'+
  '<text x="'+x(0)+'" y="'+(y(0)+15)+'" fill="currentColor">0</text>'+
  '<text x="'+x(width)+'" y="'+(y(0)+15)+'" text-anchor="end" fill="currentColor">'+labNumber(width)+'</text>'+
  '<text x="39" y="'+(y(height)+4)+'" text-anchor="end" fill="currentColor">'+labNumber(height)+'</text></svg>'+
  '<small>'+esc(t('Шкала|Scale|标尺'))+' '+labNumber(low)+' … '+(max===null?'—':labNumber(max))+' · '+
  esc(t('Пунктир · дефект, точки · датчики|Dashed · defect, dots · sensors|虚线 · 缺陷，圆点 · 传感器'))+
  (legend?' · '+esc(legend):'')+'</small>';
}

researchLab({
 name:'interlayerDefects',title:'Контроль межслойных дефектов|Interlayer defect inspection|层间缺陷检测',
 hint:'Задайте геометрию расслоения, два материала, давление и площадки измерения перемещений или деформации.|Enter the delamination geometry, two materials, pressure and measurement footprints for displacement or strain.|输入分层几何、两种材料、压力以及位移或应变测量区域。',
 fields:[['spec','Дефект и датчики · JSON|Defect and sensors · JSON|缺陷与传感器 · JSON',/*INTERLAYER_DEFECTS_EXAMPLE*/'']],
 file:'spec',
 run:({spec})=>({...solveInterlayerDefects(spec),input:undefined}),
 view(r){
  const t=labText;
  const labels={
   'surface-displacement':'Перемещение · нм|Displacement · nm|位移 · nm',
   'surface-strain-x':'Деформация x · µε|X strain · µε|x 向应变 · µε'
  };
  const observations=r.sensors.map(sensor=>({
   [t('Датчик|Sensor|传感器')]:sensor.id,[t('Величина|Quantity|物理量')]:t(labels[sensor.kind]),
   [t('Расчёт|Predicted|预测')]:sensor.predicted,[t('Измерено|Observed|观测')]:sensor.observed,
   'σ':sensor.sigma,[t('Остаток|Residual|残差')+' / σ']:sensor.residualSigma
  }));
  const options=Object.entries(interlayerMapViews).map(([id,label])=>opt(id,t(label))).join('');
  const noLoad=r.conditions.load.pressureMPa===0?'<p role="status">'+t(
   'Давление равно нулю. Напряжения и расчётные сигналы равны нулю.|Pressure is zero. Stress and predicted signals are zero.|压力为零，应力及预测信号均为零。')+'</p>':'';
  const noPositions=r.maxSensitivity===null?'<p role="status">'+t(
   'На сетке нет допустимых центров дефекта. Уточните сетку или размеры.|No admissible defect centers on the grid. Adjust the grid or dimensions.|网格中没有可用的缺陷中心。请调整网格或尺寸。')+'</p>':'';
  return '<div id="interlayerSummary" data-stress="'+r.peaks.upperStressMPa+'" data-opening="'+r.peaks.openingNm+'">'+labMetrics({
   [t('Раскрытие · нм|Opening · nm|张开量 · nm')]:r.peaks.openingNm,
   [t('Перемещение верхнего слоя · нм|Upper layer displacement · nm|上层位移 · nm')]:r.peaks.upperDeflectionNm,
   [t('Давление · МПа|Pressure · MPa|压力 · MPa')]:r.conditions.load.pressureMPa,
   [t('Высота границы · мкм|Interface elevation · µm|界面高度 · µm')]:r.boundaries.interfaceZUm,
   [t('Макс. напряжение сверху · МПа|Peak upper-layer stress · MPa|上层最大应力 · MPa')]:r.peaks.upperStressMPa,
   [t('Макс. напряжение снизу · МПа|Peak lower-layer stress · MPa|下层最大应力 · MPa')]:r.peaks.lowerStressMPa,
   [t('СКО остатков / σ|Residual RMS / σ|残差均方根 / σ')]:r.residualRms
  })+'</div>'+noLoad+noPositions+'<label>'+t('Карта|Map|图层')+' <select id="interlayerMapSelect">'+options+'</select></label>'+
   '<div id="interlayerMap"></div><div id="interlayerSensorTable">'+rsTable(observations,observations.length)+'</div>'+
   '<button id="interlayerMaskSave">'+t('Маска контроля JSON|Inspection mask JSON|检测掩膜 JSON')+' ↓</button> '+
   '<button id="interlayerInputsSave">'+t('Исходные данные JSON|Inputs JSON|输入 JSON')+' ↓</button>';
 },
 mount(r){
  const select=$('interlayerMapSelect');
  const draw=()=>{$('interlayerMap').innerHTML=interlayerMap(r,select.value)};
  select.oninput=event=>{event.stopPropagation();draw()};
  draw();
  $('interlayerMaskSave').onclick=()=>download('interlayer-inspection-mask.json',JSON.stringify(r.mask),'application/json');
  $('interlayerInputsSave').onclick=()=>download('interlayer-defect-inputs.json',JSON.stringify(r.conditions),'application/json');
 }
});
