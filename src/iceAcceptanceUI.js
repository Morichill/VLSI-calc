'use strict';

iceAuditLab({
 name:'iceAcceptance',title:'Матрица функциональной приёмки|Functional acceptance matrix|功能验收矩阵',
 hint:'Проверяет контрольные суммы и состав контрольных протоколов по платформам. Для оборудования нужен протокол измерений.|Checks evidence digests and required results by platform. Hardware acceptance requires a measurement record.|按平台检查证据的校验和与必需结果。硬件验收需要测量记录。',
 example:/*ICE_ACCEPTANCE_EXAMPLE*/'',asyncRun:true,fileLimit:iceAcceptanceLimit,
 run:verifyIceAcceptance,
 view(r){
  const t=labText,labels={passed:t('Пройдено|Passed|通过'),failed:t('Отклонение|Failed|失败'),
   missing:t('Нет протокола|Missing evidence|缺少证据'),invalid:t('Неверный протокол|Invalid evidence|证据无效')};
  const kinds={code:t('Код|Code|代码'),numerical:t('Числа|Numerical|数值'),
   interface:t('Интерфейс|Interface|界面'),hardware:t('Оборудование|Hardware|硬件')};
  return '<p id="iceAcceptanceSummary" data-passed="'+r.counts.passed+'" data-accepted="'+r.accepted+'">'+
   t('Пройдено|Passed|通过')+' '+r.counts.passed+' / '+r.rows.length+'</p>'+
   iceAuditTable('iceAcceptanceMatrix',['Сценарий|Scenario|场景','Платформа|Platform|平台','Вид|Kind|种类',
    'Состояние|Status|状态','Эталон|Reference|参考','Отклонения|Deviations|偏差'],
   r.rows.map(x=>[x.scenario,x.platform,kinds[x.kind],labels[x.status],x.reference,x.deviations.join(', ')]));
 }
});
