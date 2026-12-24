'use strict';

strings.profileArchive='Архив профилей|Profile archive|剖面存档';

function profileArchiveDialog(){
 const t=labText,owner=result;
 if(!owner?.plots.length){
  dialog(tr('profileArchive'),'<p id="archiveStatus">'+tr('passportUnavailable')+'</p>');
  return;
 }
 const statusText=t('Выбранный профиль выгружается как JSON. Скрипт profile_archive.py преобразует его в HDF5.|Export the selected profile as JSON. The profile_archive.py script converts it to HDF5.|将所选剖面导出为 JSON。profile_archive.py 脚本可转换为 HDF5。');
 dialog(tr('profileArchive'),'<p id="archiveStatus">'+statusText+'</p><label>'+tr('stage')+' <select id="archiveStage">'+
  owner.plots.map((plot,i)=>opt(i,(i+1)+' · '+tr('line')+' '+plot.line)).join('')+
  '</select></label><div id="archiveSummary"></div><button id="archiveExport">profile-archive.json ↓</button>');
 const select=$('archiveStage'),save=$('archiveExport'),summary=$('archiveSummary');
 select.value=String(Math.max(0,owner.plots.indexOf(current)));
 let data;
 function show(){
  const index=Number(select.value),plot=owner.plots[index];
  const stage={index,line:plot.line,firstSi:plot.no,oxideUm:plot.ox,x_um:plot.x,
   elements:plot.curves.map(curve=>curve.symbol),
   chemical_cm3:plot.curves.map(curve=>curve.y),active_cm3:plot.curves.map(curve=>curve.active)};
  if(plot.electric?.sigma)stage.sigma_S_cm=plot.electric.sigma;
  data=JSON.stringify({format:'VLSI.profile-archive/1',
   units:{x_um:'µm',chemical_cm3:'cm^-3',active_cm3:'cm^-3',sigma_S_cm:'S/cm'},
   environment:{application:calculationBuild.version,engineSHA256:calculationBuild.engineSHA256,
    model:'ICECREM 4.3 / VLSI Studio',runLabel:owner.runLabel||null},stages:[stage]})+'\n';
  summary.innerHTML=labMetrics({
   [t('Узлы|Nodes|节点')]:stage.x_um.length,
   [t('Примеси|Species|杂质')]:stage.elements.join(', '),
   'X, µm':fmt(Math.min(...stage.x_um),8)+' … '+fmt(Math.max(...stage.x_um),8),
   [t('Размер JSON, байт|JSON bytes|JSON 字节')]:String(new Blob([data]).size)
  });
 }
 select.onchange=show;
 save.onclick=()=>{if(result===owner)download('profile-archive.json',data,'application/json')};
 show();
}
