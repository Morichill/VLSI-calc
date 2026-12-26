'use strict';

function piezoresistiveMap(r){
 const scale=Math.max(...r.orientation.flatMap(v=>v.fractionalChanges.map(Math.abs)))||1;
 const labels=labText('Плечо|Arm|桥臂');
 const bins=r.orientation.length,w=660/bins;
 const tiles=r.orientation.map(({angleDeg,fractionalChanges},i)=>fractionalChanges.map((v,j)=>{
  const color=v<0?'220':'16',light=95-50*Math.abs(v)/scale;
  return '<rect x="'+(80+i*w)+'" y="'+(20+34*j)+'" width="'+(w+.1)+'" height="31" fill="hsl('+color+' 70% '+light+
   '%)"><title>'+esc(labels+' '+(j+1)+' · '+angleDeg+'° · ΔR/R '+labNumber(v))+'</title></rect>';
 }).join('')).join('');
 return '<svg id="piezoresistiveOrientation" role="img" aria-label="'+
  esc(labText('Карта ориентации при фиксированном поле|Orientation map at fixed strain|固定应变下的取向图'))+
  '" viewBox="0 0 770 202" width="100%" style="max-height:220px;font-size:13px;fill:#28445d">'+tiles+
  [1,2,3,4].map((v,j)=>'<text x="74" y="'+(40+34*j)+'" text-anchor="end">'+esc(labels+' '+v)+'</text>').join('')+
  '<text x="80" y="178">0°</text><text x="410" y="178" text-anchor="middle">90°</text>'+
  '<text x="740" y="178" text-anchor="end">180°</text></svg>'+
  '<p>'+esc(labText('Синий: ΔR/R < 0. Оранжевый: ΔR/R > 0. Поле в каждом плече фиксировано.|Blue: ΔR/R < 0. Orange: ΔR/R > 0. Strain is fixed in each arm.|蓝：ΔR/R < 0。橙：ΔR/R > 0。各桥臂的应变固定。'))+'</p>';
}

deviceLab({
 name:'piezoresistiveBridge',title:'Пьезорезистивный мост|Piezoresistive bridge|压阻电桥',
 hint:'Четыре прямолинейных резистора в плоском поле деформации. Выход моста измеряется без нагрузки.|Four straight resistors in a planar strain field. The bridge output is unloaded.|平面应变场中的四个直线电阻。电桥输出无负载。',
 fields:[['spec','Поле, тензор и мост · JSON|Strain, tensor and bridge · JSON|应变、张量和电桥 · JSON',/*PIEZORESISTIVE_EXAMPLE*/'']],
 file:'spec',
 setup(){
  $('sheetResult').insertAdjacentHTML('beforebegin','<p id="piezoresistivePending" role="status"></p>');
  $('sheetRoot').addEventListener('input',()=>{
   $('piezoresistivePending').textContent=labText('Запустите расчёт для новых данных.|Calculate for the new inputs.|请计算新的输入。');
  });
 },
 run({spec}){
  try{return solvePiezoresistiveBridge(spec)}catch(e){throw new RangeError(e.message)}
 },
 view(r){
  return '<div id="piezoresistiveSummary">'+labMetrics({'V₀, V':r.baselineV,'ΔV, V':r.signalV,'Vout, V':r.outputV,
   'θ, °':r.frame.crystalAngleDeg})+'</div>'+piezoresistiveMap(r)+
   '<div id="piezoresistiveArms">'+rsTable(r.rows.map(v=>({'#':v.arm,'θ, °':v.angleDeg,
    'εxx':v.exx,'εyy':v.eyy,'γxy':v.gxy,'ΔR/R':v.fractionalChange,'R, Ω':v.loadedOhm})))+'</div>';
 },
 mount(){$('piezoresistivePending').textContent=''}
});
