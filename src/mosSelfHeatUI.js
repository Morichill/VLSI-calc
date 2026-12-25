'use strict';

function mosSelfHeatMap(result){
 const {grid,gates,drains}=result,t=labText;
 const labels={ok:'В пределах модели|Within model range|模型范围内',limit:'Выше предела Tj|Above Tj limit|超过结温上限',
  off:'Ниже порога|Below threshold|低于阈值'};
 const colors={ok:'#00796f',limit:'#bb4718',off:'#adbcca'};
 const width=624,height=222,dx=width/drains.length,dy=height/gates.length;
 const tiles=grid.map((row,i)=>row.map(({status,gateV,drainV,temperatureK},j)=>
  '<rect data-status="'+status+'" x="'+(80+j*dx)+'" y="'+(22+(gates.length-i-1)*dy)+'" width="'+dx+
  '" height="'+dy+'" fill="'+colors[status]+'" stroke="#fff" stroke-width=".35"><title>'+
  esc('Vgs '+labNumber(gateV)+' V · Vds '+labNumber(drainV)+' V · '+t(labels[status])+
   (temperatureK===null?'':' · Tj '+labNumber(temperatureK)+' K'))+'</title></rect>').join('')).join('');
 return '<svg id="mosSelfHeatMap" role="img" aria-label="'+esc(t('Карта применимости|Applicability map|适用范围图'))+
  '" viewBox="0 0 760 302" width="100%" style="max-height:302px;font-size:13px;fill:#28445d">'+tiles+
  '<text x="392" y="286" text-anchor="middle">Vds, V</text><text x="10" y="16">Vgs, V</text>'+
  '<text x="76" y="32" text-anchor="end">'+labNumber(gates.at(-1))+'</text>'+
  '<text x="76" y="244" text-anchor="end">'+labNumber(gates[0])+'</text>'+
  '<text x="80" y="263">'+labNumber(drains[0])+'</text>'+
  '<text x="704" y="263" text-anchor="end">'+labNumber(drains.at(-1))+'</text></svg>'+
  '<div class="labMetrics">'+Object.keys(labels).map(key=>'<span><b style="color:'+colors[key]+'">■</b> '+
   esc(t(labels[key]))+'</span>').join('')+'</div>';
}

deviceLab({
 name:'mosSelfHeat',title:'MOSFET · самонагрев|MOSFET · self-heating|MOSFET · 自热',
 hint:'Прямое смещение, фиксированный порог и тепловой импеданс корпуса по модели Фостера.|Forward bias, fixed threshold and Foster package impedance.|正向偏置、固定阈值和 Foster 封装热阻抗。',
 fields:[['spec','MOSFET, смещение и корпус · JSON|MOSFET, bias and package · JSON|MOSFET、偏置及封装 · JSON',/*MOS_SELF_HEAT_EXAMPLE*/'']],
 file:'spec',
 setup(){
  const result=$('sheetResult');
  result.insertAdjacentHTML('beforebegin','<p id="mosSelfHeatPending" role="status"></p>');
  $('sheetRoot').addEventListener('input',()=>{
   $('mosSelfHeatPending').textContent=labText('Запустите расчёт для новых данных.|Calculate for the new inputs.|请计算新的输入。');
  });
 },
 run({spec}){
  try{return solveMosSelfHeat(spec)}catch(e){throw new RangeError(e.message)}
 },
 view(r){
  const t=labText,point=r.summary,counts=r.grid.flat().filter(p=>p.status==='limit').length;
  const thermal=r.impedance.map(p=>({...p,logT:Math.log10(p.timeS)}));
  return '<div id="mosSelfHeatSummary">'+labMetrics({'Vgs, V':point.gateV,'Vds, V':point.drainV,'I cold, A':point.coldA,
   'I coupled, A':point.hotA,'Tj, K':point.temperatureK,'Rθ, K/W':r.activeResistanceKW,
   [t('Выше предела|Above limit|超出上限')]:counts})+'</div>'+
   '<div class="measureTools"><button id="mosSelfHeatSpice" type="button">SPICE ↓</button></div>'+
   labPlot(r.rows,'drainV',[['coldA',t('Изотерма|Isothermal|等温')],['hotA',t('С тепловой связью|Coupled|热耦合')]],'Vds, V','Id, A')+
   mosSelfHeatMap(r)+labPlot(thermal,'logT',[['impedanceKW','Zθ']],'log₁₀(t / s)','K/W');
 },
 mount(r){
  $('mosSelfHeatPending').textContent='';
  $('mosSelfHeatSpice').onclick=()=>download('vlsi-mos-heat.cir',r.spice);
 }
});
