'use strict';

researchLab({
 name:'dielectricDispersion',title:'Диэлектрическая дисперсия слоёв|Layer dielectric dispersion|层介电色散',
 hint:'Пассивная модель Дебая для комплексной проницаемости при заданной температуре.|Passive Debye model of complex permittivity at a specified temperature.|指定温度下复介电常数的无源德拜模型。',
 fields:[['spec','Спектр · JSON|Spectrum · JSON|频谱 · JSON',/*DIELECTRIC_EXAMPLE*/'']],
 file:'spec',
 run:({spec})=>({...solveDielectricDispersion(spec),input:undefined}),
 view(result){
  const t=labText,{rows,conditions:c}=result;
  const data=rows.map(row=>({...row,logHz:Math.log10(row.frequencyHz)}));
  const plot=(input,fit,label)=>labPlot(data,'logHz',[
   [input,t('Вход|Input|输入'),'points'],[fit,t('Подгонка|Fit|拟合')]
  ],'log₁₀(f / Hz)',label);
  return '<div id="dielectricDispersionSummary">'+labMetrics({
   [t('Материал|Material|材料')]:c.material,
   [t('Температура · К|Temperature · K|温度 · K')]:c.temperatureK,
   'ε∞':result.epsilonInfinity,
   RMSE:result.rmse,
   [t('Пассивность модели|Model passivity|模型无源性')]:result.passive?t('Подтверждена|Passed|通过'):t('Нарушена|Failed|失败'),
   [t('Входных точек с Im ε > 0|Input points with Im ε > 0|Im ε > 0 的输入点')]:result.positiveImaginarySamples
  })+'</div><button id="dielectricDispersionMaterial">CSV · '+t('Материал|Material|材料')+' ↓</button><div id="dielectricDispersionPlots">'+
   plot('epsilonReal','fitReal','Re ε')+plot('epsilonImag','fitImag','Im ε')+
   labPlot(data,'logHz',[['residualReal','Re'],['residualImag','Im']],'log₁₀(f / Hz)',t('Остатки|Residuals|残差'))+'</div>';
 },
 mount(result){
  $('dielectricDispersionMaterial').onclick=()=>{
   const rows=result.parameters.map(row=>({...row,material:'"'+row.material.replaceAll('"','""')+'"'}));
   matCurveCSV('dielectric-material.csv',rows);
  };
 }
});
