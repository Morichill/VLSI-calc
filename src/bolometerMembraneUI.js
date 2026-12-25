'use strict';

deviceLab({
 name:'bolometerMembrane',title:'Микроболометр · мембрана|Microbolometer · membrane|微测辐射热计 · 膜',
 hint:'Нормальное падение из воздуха, два тепловых узла. Спектральная плотность облучённости задана на мембране.|Normal incidence from air and two thermal nodes. The spectral irradiance is specified at the membrane.|空气中垂直入射，双热节点。光谱辐照度定义在膜表面。',
 fields:[['spec','Мембрана, опоры и спектр · JSON|Membrane, supports and spectrum · JSON|膜、支撑与光谱 · JSON',/*BOLOMETER_MEMBRANE_EXAMPLE*/'']],
 file:'spec',
 setup(){
  $('sheetResult').insertAdjacentHTML('beforebegin','<p id="bolometerPending" role="status"></p>');
  $('sheetRoot').addEventListener('input',()=>{
   $('bolometerPending').textContent=labText('Запустите расчёт для новых данных.|Calculate for the new inputs.|请计算新的输入。');
  });
 },
 run({spec}){
  try{return solveBolometerMembrane(spec)}catch(e){throw new RangeError(e.message)}
 },
 view(r){
  const t=labText,calibration=r.calibration.map(row=>({...row,logF:Math.log10(row.frequencyHz)}));
  const heat=r.heatLosses.map(l=>({...l,
   path:l.path==='support'?t('Опора|Support|支撑')+' '+l.index:t('Прочие|Other|其他'),
   node:l.node==='absorber'?t('Поглотитель|Absorber|吸收体'):t('Сенсор|Sensor|传感器')}));
  const modeMetrics=Object.fromEntries(r.modes.map((m,i)=>['τ'+(i+1)+', ms',m.timeS*1e3]));
  return '<div id="bolometerSummary">'+labMetrics({'Pabs, W':r.absorbedW,'ΔT sensor, K':r.sensorRiseK,'T sensor, K':r.sensorTemperatureK,
   ...modeMetrics,'ΔP, W':r.balanceW})+'</div>'+
   (r.largeTemperatureRise?'<p role="status">'+t('Нагрев выше 10% от температуры среды. Проверьте применимость постоянных тепловых параметров.|Temperature rise exceeds 10% of ambient. Check the constant thermal parameters.|温升超过环境温度的 10%，请检查热参数恒定的假设。')+'</p>':'')+
   labPlot(r.rows,'wavelengthUm',[['reflectance','R'],['transmittance','T'],['absorptance','A']],'λ, µm','1')+
   labPlot(r.rows,'wavelengthUm',[['sensorDcKPerW','ΔT / P']],'λ, µm','K/W')+
   (r.incidentW?labPlot(calibration,'logF',[['sensorKPerW','|ΔT / P|']],'log₁₀(f / Hz)','K/W'):
    '<p>'+t('Нулевая падающая мощность. Частотная чувствительность не определена.|Zero incident power. Frequency responsivity is undefined.|入射功率为零，频率响应度未定义。')+'</p>')+
   '<h4>'+t('Потери в окружающую среду|Heat loss to ambient|对环境的热损失')+'</h4>'+
   '<div id="bolometerLosses">'+rsTable(heat.map(l=>({path:l.path,node:l.node,conductanceWK:l.conductanceWK,powerW:l.powerW})))+'</div>';
 },
 mount(){$('bolometerPending').textContent=''}
});
