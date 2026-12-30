'use strict';

courseLab({
 name:'lowResource',title:'Профиль слабого ПК|Low-resource PC profile|低资源电脑配置',
 hint:'Откройте настройки стенда или протокол замеров. Таблица сравнивает обычный и экономный режимы по численным результатам и лимитам ресурсов.|Open benchmark settings or recorded metrics. The table compares full and compact modes by numerical results and resource limits.|打开测试设置或测量记录，比较普通模式与节能模式的计算结果及资源限额。',
 fields:[['spec','Профиль или протокол · JSON|Profile or report · JSON|配置或报告 · JSON',/*LOW_RESOURCE_EXAMPLE*/'']],
 file:'spec',fileLimit:lowResourceLimit,
 run({spec}){return {...readLowResource(spec),input:undefined}},
 view(r){
  const t=labText,{target,budget,measurements}=r.conditions;
  const origin=measurements?{
   example:t('Контрольный пример|Example data|示例数据'),
   'restricted-process':t('Ограниченный процесс|Restricted process|受限进程'),
   hardware:t('Целевое оборудование|Target hardware|目标硬件')
  }[measurements.kind]+' · '+measurements.origin:t('Замеры отсутствуют|No measurements|暂无测量');
  const warnings={workingSet:t('Рабочий набор|Working set|工作集'),commit:t('Выделенная память|Commit|提交内存'),
   action:t('Операция|Action|操作'),lag:t('Задержка|Lag|延迟'),idle:t('CPU в простое|Idle CPU|空闲 CPU')};
  const actionNames={clickMs:t('Диалог|Dialog|对话框'),inputMs:t('Ввод|Input|输入'),cancelMs:t('Отмена|Cancel|取消')};
  const rows=r.rows.map(row=>{
   const alert=Object.keys(row.limits).filter(k=>!row.limits[k]).map(k=>warnings[k]).join(' · ');
   return '<tr data-resource-id="'+row.id+'" data-mode="'+row.mode+'" data-passed="'+row.passed+'">'+
    [row.id,row.mode,labNumber(row.peakWorkingSetMiB)+' · '+row.peakWorkingSetProcess,labNumber(row.peakCommitMiB),
     labNumber(row.maxActionMs)+' · '+actionNames[row.maxActionKind],
     labNumber(row.maxLagMs),labNumber(row.idlePercentOfCore),row.dominantIdleProcess,row.largestIdlePrivateProcess,
     alert||t('В допуске|Within budget|在限额内')].map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>';
  }).join('');
  const comparisons=r.comparisons.map(item=>'<li data-resource-compare="'+item.id+'" data-match="'+item.match+'">'+
   esc(item.id)+' · '+(item.match===null?t('Нужны оба запуска|Both modes required|需要两次运行'):
    item.match?t('Результаты совпали|Results match|结果一致'):t('Результаты различаются|Results differ|结果不同'))+'</li>').join('');
  return '<div id="lowResourceSummary" data-kind="'+(measurements?.kind??'empty')+'" data-runs="'+r.rows.length+'"><p>'+
   esc(origin)+'</p>'+labMetrics({[t('Стенд|Target|目标')]:target.os+' · '+target.cpuClass,
    [t('ОЗУ|RAM|内存')+' · MiB']:target.ramMiB,[t('Ядра|Cores|核心')]:target.cores,
    [t('Лимит процесса|Job limit|任务限额')+' · MiB']:budget.jobMiB,
    [warnings.workingSet+' · MiB']:budget.workingSetMiB,[warnings.idle+' · %']:budget.idlePercentOfCore})+'</div>'+
   (rows?'<table id="lowResourceRuns"><thead><tr>'+
    [t('Сценарий|Scenario|场景'),t('Режим|Mode|模式'),warnings.workingSet+' · MiB',warnings.commit+' · MiB',
     warnings.action+' · ms',warnings.lag+' · ms',warnings.idle+' · %',
     t('Макс. CPU в простое|Top idle CPU|最高空闲 CPU'),t('Макс. частная память в простое|Top idle private memory|最高空闲专用内存'),
     t('Порог|Budget|限额')].map(v=>'<th scope="col">'+v+'</th>').join('')+
    '</tr></thead><tbody>'+rows+'</tbody></table><ul id="lowResourceComparisons">'+comparisons+'</ul>':'');
 }
});
