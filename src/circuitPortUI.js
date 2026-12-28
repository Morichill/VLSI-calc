'use strict';

function circuitPortSmith({rows}){
 const t=labText,center=138;
 const extent=Math.max(1,...rows.flatMap(r=>[Math.hypot(r.S11Re,r.S11Im),Math.hypot(r.S22Re,r.S22Im)]));
 const radius=114/extent;
 const circle=(x,y,r,style)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" '+style+'/>';
 const gridStyle='fill="none" stroke="#88a3b8" stroke-opacity=".55"';
 const resistance=[.2,.5,1,2,5].map(r=>circle(center+radius*r/(1+r),center,radius/(1+r),gridStyle)).join('');
 const reactance=[.5,1,2,5].flatMap(x=>[-x,x]).map(x=>circle(center+radius,center-radius/x,radius/Math.abs(x),gridStyle)).join('');
 const trace=(key,color)=>{
  const points=rows.map(r=>[(center+radius*r[key+'Re']).toFixed(3),(center-radius*r[key+'Im']).toFixed(3)]);
  const line='<polyline fill="none" stroke="'+color+'" stroke-width="2" points="'+points.map(p=>p.join(',')).join(' ')+'"/>';
  return line+points.map(([x,y],i)=>'<circle cx="'+x+'" cy="'+y+'" r="2.7" fill="'+color+'"><title>'+
   key+' · '+esc(labNumber(rows[i].frequencyHz))+' Hz</title></circle>').join('');
 };
 return '<div id="circuitPortSmith"><h4>'+t('Диаграмма Смита|Smith chart|史密斯圆图')+'</h4>'+
  '<svg role="img" aria-label="'+t('Отражения S11 и S22|S11 and S22 reflections|S11 与 S22 反射')+'" viewBox="0 0 276 276" width="100%" style="max-height:300px">'+
  '<clipPath id="circuitUnitCircle">'+circle(center,center,radius,'')+'</clipPath>'+
  circle(center,center,radius,gridStyle)+'<g clip-path="url(#circuitUnitCircle)">'+resistance+reactance+
  '<path d="M0 138H276" stroke="#88a3b8"/></g>'+trace('S11',labColors[0])+trace('S22',labColors[2])+'</svg>'+
  '<div><span style="color:'+labColors[0]+'">● S₁₁</span> · <span style="color:'+labColors[2]+'">● S₂₂</span></div></div>';
}

researchLab({
 name:'circuitPort',title:'Порт схемного сопряжения|Circuit coupling port|电路耦合端口',
 hint:'Привязка двухпорта к общей опорной плоскости и импедансам экспорта.|Translate a two-port to a common reference plane and export impedances.|将双端口变换到公共参考平面和导出阻抗。',
 fields:[['spec','Порты и S-параметры · JSON|Ports and S parameters · JSON|端口与 S 参数 · JSON',/*CIRCUIT_PORT_EXAMPLE*/'']],
 file:'spec',
 run:({spec})=>solveCircuitPort(spec),
 view(result){
  const {ports,reciprocityError,limits,rows}=result,t=labText;
  const status=limits.nonreciprocal?t('Нарушена взаимность|Nonreciprocal|非互易'):t('Взаимный двухпорт|Reciprocal two-port|互易双端口');
  const reflection=limits.outsideCircle?t('Отражение вне единичного круга|Reflection outside unit circle|反射超出单位圆'):
   t('Отражение в единичном круге|Reflection within unit circle|反射位于单位圆内');
  return '<div id="circuitPortSummary">'+labMetrics({
   [t('Опорные импедансы|Reference impedances|参考阻抗')]:ports.map(p=>labNumber(p.targetOhm)+' Ω').join(' / '),
   [t('Невязка взаимности|Reciprocity residual|互易偏差')]:reciprocityError
  })+'</div><p id="circuitPortFlags">'+t('Частота · Гц|Frequency · Hz|频率 · Hz')+' · '+
   t('Плоскость · м|Plane · m|平面 · m')+' · '+t('S безразмерны|S dimensionless|S 无量纲')+' · '+status+' · '+reflection+
   '</p><button id="circuitPortTouchstone">Touchstone ↓</button>'+circuitPortSmith(result)+rsTable(rows,10);
 },
 mount(result){
  $('circuitPortTouchstone').onclick=()=>download('circuit-port.ts',circuitPortTouchstone(result));
 }
});
