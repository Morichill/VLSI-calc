'use strict';

courseLab({
 name:'powerJournal',title:'Нативный тест переходов Windows|Windows power transition journal|Windows 电源状态日志',
 hint:'Откройте JSONL прогона или сохранённый журнал. Полученные от Windows и тестовые уведомления учитываются отдельно.|Open the run JSONL or a saved journal. Windows notifications and injected test events are counted separately.|打开运行的 JSONL 或已保存日志。Windows 通知和注入的测试事件分别统计。',
 fields:[['spec','Журнал переходов · JSON / JSONL|Transition journal · JSON / JSONL|状态日志 · JSON / JSONL',/*POWER_JOURNAL_EXAMPLE*/'']],
 file:'spec',fileLimit:powerJournalLimit,
 setup(){$('sheetFile').accept='.json,.jsonl'},
 run({spec}){return {...analyzePowerJournal(spec),input:undefined}},
 view(r){
  const t=labText,{source,thresholdPercentOfCore,finish}=r.conditions;
  const labels={native:t('Получено от ОС|From the OS|来自操作系统'),
   injected:t('Подано тестом|Injected by test|测试注入'),noTransition:t('Без переходов|No transitions|无状态转换')};
  const eventNames={'on-battery':t('Питание от батареи|Battery power|电池供电'),'on-ac':t('Питание от сети|AC power|交流供电'),
   'lock-screen':t('Блокировка|Lock|锁屏'),'unlock-screen':t('Разблокировка|Unlock|解锁'),
   suspend:t('Приостановка|Suspend|挂起'),resume:t('Возобновление|Resume|恢复')};
  const heads=names=>'<thead><tr>'+names.map(v=>'<th scope="col">'+v+'</th>').join('')+'</tr></thead>';
  const groups=Object.entries(r.groups).map(([id,g])=>'<tr data-power-group="'+id+'" data-windows="'+g.windows+
   '" data-above-ms="'+g.aboveThresholdMs+'"><td>'+labels[id]+'</td><td>'+g.windows+'</td><td>'+
   esc(g.peakPercent===null?'—':labNumber(g.peakPercent))+'</td><td>'+labNumber(g.aboveThresholdMs)+'</td></tr>').join('');
  const visible=r.rows.filter(row=>row.aboveThresholdMs>0).concat(r.rows.filter(row=>row.aboveThresholdMs===0)).slice(0,100);
  const rows=visible.map(row=>'<tr data-power-origin="'+row.origin+'" data-power-event="'+row.event+'">'+
   [new Date(row.when).toISOString(),eventNames[row.event],labels[row.origin],row.topProcess,labNumber(row.percent),
    labNumber(row.aboveThresholdMs)].map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('');
  const cpu=t('CPU · % одного ядра|CPU · % of one core|CPU · 单核百分比');
  const duration=t('Окна выше порога · ms|Windows over limit · ms|超限窗口 · ms');
  const title=source.kind==='example'?t('Контрольный пример|Example data|示例数据'):t('Измерения|Recorded data|记录数据');
  return '<div id="powerJournalSummary" data-native="'+r.counts.native+'" data-injected="'+r.counts.injected+
   '" data-cpu-source="'+source.cpuSource+'"><p>'+esc(title+' · '+source.revision+' · '+source.cpuSource)+'</p>'+
   labMetrics({[t('Длительность|Duration|时长')+' · h']:finish.elapsedMs/3600000,
    [t('Порог CPU|CPU threshold|CPU 阈值')+' · %']:thresholdPercentOfCore,
    [labels.native]:r.counts.native,[labels.injected]:r.counts.injected})+'</div>'+
   '<table id="powerJournalGroups">'+heads([t('Источник|Origin|来源'),t('Окна|Windows|窗口'),cpu,duration])+
   '<tbody>'+groups+'</tbody></table>'+
   (rows?'<table id="powerJournalEvents">'+heads([t('UTC|UTC|协调世界时'),t('Событие|Event|事件'),t('Источник|Origin|来源'),
    t('Процесс|Process|进程'),cpu,duration])+'<tbody>'+rows+'</tbody></table>':'');
 }
});
