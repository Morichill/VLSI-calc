'use strict';

iceAuditLab({
 name:'iceCorpus',title:'Корпус согласованных эталонов|Reference fixture corpus|参考样例库',
 hint:'Проверяет файлы по SHA-256 и сохраняет корпус из доступных эталонов с разрешением на распространение.|Checks SHA-256 and exports available fixtures cleared for distribution.|验证 SHA-256，并导出允许分发的可用参考样例。',
 example:/*ICE_CORPUS_EXAMPLE*/'',asyncRun:true,fileLimit:iceCorpusLimit,
 run:verifyIceCorpus,
 view(r){
  const t=labText,labels={included:t('Включён|Included|已纳入'),'missing-original':t('Нет оригинала|Original missing|缺少原始文件'),
   'missing-fixture':t('Нет фикстуры|Fixture missing|缺少样例'),checksum:t('Не совпал SHA-256|Checksum mismatch|校验和不匹配'),
   'permission-unconfirmed':t('Право распространения не подтверждено|Permission unconfirmed|权限未确认'),
   'local-only':t('Локальное использование|Local only|仅本地使用'),
   'reference-mismatch':t('Эталон не совпал|Reference mismatch|参考不匹配')};
  return '<p id="iceCorpusSummary" data-included="'+r.bundle.verified.length+'" data-omitted="'+r.bundle.omitted.length+'">'+
   t('Включено|Included|已纳入')+' '+r.bundle.verified.length+' / '+r.rows.length+'</p>'+
   iceAuditTable('iceCorpusIndex',['ID','Источник|Provenance|来源','Лицензия|License|许可证','Результат|Result|结果'],
    r.rows.map(row=>[row.id,row.provenance,row.license,labels[row.status]]))+
   '<button id="saveIceCorpusBundle">'+t('Сохранить открытые эталоны|Save distributable fixtures|保存可分发参考')+' ↓</button>';
 },
 mount(r){$('saveIceCorpusBundle').onclick=()=>download('vlsi-ice-fixtures.json',JSON.stringify(r.bundle,null,2),'application/json')}
});
