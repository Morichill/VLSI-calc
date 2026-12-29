'use strict';
const passportTitles={
 density:'Плотность|Density|密度',thermalConductivity:'Теплопроводность|Thermal conductivity|热导率',
 heatCapacity:'Удельная теплоёмкость|Specific heat capacity|比热容',
 expansion:'Коэффициент расширения|Thermal expansion coefficient|热膨胀系数',
 elasticModulus:'Модуль упругости|Elastic modulus|弹性模量',
 electricalResistivity:'Удельное сопротивление|Electrical resistivity|电阻率'
};
const materialPassportTitle='Общий паспорт материалов|Shared material passport|通用材料档案';
researchLab({
 name:'materialPassport',title:materialPassportTitle,
 hint:'Загрузите пакет двух редакций одного материала при одинаковом давлении. Для сравнения задайте температуру в поле temperatureK.|Load two revisions for the same material and pressure. Set temperatureK to compare them.|加载同一材料在相同压力下的两个版本。设置 temperatureK 以进行比较。',
 fields:[['spec','Пакет материала · JSON|Material packet · JSON|材料包 · JSON',/*MATERIAL_PASSPORT_EXAMPLE*/'']],
 file:'spec',
 setup({id}){
  const area=$(id('spec')),saved=docs[active].materialPassport;
  if(saved)area.value=JSON.stringify(saved,null,2);
  area.rows=6;
 },
 run:({spec})=>({...compareMaterialPacket(spec),input:undefined}),
 view(r){
  const t=labText;
  const old=t('Редакция A|Revision A|版本 A'),current=t('Редакция B|Revision B|版本 B');
  const sourceA=t('Источник A|Source A|来源 A'),sourceB=t('Источник B|Source B|来源 B');
  const bounds=range=>range?range.map(value=>labNumber(value)).join(' – '):null;
  const phase=t('Фаза|Phase|物相');
  const statusLabels={
   added:'Добавлено|Added|已添加',removed:'Удалено|Removed|已删除',
   'no-overlap':'Нет общего интервала|No common range|无共同范围',
   'out-of-range':'Вне диапазона таблиц|Outside tabulated range|超出表格范围',
   compared:'Сопоставлено|Compared|已比较'
  };
  const phases=r.phases.map(p=>({[phase]:p.id,[old+' · K']:bounds(p.old),[current+' · K']:bounds(p.current)}));
  const rows=r.rows.map(row=>({[phase]:row.phase,[t('Свойство|Property|属性')]:t(passportTitles[row.kind]),
   [old]:row.old,[current]:row.current,'Δ B−A':row.delta,[t('Единица|Unit|单位')]:row.unit,
   [t('Общий T · K|Common T · K|共同温区 · K')]:bounds(row.coverage),
   [t('Состояние|Status|状态')]:t(statusLabels[row.status]),[sourceA]:row.oldSource,[sourceB]:row.newSource}));
  const transitions=r.transitions.map(tr=>({[t('Переход|Transition|相变')]:tr.from+' → '+tr.to,
   [old+' · K']:tr.old,[current+' · K']:tr.current,'Δ · K':tr.delta,[sourceA]:tr.oldSource,[sourceB]:tr.newSource}));
  const noRows=t('Таблиц свойств нет|No property tables|无属性表');
  const noTransitions=t('Переходы не заданы|No transitions supplied|未提供相变');
  return '<div id="materialPassportSummary">'+labMetrics({
   [t('Материал|Material|材料')]:r.packet.left.formula,[old]:r.packet.left.revision,
   [current]:r.packet.right.revision,'p · Pa':r.pressurePa,'T · K':r.packet.temperatureK
  })+'</div><div class="measureTools"><button id="materialPassportSave">'+
   t('Сохранить в маршруте|Save to route|保存到流程')+'</button><span id="materialPassportStatus" role="status"></span></div>'+
   '<h4>'+t('Свойства|Properties|属性')+'</h4><div id="materialPassportProperties">'+
   (rsTable(rows,rows.length)||esc(noRows))+'</div><h4>'+t('Фазы|Phases|物相')+'</h4>'+rsTable(phases,phases.length)+
   '<h4>'+t('Фазовые переходы|Phase transitions|相变')+'</h4><div id="materialPassportTransitions">'+
   (rsTable(transitions,transitions.length)||esc(noTransitions))+'</div>';
 },
 mount(r){
  $('sheetJSON').onclick=()=>download('material-packet.json',JSON.stringify(r.packet),'application/json');
  $('materialPassportSave').onclick=()=>{
   docs[active].materialPassport=r.packet;
   changed=true;
   renderTabs();
   scheduleDraft();
   $('materialPassportStatus').textContent=labText('Пакет сохранён в маршруте|Packet saved to route|材料包已保存到流程');
  };
 }
});
