'use strict';

strings.projectTemplates='Шаблоны проектов|Project templates|项目模板';
let templateDraft=null,templateRun=null;
const templateRouteToken=Symbol('template route');

function projectTemplateDialog(){
 const t=labText;
 dialog(tr('projectTemplates'),'<div id="templatePanel"><div class="actions"><label>'+
  t('Открыть шаблон|Open template|打开模板')+' <input id="templateOpen" type="file" accept=".json"></label><label>'+
  t('Загрузить новую редакцию|Load a newer revision|加载较新版本')+' <input id="templateUpdate" type="file" accept=".json"></label></div>'+
  '<p id="templateStatus" role="status"></p><div id="templateFields"></div><p id="templateResult" role="status"></p>'+
  '<div class="actions"><button id="templateSample">'+t('Учебные значения|Sample values|示例值')+
  '</button><button id="templateExport">project-template.json ↓</button><button class="primary" id="templateApply">'+
  t('Рассчитать в новой вкладке|Run in new tab|在新标签页中计算')+'</button></div></div>');
 const panel=$('templatePanel'),status=$('templateStatus'),list=$('templateFields'),output=$('templateResult');
 const sample=$('templateSample'),save=$('templateExport'),apply=$('templateApply'),update=$('templateUpdate');
 let request=0;
 const signature=(doc,values)=>JSON.stringify([doc.id,doc.revision,values]);
 const attachmentMatch=(expected,actual)=>Object.keys(expected).length===Object.keys(actual).length&&
  Object.entries(expected).every(([name,text])=>actual[name]===text);
 function showStatus(){
  const doc=templateDraft;
  update.disabled=!doc;sample.disabled=!doc?.sample;save.disabled=apply.disabled=true;
  output.textContent='';
  if(!doc){
   status.textContent=t('Откройте JSON-файл шаблона.|Open a template JSON file.|打开模板 JSON 文件。');
   return;
  }
  const {values,invalid}=templateValues(doc);
  const summary=doc.name+' · '+doc.model+' · '+t('редакция |revision |版本 ')+doc.revision;
  status.textContent=summary+(invalid.length?' · '+t('Заполните поля: |Complete fields: |请填写：')+invalid.join(', '):'');
  for(const input of list.querySelectorAll('input')){
   input.setAttribute('aria-invalid',String(invalid.includes(input.dataset.field)));
  }
  if(invalid.length)return;
  save.disabled=apply.disabled=false;
  if(templateRun?.signature===signature(doc,values)&&docs[active][templateRouteToken]===templateRun.token&&
     templateRun.route.source===draftSource()&&attachmentMatch(templateRun.route.files,files)&&
     !worker&&result?.plots.length&&!lastError&&runUntil==null&&!debugStop&&!result.stopped){
   const oxide=result.plots.at(-1).ox;
   output.textContent=t('Толщина оксида|Oxide thickness|氧化层厚度')+' · '+fmt(oxide,8)+' µm';
   if(doc.sample&&signature(doc,templateValues(doc,doc.sample.values).values)===templateRun.signature){
    output.textContent+=' · '+t('Учебный эталон|Sample reference|示例基准')+' '+fmt(doc.sample.oxideUm,8)+' µm · '+
     (Math.abs(oxide-doc.sample.oxideUm)<=doc.sample.toleranceUm?t('совпадает|matches|吻合'):t('отклонение|differs|有偏差'));
   }
  }else output.textContent=t('Для этих значений нет завершённого расчёта.|No completed calculation for these values.|这些输入尚无已完成的计算。');
 }
 function show(){
  list.replaceChildren();
  for(const field of templateDraft?.fields??[]){
   const label=document.createElement('label'),input=document.createElement('input');
   label.className='branchName';
   label.textContent=field.id+' ('+field.unit+') · '+field.min+' … '+field.max+' ';
   input.type='number';input.step='any';input.min=String(field.min);input.max=String(field.max);
   input.required=true;input.dataset.field=field.id;
   const value=Object.hasOwn(templateDraft.values,field.id)?templateDraft.values[field.id]:field.default;
   input.value=Number.isFinite(value)?String(value):'';
   input.oninput=()=>{
    request++;
    templateDraft.values={...templateDraft.values,[field.id]:input.valueAsNumber};
    showStatus();
   };
   label.append(input);list.append(label);
  }
  showStatus();
 }
 const issue=e=>status.textContent=t('Проверьте поле или файл|Check field or file|请检查字段或文件')+' · '+e.message;
 async function open(picker,revise){
  const file=picker.files[0],ticket=++request;
  if(!file)return;
  picker.value='';
  try{
   if(file.size>4*1024*1024)throw Error('4 MiB');
   const parsed=readProjectTemplate(JSON.parse((await file.text()).replace(/^\uFEFF/,'')));
   if(!panel.isConnected||request!==ticket)return;
   templateDraft=revise?updateProjectTemplate(templateDraft,parsed):parsed;
   if(!revise)templateRun=null;
   show();
  }catch(e){if(panel.isConnected&&request===ticket)issue(e)}
 }
 $('templateOpen').onchange=e=>open(e.currentTarget,false);
 update.onchange=e=>open(e.currentTarget,true);
 sample.onclick=()=>{request++;templateDraft.values={...templateDraft.sample.values};show()};
 save.onclick=()=>{
  try{
   materializeProjectTemplate(templateDraft);
   download('project-template.json',JSON.stringify(templateDraft,null,2)+'\n','application/json');
  }catch(e){issue(e)}
 };
 apply.onclick=()=>{
  try{
   const route=materializeProjectTemplate(templateDraft),token=Symbol();
   templateRun={signature:signature(templateDraft,templateValues(templateDraft).values),route,token};
   $('dialog').close();
   addRoutes([{...route,files:{...route.files},changed:true,[templateRouteToken]:token}]);
  }catch(e){issue(e)}
 };
 show();
}
