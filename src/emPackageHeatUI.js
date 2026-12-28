'use strict';

researchLab({
 name:'emPackageHeat',title:'Электромагнитный нагрев корпуса|Electromagnetic package heating|封装电磁加热',
 hint:'Нормировка карт поглощения на объёмный тепловой источник.|Scale absorption maps to a volumetric heat source.|将吸收分布归一化为体积热源。',
 fields:[['spec','Поглощение и калибровка · JSON|Absorption and calibration · JSON|吸收与校准 · JSON',/*EM_PACKAGE_EXAMPLE*/'']],
 file:'spec',
 run:({spec})=>({...solveEmPackageHeat(spec),input:undefined}),
 view(result){
  const t=labText,{calibration:c}=result;
  const flags=[];
  if(!c.powerInRange)flags.push(t('Мощность вне диапазона|Power outside calibration|功率超出校准范围'));
  if(!c.frequencyInRange)flags.push(t('Частота вне диапазона|Frequency outside calibration|频率超出校准范围'));
  const status=flags.length?flags.join(' · '):t('В диапазоне калибровки|Within calibration|在校准范围内');
  const range=(lo,hi,unit)=>labNumber(lo)+'–'+labNumber(hi)+' '+unit;
  const ports=result.ports.map(p=>({
   [t('Порт|Port|端口')]:p.id,
   [t('Частота · Гц|Frequency · Hz|频率 · Hz')]:p.frequencyHz,
   [t('Возбуждение · Вт|Incident · W|入射功率 · W')]:p.incidentW,
   [t('Поглощение · Вт|Absorbed · W|吸收功率 · W')]:p.absorbedW,
   [t('Вклад ΔT · К|Contribution ΔT · K|温升贡献 · K')]:p.deltaK
  }));
  return '<div id="emPackageHeatSummary">'+labMetrics({
   [t('Возбуждение · Вт|Incident · W|入射功率 · W')]:result.incidentW,
   [t('Поглощение · Вт|Absorbed · W|吸收功率 · W')]:result.absorbedW,
   [t('Интеграл источника · Вт|Source integral · W|热源积分 · W')]:result.integratedW,
   [t('Невязка · Вт|Residual · W|残差 · W')]:result.residualW,
   [t('Температура · К|Temperature · K|温度 · K')+' · '+c.sensor]:c.temperatureK
  })+'</div><div id="emPackageHeatCalibration">'+labMetrics({
   [t('Диапазон мощности|Absorbed power range|吸收功率范围')]:range(c.minAbsorbedW,c.maxAbsorbedW,'W'),
   [t('Диапазон частот|Frequency range|频率范围')]:range(c.minFrequencyHz/1e9,c.maxFrequencyHz/1e9,'GHz'),
   [t('Калибровка|Calibration|校准')]:status
  })+'</div><div id="emPackageHeatPorts">'+rsTable(ports)+'</div><button id="emPackageHeatVtr">VTK ↓</button>';
 },
 mount(result){
  $('emPackageHeatVtr').onclick=()=>download('em-heat-source.vtr',emHeatVtr(result),'application/xml');
 }
});
