'use strict';

researchLab({
 name:'spectrumBackground',title:'Подложка и фон спектра|Spectral background and reference|光谱背景与参考',
 hint:'Нормировка на экспозицию, вычитание темнового сигнала и пересчёт по эталону.|Normalize by exposure, subtract the dark signal and apply the reference calibration.|按曝光时间归一化、扣除暗信号并应用参考校准。',
 fields:[['spec','Три спектра и экспозиции · JSON|Three spectra and exposures · JSON|三组光谱及曝光时间 · JSON',/*SPECTRUM_BACKGROUND_EXAMPLE*/'']],
 file:'spec',
 run({spec}){return solveSpectrumBackground(spec)},
 view(r){
  const t=labText,x=t('Длина волны|Wavelength|波长')+' · nm',rate='count/s';
  const chart=(lines,unit)=>labPlot(r.rows,'nm',lines,x,unit);
  const raw=chart([
   ['workingRate',t('Рабочий|Working|工作'),'points'],['darkRate',t('Темновой|Dark|暗信号'),'points'],
   ['referenceRate',t('Эталон|Reference|参考'),'points']],rate);
  const hasNet=r.rows.some(row=>row.netWorking!==null);
  const net=hasNet?chart([['netWorking',t('Рабочий − фон|Working − dark|工作减暗信号'),'points'],
   ['netReference',t('Эталон − фон|Reference − dark|参考减暗信号'),'points']],rate):'';
  const corrected=r.valid?chart([['sensitivity',t('Чувствительность|Sensitivity|灵敏度'),'points']],r.units.sensitivity):
   '<p role="status">'+t('Нет точек с общим диапазоном и достаточным эталонным сигналом.|No points have both common coverage and sufficient reference signal.|没有同时满足共同波长范围与参考信号阈值的点。')+'</p>';
  return '<div id="spectrumBackgroundSummary">'+labMetrics({
   [t('Точек обработано|Points calibrated|已校准点')]:r.valid+' / '+r.rows.length,
   [t('Порог эталона|Reference floor|参考阈值')+' · '+rate]:r.conditions.referenceFloor
  })+'</div><div id="spectrumBackgroundRaw">'+raw+'</div><div id="spectrumBackgroundNet">'+net+
   '</div><div id="spectrumBackgroundCorrected">'+corrected+'</div>';
 }
});
