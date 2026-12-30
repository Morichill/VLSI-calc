'use strict';

courseLab({
 name:'installationPolicy',title:'Политика установки и обновления|Installation and update policy|安装和更新策略',
 hint:'Откройте квитанцию установки и сравните предыдущую, запрошенную и оставшуюся на диске версии.|Open an installation receipt and compare the previous, requested and remaining versions.|打开安装收据，比较旧版本、请求版本和磁盘上的版本。',
 fields:[['spec','Квитанция установки · JSON|Installation receipt · JSON|安装收据 · JSON',/*INSTALLATION_POLICY_EXAMPLE*/'']],
 file:'spec',
 setup({id,invalidate,calculate}){
  if(!window.studioDesktop?.inspectInstallation)return;
  const field=$(id('spec')),button=document.createElement('button'),metadata=document.createElement('p');
  button.id='installationInspect';button.textContent=labText('Проверить установленную версию|Inspect installed version|检查已安装版本');
  metadata.id='installationLive';metadata.setAttribute('role','status');
  $('sheetRun').after(button,metadata);
  button.onclick=async()=>{
   invalidate();metadata.textContent='';button.disabled=true;
   try{
    const snapshot=await window.studioDesktop.inspectInstallation();
    if(!field.isConnected)return;
    metadata.textContent=snapshot.version+' · '+snapshot.architecture+' · '+snapshot.directory;
    if(!snapshot.receipt){$('sheetError').textContent=labText('Квитанция отсутствует|No installation receipt|没有安装收据');return}
    field.value=snapshot.receipt;calculate();
    const report=readInstallationPolicy(snapshot.receipt);
    if(report.conditions.installed!==snapshot.version||report.conditions.architecture!==snapshot.architecture){
     metadata.textContent+=' · '+labText('Версия или архитектура отличается от квитанции|Version or architecture differs from receipt|版本或架构与收据不同');
    }
   }catch(error){if(field.isConnected)$('sheetError').textContent=error.message}
   finally{button.disabled=false}
  };
 },
 run({spec}){return {...readInstallationPolicy(spec),input:undefined}},
 view(r){
  const t=labText,p=r.conditions;
  const outcome={installed:t('Установлено|Installed|安装完成'),'rolled-back':t('Обновление отменено|Rolled back|已回滚'),
   blocked:t('Заблокировано|Blocked|已阻止'),'recovery-required':t('Требуется восстановление|Recovery required|需要恢复')}[p.outcome];
  return '<div id="installationSummary" data-outcome="'+p.outcome+'" data-installed="'+p.installed+
   '" data-consistent="'+r.consistent+'">'+labMetrics({
    [t('Источник|Source|来源')]:p.source==='installer'?t('Установщик|Installer|安装程序'):t('Пример|Example|示例'),
    [t('Платформа|Platform|平台')]:p.platform+' · '+p.architecture+' · '+p.mode,
    [t('Предыдущая версия|Previous version|旧版本')]:p.previous,
    [t('Запрошенная версия|Requested version|请求版本')]:p.requested,
    [t('Версия на диске|Installed version|磁盘版本')]:p.installed,[t('Итог|Outcome|结果')]:outcome
   })+'</div><p id="installationRecovery">'+(r.recovery==='none'?t('Версия соответствует квитанции.|Version matches the receipt.|版本与收据一致。'):
   t('Закройте приложение и повторно запустите тот же установщик.|Close the application and rerun the same installer.|关闭应用并重新运行同一安装程序。'))+'</p>';
 }
});
