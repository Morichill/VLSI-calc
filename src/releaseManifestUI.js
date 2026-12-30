'use strict';

courseLab({
 name:'releaseManifest',title:'Проверяемая сборка релиза|Verified release build|可验证的发布构建',
 hint:'Откройте манифест или отчёт проверки. У пакетов показаны архитектура, размер и SHA-256.|Open a manifest or verification report to see each package architecture, size and SHA-256.|打开清单或验证报告，查看各软件包的架构、大小和 SHA-256。',
 fields:[['spec','Манифест выпуска · JSON|Release manifest · JSON|发布清单 · JSON',/*RELEASE_MANIFEST_EXAMPLE*/'']],
 file:'spec',
 run({spec}){return {...readReleaseManifest(spec),input:undefined}},
 view(r){
  const t=labText,{manifest,version,revision}=r;
  const release='https://github.com/Morichill/VLSI-calc/releases/download/v'+version+'/';
  const rows=manifest.artifacts.map(asset=>'<tr data-release-package="'+asset.filename+'"><td><a data-studio-link href="'+
   release+asset.filename+'" target="_blank" rel="noopener noreferrer">'+asset.filename+'</a></td><td>'+
   esc(asset.platform+' · '+asset.architecture)+'</td><td>'+asset.size+'</td><td><code>'+asset.sha256+'</code></td></tr>').join('');
  return '<div id="releaseManifestSummary" data-version="'+version+'" data-revision="'+revision+'">'+
   labMetrics({[t('Версия|Version|版本')]:version,[t('Коммит|Commit|提交')]:revision,
    Electron:manifest.runtime.electron,NSIS:manifest.runtime.nsis})+'</div>'+
   '<table id="releaseManifestPackages"><thead><tr>'+
   [t('Пакет|Package|软件包'),t('Платформа|Platform|平台'),t('Размер · B|Size · B|大小 · B'),'SHA-256']
    .map(label=>'<th scope="col">'+label+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table>'+
   '<button id="releaseManifestExport">'+t('Сохранить манифест|Save manifest|保存清单')+' ↓</button><span id="releaseManifestLinkError" role="status"></span>';
 },
 mount(r){
  $('releaseManifestExport').onclick=()=>download('RELEASE-MANIFEST.json',JSON.stringify(r.manifest,null,2),'application/json');
  bindStudioLinks($('releaseManifestPackages'),$('releaseManifestLinkError'));
 }
});
