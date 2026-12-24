'use strict';
Object.assign(strings,{
  calculationPassport:'Паспорт расчёта|Calculation passport|计算清单',
  passportUnavailable:'Сначала выполните расчёт.|Run the calculation first.|请先运行计算。',
  passportCompare:'Сравнить с сохранённым паспортом|Compare with a saved passport|与已保存的清单比较',
  passportInvalid:'Некорректный паспорт|Invalid passport|清单无效',
  passportEqual:'Различий нет|No differences|无差异'
});
let calculationPassportRun;
function rememberCalculationPassport(owner,input,parameters){
  calculationPassportRun={owner,input,parameters};
}
function forgetCalculationPassport(){
  calculationPassportRun=null;
}
function calculationPassportDialog(){
  const run=calculationPassportRun;
  if(!result||run?.owner!==result){
    dialog(tr('calculationPassport'),'<p id="passportStatus">'+tr('passportUnavailable')+'</p>');
    return;
  }
  dialog(tr('calculationPassport'),'<p role="status" id="passportStatus"></p><pre id="passportCurrent"></pre>'+
    '<button id="passportSave" disabled>manifest.json ↓</button> <label>'+tr('passportCompare')+
    ' <input id="passportImport" type="file" accept=".json,application/json" disabled></label><pre id="passportDiff"></pre>');
  const status=$('passportStatus'),preview=$('passportCurrent'),save=$('passportSave'),
    picker=$('passportImport'),diff=$('passportDiff');
  status.textContent=tr('wait');
  makeCalculationPassport(calculationBuild,run.input,run.parameters).then(doc=>{
    if(!status.isConnected)return;
    const json=JSON.stringify(doc,null,2)+'\n';
    status.textContent='';
    preview.textContent=json;
    save.disabled=picker.disabled=false;
    save.onclick=()=>download('manifest.json',json,'application/json');
    picker.onchange=async()=>{
      const file=picker.files[0];
      diff.textContent='';
      if(!file)return;
      try{
        if(file.size>2e6)throw Error('2 MB');
        const prior=await readCalculationPassport(await file.text());
        if(!diff.isConnected||picker.files[0]!==file)return;
        const rows=passportDifferences(prior,doc);
        const show=value=>value===undefined?'—':passportCanonical(value);
        diff.textContent=rows.length?rows.map(([key,before,after])=>
          key+'  '+show(before)+' → '+show(after)).join('\n'):tr('passportEqual');
      }catch(error){
        if(diff.isConnected&&picker.files[0]===file)diff.textContent=tr('passportInvalid')+' · '+error.message;
      }
    };
  }).catch(()=>{if(status.isConnected)status.textContent=tr('failed')});
}
