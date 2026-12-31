'use strict';

function iceAuditLab({name,title,hint,example,run,view,mount,setup,fileLimit,asyncRun}){
 courseLab({name,title,hint,fields:[['spec','Параметры проверки · JSON|Verification inputs · JSON|验证输入 · JSON',example]],file:'spec',fileLimit,
  run({spec},signal){return asyncRun?run(spec,signal).then(report=>({...report,input:undefined})):{...run(spec),input:undefined}},
  view,mount,setup,asyncRun});
}
function iceAuditTable(id,labels,rows){
 return '<div class="tableWindow"><table id="'+id+'"><thead><tr>'+
  labels.map(label=>'<th scope="col">'+esc(labText(label))+'</th>').join('')+'</tr></thead><tbody>'+
  rows.map(row=>'<tr>'+row.map(value=>'<td>'+esc(value==null?'—':String(value))+'</td>').join('')+'</tr>').join('')+
  '</tbody></table></div>';
}
