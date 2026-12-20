'use strict';
// Keep only an iteration number, never a second copy of the optimisation history.
function branchControls(study,k){
 const selected=recState().trial;
 const index=selected?.line===study.line&&study.history[selected.index]?selected.index:study.history.findIndex(v=>v.error===study.best.error);
 return '<div class="actions"><label>'+labText('Итерация|Iteration|迭代')+' <select id="trial'+k+'">'+
 study.history.map((v,i)=>'<option value="'+i+'"'+(i===index?' selected':'')+'>'+i+' · '+fmt(v.error,6)+'</option>').join('')+
 '</select></label><button data-branch="'+k+'">'+labText('Повторить в новой вкладке|Replay in new tab|在新标签页重跑')+'</button></div>';
}
function bindBranches(panel,studies){
 for(const el of panel.querySelectorAll('[data-branch]')){
  const k=+el.dataset.branch,study=studies[k],choice=$('trial'+k);
  choice.onchange=()=>{
   recState().trial={line:study.line,index:+choice.value};
   navLog('OPT_PICK');
  };
  el.onclick=()=>{
   const index=+choice.value,trial=study.history[index];
   const rows=study.source.split('\n');
   const values=study.params.map(({line,key,unit},i)=>{
    const value=trial.x[i]+unit+'[S]';
    rows[line-1]=updateFields(rows[line-1],{[key.toUpperCase()]:value});
    return line+' · '+key+' = '+value;
   });
   const label='OPTIMIZE · '+study.line+' / '+index;
   dialog(label,'<p>'+labText('Запустить оптимизацию заново с этими значениями? Исходный маршрут останется открытым.|Restart optimisation with these values? The original route stays open.|用这些值重新开始优化？原流程将保持打开。')+
    '</p><pre>'+esc(values.join('\n'))+'</pre>'+btn('launchTrial','run',true));
   let launched=false;
   $('dialog').addEventListener('close',()=>{if(!launched)navLog('OPT_CANCEL')},{once:true});
   $('launchTrial').onclick=()=>{
    launched=true;navLog('OPT_BRANCH');$('dialog').close();
    addRoutes([{name:'opt-'+study.line+'-'+index+'.ice',branch:label,changed:true,source:rows.join('\n'),files:{...files}}]);
   };
  };
 }
}
function bindLimit(e){
 const line=Number(e.error.split('|')[0]);
 if(!e.error.endsWith('|LIMIT|STEPS 1000')||!Number.isInteger(line)||line<2)return;
 const button=document.createElement('button');
 button.id='runPrefix';
 button.textContent=labText('Рассчитать первые 1000 команд|Run first 1000 commands|运行前 1000 条命令');
 $('content').append(button);
 button.onclick=()=>{
  let input;
  try{input=expandICE($('editor').value,files,iceKey,fileName)}catch{button.disabled=true;return}
  const ops=parseOperations(input.text);
  if(ops[1000]?.line!==line-1){button.disabled=true;return}
  const end=ops[999];
  navLog('LIMIT_PREFIX');$('dialog').close();
  run(null,null,{line:end.line,limit:end.end+1,label:'STEPS · 1000'});
 };
}
function branchReport(){
 return '<details id="branchProof"><summary>Win386 · ReadProcessFile_ / OPTIM / STEPS</summary><p>'+
 labText('Вызовы парсера и состояние OPTIM. Ограничение Studio в 1000 команд относится к раскрытому маршруту.|Parser calls and OPTIM state. Studio limits the expanded recipe to 1000 commands.|解析调用和 OPTIM 状态。Studio 将展开流程限制为 1000 条命令。')+
 '</p><pre style="white-space:pre-wrap">'+esc(JSON.stringify(branchReference,null,2))+'</pre></details>';
}
