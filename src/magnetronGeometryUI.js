'use strict';

coatingLab({
 name:'magnetronGeometry',title:'Магнетрон · геометрическое затенение|Magnetron geometric shadowing|磁控溅射几何阴影',
 hint:'Прямолинейные лучи от плоской мишени. Покрытие нормировано на толщину на открытой плоскости в центре.|Straight rays from a planar target. Coverage is relative to an unobstructed plane at the center.|平面靶的直线射线。覆盖率以中心无遮挡平面厚度归一化。',
 fields:[['spec','Мишень и подложка · JSON|Target and substrate · JSON|靶材与衬底 · JSON',/*MAGNETRON_EXAMPLE*/'']],
 file:'spec',
 setup(){
  $('sheetResult').insertAdjacentHTML('beforebegin','<p id="magnetronPending" role="status"></p>');
  const pending=$('magnetronPending');
  $('sheetRoot').addEventListener('input',()=>{
   pending.textContent=labText('Запустите расчёт для новых входных данных.|Run the calculation for the new inputs.|请计算新的输入。');
  });
 },
 run({spec}){
  try{
   const report=solveMagnetronGeometry(spec);
   return {...report,rows:report.surfaces.horizontal};
  }catch(e){throw new RangeError(e.message)}
 },
 view(r){
  const t=labText,n=r.conditions.grid;
  const labels={horizontal:t('Толщина в плане, нм · оси x, y|Plan thickness, nm · axes x, y|俯视厚度，nm · x, y'),
   left:t('Покрытие слева · глубина, y|Left wall coverage · depth, y|左壁覆盖率 · 深度，y'),
   right:t('Покрытие справа · глубина, y|Right wall coverage · depth, y|右壁覆盖率 · 深度，y')};
  const entries=Object.entries(r.surfaces).filter(([,rows])=>rows.length);
  return '<div id="magnetronMaps" style="display:flex;flex-wrap:wrap;gap:12px">'+entries.map(([key,rows])=>{
   const values=rows.map(v=>(key==='horizontal'?v.thicknessNm:v.coverage)??0);
   const lo=Math.min(...values),hi=Math.max(...values);
   return '<figure style="margin:0;max-width:230px;flex:1 1 180px"><figcaption>'+esc(labels[key])+'</figcaption>'+
    '<svg viewBox="0 0 '+n+' '+n+'" role="img" aria-label="'+esc(labels[key])+'">'+values.map((v,i)=>
     '<rect x="'+(i%n)+'" y="'+(n-1-Math.floor(i/n))+'" width="1" height="1" fill="hsl('+
     (215-175*(hi===lo ? .5 : (v-lo)/(hi-lo)))+' 72% 45%)"/>').join('')+
    '</svg><small>'+labNumber(lo)+' … '+labNumber(hi)+'</small></figure>';
  }).join('')+'</div><label>'+t('Поверхность для CSV|Surface for CSV|CSV 表面')+
   ' <select id="magnetronSurface">'+entries.map(([key])=>opt(key,labels[key])).join('')+'</select></label>'+
   '<div id="magnetronReference">'+labMetrics({'h₀, nm':r.referenceNm})+'</div>';
 },
 mount(r){
  $('magnetronPending').textContent='';
  const select=$('magnetronSurface');
  select.oninput=e=>e.stopPropagation();
  $('sheetCSV').onclick=()=>matCurveCSV('magnetron-'+select.value+'.csv',r.surfaces[select.value]);
 }
});
