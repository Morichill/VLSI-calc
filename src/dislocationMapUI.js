'use strict';

researchLab({
 name:'dislocationMap',title:'Плотность дислокаций по картам|Dislocation density from maps|缺陷图位错密度',
 hint:'Выровненные кадры, маска наблюдения и порог яркости.|Aligned tiles, observation mask and intensity threshold.|对齐图块、观测掩膜和亮度阈值。',
 fields:[['spec','Кадры и параметры · JSON|Tiles and settings · JSON|图块与参数 · JSON',/*DISLOCATION_MAP_EXAMPLE*/'']],
 file:'spec',
 run({spec}){
  try{return solveDislocationMap(spec)}
  catch(e){
   if(e.message!=='mask.empty')throw e;
   throw new RangeError('Маска не содержит наблюдаемой площади.|The mask contains no observed area.|掩膜中没有观测区域。');
  }
 },
 view(r){
  const t=labText,max=Math.max(1,...r.heat.map(b=>b.densityPerCm2));
  const svg=(id,label,body)=>'<svg id="'+id+'" role="img" aria-label="'+esc(label)+
   '" viewBox="0 0 '+r.width+' '+r.height+'" style="max-width:440px;width:100%;height:auto">'+body+'</svg>';
  const mask=r.observedMask.map((row,y)=>[...row.matchAll(/1+/g)].map(m=>
   'M'+m.index+' '+y+'h'+m[0].length+'v1h-'+m[0].length+'z').join('')).join('');
  const outlines=svg('dislocationContours',t('Контуры объектов|Object contours|对象轮廓'),
   '<path fill="#dbe4eb" d="'+mask+'"/>'+r.contours.map(c=>'<path data-object="'+c.id+
   '" d="'+c.path+'" fill="none" stroke="#07595c" stroke-width=".15"><title>#'+c.id+'</title></path>').join(''));
  const heat=svg('dislocationHeat',t('Плотность по ячейкам|Density by bin|分箱密度'),
   '<defs><clipPath id="dislocationHeatMask"><path d="'+mask+'"/></clipPath></defs><g clip-path="url(#dislocationHeatMask)">'+
   r.heat.map(b=>'<rect x="'+b.x+'" y="'+b.y+'" width="'+b.width+'" height="'+b.height+
   '" fill="#07595c" fill-opacity="'+(.09+.91*b.densityPerCm2/max)+'"><title>'+
   labNumber(b.densityPerCm2)+' cm⁻²</title></rect>').join('')+'</g>');
  return '<div id="dislocationMapSummary">'+labMetrics({
   [t('Объекты|Objects|对象')]:r.rows.length,[t('Площадь|Area|面积')+' · µm²']:r.areaUm2,
   [t('Плотность|Density|密度')+' · cm⁻²']:r.densityPerCm2
  })+'</div><div style="display:flex;flex-wrap:wrap;gap:12px">'+outlines+heat+'</div>'+rsTable(r.rows);
 }
});
