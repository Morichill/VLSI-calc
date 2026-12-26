'use strict';

deviceLab({
 name:'waferVariation',title:'Пластина · неоднородность|Wafer · nonuniformity|晶圆 · 非均匀性',
 hint:'Коррелированные поля оксида, примеси и длины затвора. Карты используют одну и ту же сетку кристаллов.|Correlated oxide, dopant and gate-length fields on the same die grid.|氧化层、掺杂和栅长的相关场共用管芯网格。',
 fields:[['spec','Пластина, корреляция и устройство · JSON|Wafer, correlation and device · JSON|晶圆、相关性和器件 · JSON',/*WAFER_VARIATION_EXAMPLE*/'']],
 file:'spec',
 setup(){
  $('sheetResult').insertAdjacentHTML('beforebegin','<p id="waferVariationPending" role="status"></p>');
  $('sheetRoot').addEventListener('input',()=>{
   $('waferVariationPending').textContent=labText('Запустите расчёт для новых данных.|Calculate for the new inputs.|请计算新的输入。');
  });
 },
 run({spec}){
  try{return solveWaferVariation(spec)}catch(e){throw new RangeError(e.message)}
 },
 view(r){
  const t=labText,d=234,dx=d/r.conditions.gridSize;
  const factors=[['oxideNm','Оксид, нм|Oxide, nm|氧化层，nm'],['dopingCm3','Примесь, см⁻³|Dopant, cm⁻³|掺杂，cm⁻³'],
   ['gateLengthNm','Длина затвора, нм|Gate length, nm|栅长，nm'],['currentA','Ток, А|Drain current, A|漏极电流，A']];
  const maps=factors.map(([key,label])=>{
   const {min,max}=r.stats[key];
   return '<figure style="margin:0"><figcaption>'+esc(t(label))+'</figcaption><svg role="img" aria-label="'+
    esc(t(label))+'" width="100%" viewBox="-4 -4 242 242"><circle cx="117" cy="117" r="117" fill="#eef2f5" stroke="#64788b"/>'+
    r.rows.map(row=>{
     const v=row[key],fraction=max===min?.5:(v-min)/(max-min);
     return '<rect data-die="'+row.id+'" x="'+(row.column-1)*dx+'" y="'+(row.row-1)*dx+'" width="'+dx+
      '" height="'+dx+'" fill="hsl('+(225-205*fraction)+' 65% 48%)" stroke="#fff" stroke-width=".4"><title>'+
      esc(row.id+' · '+labNumber(v))+'</title></rect>';
    }).join('')+'</svg><div>'+labNumber(min)+' – '+labNumber(max)+'</div></figure>';
  }).join('');
  return '<div id="waferVariationSummary">'+labMetrics({[t('Кристаллы|Dies|管芯')]:r.rows.length,
   'σ I, A':r.stats.currentA.sigma,'μ I, A':r.stats.currentA.mean,'σ C, F':r.stats.capacitanceF.sigma})+'</div>'+
   '<label>'+t('Кристалл|Die|管芯')+' <select id="waferVariationDie">'+r.rows.map(row=>'<option>'+row.id+'</option>').join('')+
   '</select></label><div id="waferVariationPoint"></div>'+
   '<div id="waferVariationMaps" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px">'+maps+'</div>';
 },
 mount(r){
  $('waferVariationPending').textContent='';
  const byId=new Map(r.rows.map(row=>[row.id,row]));
  const select=$('waferVariationDie'),maps=$('waferVariationMaps');
  let highlighted=[];
  function show(){
   const row=byId.get(select.value);
   highlighted.forEach(tile=>{tile.setAttribute('stroke','#fff');tile.setAttribute('stroke-width','.4')});
   highlighted=Array.from(maps.querySelectorAll('[data-die="'+row.id+'"]'));
   highlighted.forEach(tile=>{tile.setAttribute('stroke','#18283b');tile.setAttribute('stroke-width','2')});
   $('waferVariationPoint').innerHTML=labMetrics({'x, mm':row.xMm,'y, mm':row.yMm,'tox, nm':row.oxideNm,
    'N, cm⁻³':row.dopingCm3,'L, nm':row.gateLengthNm,'Vth, V':row.thresholdV,'Id, A':row.currentA,'C, F':row.capacitanceF});
  }
  select.oninput=e=>e.stopPropagation();
  select.onchange=show;
  maps.onclick=e=>{
   if(e.target.dataset.die){select.value=e.target.dataset.die;show()}
  };
  show();
 }
});
