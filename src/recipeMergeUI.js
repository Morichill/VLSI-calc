'use strict';

strings.recipeMerge='Слияние веток рецепта|Merge recipe branches|合并工艺分支';

function recipeMergeDialog(){
 const t=labText;
 dialog(tr('recipeMerge'),'<div id="recipeMergePanel"><p>'+t(
  'Загрузите три версии с общим предком. Сохраняйте идентификаторы операций при правке.|Load three versions with a common ancestor. Preserve operation IDs when editing.|加载具有共同祖先的三个版本。编辑时保留操作标识。')+
  '</p><button id="recipeBranchesSeed">'+t('Создать из маршрута|Create from route|从工艺创建')+'</button> '+
  '<input id="recipeBranchesInput" type="file" accept=".json"><textarea id="recipeBranchesText" rows="8" style="width:100%" spellcheck="false"></textarea>'+
  '<button id="recipeMergeRun">'+t('Сравнить|Compare|比较')+'</button><p id="recipeMergeStatus" role="status"></p>'+
  '<div id="recipeMergeConflicts"></div><pre id="recipeMergePreview"></pre><button id="recipePatchSave" disabled>'+
  'recipe.patch.json ↓</button> <button id="recipeMergeApply" disabled>'+t('Открыть в новой вкладке|Open in new tab|在新标签页打开')+'</button></div>');
 const panel=$('recipeMergePanel'),box=$('recipeBranchesText'),picker=$('recipeBranchesInput'),status=$('recipeMergeStatus'),
  list=$('recipeMergeConflicts'),preview=$('recipeMergePreview'),save=$('recipePatchSave'),apply=$('recipeMergeApply');
 let payload=null,merged=null,choices=Object.create(null),revision=0;
 function invalid(){
  revision++;
  payload=merged=null;choices=Object.create(null);
  list.replaceChildren();preview.textContent='';save.disabled=apply.disabled=true;
  status.textContent=t('Загрузите версии и нажмите «Сравнить».|Load versions and select Compare.|加载版本并点击比较。');
 }
 const show=value=>value===undefined?'—':typeof value==='string'?value:JSON.stringify(value);
 function update(focus){
  merged=mergeRecipeBranches(payload,choices);
  const pending=merged.conflicts.length,statusText=pending?
   t('Выберите вариант для каждого конфликта.|Choose a version for each conflict.|为每个冲突选择版本。'):
   t('Слияние готово.|Merge ready.|合并就绪。');
  status.textContent=statusText;
  preview.textContent=pending?'':merged.operations.map(op=>op.text).join('\n');
  save.disabled=apply.disabled=!!pending;
  list.replaceChildren();
  for(const issue of merged.decisions){
   const wrapper=document.createElement('label');
   wrapper.className='branchName';
   const name=document.createElement('strong');name.textContent=issue.key;
   const values=document.createElement('pre');
   values.textContent=t('Предок|Base|祖先')+': '+show(issue.base)+'\n'+
    t('Левая|Left|左')+': '+show(issue.left)+'\n'+t('Правая|Right|右')+': '+show(issue.right);
   const select=document.createElement('select');select.setAttribute('aria-label',issue.key);
   select.innerHTML=opt('',t('Выбрать|Choose|选择'))+opt('left',t('Левая|Left|左'))+opt('right',t('Правая|Right|右'));
   select.value=choices[issue.key]||'';
   select.onchange=()=>{revision++;choices[issue.key]=select.value;update(issue.key)};
   wrapper.append(name,values,select);list.append(wrapper);
   if(focus===issue.key)select.focus();
  }
 }
 box.oninput=invalid;
 picker.onchange=async()=>{
  invalid();box.value='';
  const f=picker.files[0];
  if(!f)return;
  if(f.size>4e6){status.textContent='max 4 MB';return}
  try{
   const before=revision,text=await f.text();
   if(panel.isConnected&&before===revision&&picker.files[0]===f){
    box.value=text;
    $('recipeMergeRun').click();
   }
  }catch(e){if(panel.isConnected)status.textContent=e.message}
 };
 $('recipeBranchesSeed').onclick=()=>{
  invalid();
  const lines=$('editor').value.split(/\r?\n/),parsed=parseOperations($('editor').value);
  const starts=parsed.map((op,i)=>i===0?0:parsed[i-1].end+1);
  const operations=parsed.map((op,i)=>({id:'op-'+(i+1),text:lines.slice(starts[i],starts[i+1]).join('\n')}));
  if(!operations.length){status.textContent=labText('Маршрут пуст.|The route is empty.|工艺为空。');return}
  const base={id:crypto.randomUUID(),parent:null,operations,files:{...files}};
  const child=()=>({...base,id:crypto.randomUUID(),parent:base.id});
  box.value=JSON.stringify({format:'VLSI.recipe-branches/1',base,left:child(),right:child()},null,2);
  $('recipeMergeRun').click();
 };
 $('recipeMergeRun').onclick=()=>{
  invalid();
  try{
   if(box.value.length>4e6)throw Error('max 4 MB');
   payload=readRecipeBranches(JSON.parse(box.value));
   update();
  }catch(e){status.textContent=t('Некорректные версии|Invalid versions|版本无效')+' · '+e.message}
 };
 save.onclick=async()=>{
  const stamp=revision;
  try{
   const patch=await makeRecipePatch(payload,choices);
   if(panel.isConnected&&stamp===revision&&!save.disabled){
    download('recipe.patch.json',JSON.stringify(patch,null,2)+'\n','application/json');
   }
  }catch(e){if(panel.isConnected&&stamp===revision)status.textContent=e.message}
 };
 apply.onclick=()=>{
  if(apply.disabled)return;
  $('dialog').close();
  addRoutes([{name:'merged.ice',source:preview.textContent,files:merged.files,changed:true,
   branch:payload.left.id+' + '+payload.right.id}]);
 };
 invalid();
}
