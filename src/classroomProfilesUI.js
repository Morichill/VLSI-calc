'use strict';

const classroomProfileTitle='Учебная смена профилей|Classroom profiles|课堂配置切换';
const classroomRoleLabels={student:'Студент|Student|学生',teacher:'Преподаватель|Teacher|教师',researcher:'Исследователь|Researcher|研究者'};
const classroomResumeLabels={ask:'Показать восстановление|Show recovery|显示恢复',workspace:'Открыть рабочее окно|Open workspace|打开工作区'};

function showClassroomProfiles(){
 const t=labText,base=t('Основной профиль|Default profile|默认配置');
 const sample=/*CLASSROOM_PROFILE_EXAMPLE*/'';
 dialog(t(classroomProfileTitle),'<div id="classroomProfilesRoot"><p id="classroomContext" data-active="'+
  esc(classroomProfile?.id??'default')+'"></p><div id="classroomProfileList"></div>'+
  '<label class="labWide">'+t('Параметры нового профиля · JSON|New profile settings · JSON|新配置设置 · JSON')+
  '<textarea id="classroomProfileSpec" rows="8" maxlength="'+classroomProfileLimit+'" spellcheck="false">'+esc(sample)+'</textarea></label>'+
  '<div class="measureTools"><button id="classroomProfileAdd">'+t('Добавить профиль|Add profile|添加配置')+'</button>'+
  '<label>'+t('Открыть JSON|Open JSON|打开 JSON')+' <input id="classroomProfileOpen" type="file" accept=".json"></label>'+
  '<button id="classroomProfileExport">'+t('Настройки активного профиля · JSON|Active profile settings · JSON|当前配置设置 · JSON')+' ↓</button></div>'+
  '<p id="classroomProfileError" role="alert"></p></div>');
 const root=$('classroomProfilesRoot'),input=$('classroomProfileSpec'), picker=$('classroomProfileOpen');
 const error=$('classroomProfileError'),list=$('classroomProfileList');
 const showError=e=>{
  error.textContent=e.message==='profile.exists'?t('Профиль с таким идентификатором уже существует.|That profile ID already exists.|此配置 ID 已存在。')+' · '+e.message:e.message;
 };
 const select=id=>{
  try{
   commitFields();
   const dirty=pendingProjectChanges();
   if(dirty)scheduleDraft();
   saveDraft();
   if(savingProject||(dirty&&draftPending)){
    throw new RangeError(t('Сохраните текущий проект перед переключением.|Save the current project before switching.|切换前请保存当前项目。'));
   }
   if(id)localStorage.setItem(classroomActiveKey,id);
   else localStorage.removeItem(classroomActiveKey);
   // This navigation is safe only after preserving the current profile.
   profileReload=true;
   location.reload();
  }catch(e){showError(e)}
 };
 const render=()=>{
  const p=classroomProfile,description=p?p.label+' · '+t(classroomRoleLabels[p.role])+' · '+t(classroomResumeLabels[p.resume]):base;
  $('classroomContext').textContent=description+' · '+projectName+' · '+t('Маршрутов|Routes|流程数')+' '+docs.length;
  list.replaceChildren();
  let profiles=[];
  try{profiles=classroomProfiles(localStorage)}catch(e){showError(e)}
  for(const entry of [{id:'',label:base},...profiles]){
   const button=document.createElement('button');
   button.dataset.classroomId=entry.id||'default';button.textContent=entry.label+
    (entry.role?' · '+t(classroomRoleLabels[entry.role]):'');
   button.disabled=(p?.id??'')===entry.id;
   button.onclick=()=>select(entry.id);list.append(button);
  }
  $('classroomProfileExport').disabled=!p;
 };
 $('classroomProfileAdd').onclick=()=>{
  try{addClassroomProfile(localStorage,input.value);error.textContent='';render()}
  catch(e){showError(e)}
 };
 picker.onchange=async()=>{
  const file=picker.files[0];if(!file)return;
  input.value='';error.textContent='';
  try{
   if(file.size>classroomProfileLimit)throw new RangeError('size');
   const raw=await file.text();if(!root.isConnected||picker.files[0]!==file)return;
   input.value=JSON.stringify(readClassroomProfile(raw),null,2);
  }catch(e){if(root.isConnected&&picker.files[0]===file)showError(e)}
 };
 $('classroomProfileExport').onclick=()=>{
  if(!classroomProfile)return;
  const settings={...classroomProfile,locale:classroomProfileLocales[lang],autosave:automatic,contrast:access.contrast};
  download(settings.id+'.vlsi-profile.json',JSON.stringify(settings,null,2),'application/json');
 };
 render();
}

courseLab({name:'classroomProfiles',title:classroomProfileTitle,open:showClassroomProfiles});
