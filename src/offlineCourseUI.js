'use strict';

courseLab({
 name:'offlineCourse',title:'Работа в аудитории без сети|Offline classroom|离线课堂',
 hint:'Откройте пакет курса. Проверка читает встроенные задания и сверяет SHA-256 архива. Внешние ссылки доступны отдельно.|Open a course package. The check reads embedded exercises and verifies archive SHA-256. External links are listed separately.|打开课程包。检查会读取嵌入练习并核对归档 SHA-256。外部链接另列。',
 fields:[['spec','Пакет курса · JSON|Course package · JSON|课程包 · JSON',/*OFFLINE_COURSE_EXAMPLE*/'']],
 file:'spec',fileLimit:offlineCourseLimit,
 manual:true,
 setup({calculate}){
  // The initial check is local. Imports use the same path as the Calculate button.
  queueMicrotask(()=>{if($('offlineCourse_spec')?.isConnected)calculate()});
 },
 async run({spec},signal){
  const r=await checkOfflineCourse(spec,signal);
  return {...r,input:undefined,exportable:false};
 },
 view(r){
  const t=labText;
  const rows=r.rows.map((row,i)=>{
   const state=row.state==='ready';
   const status=state?t('Готово|Ready|就绪'):t('Недоступно|Blocked|不可用')+' · '+row.error;
   const run=state?' <button data-offline-index="'+i+'">'+t('Открыть|Open|打开')+'</button>':'';
   return '<li data-course-id="'+esc(row.id)+'" data-state="'+row.state+'"><strong>'+esc(row.title)+
    '</strong> · '+esc(status)+run+'</li>';
  }).join('');
  const links=r.archive.links.map(link=>'<li><a data-studio-link href="'+esc(link.url)+'" target="_blank" rel="noopener noreferrer">'+
   esc(link.title)+'</a></li>').join('');
  return '<div id="offlineCourseSummary" data-ready="'+r.ready+'" data-total="'+r.rows.length+'"><p>'+
   esc(r.archive.title)+'</p>'+labMetrics({[t('Готовые работы|Ready exercises|就绪练习')]:r.ready+'/'+r.rows.length})+
   '</div><ul id="offlineCourseWorks">'+rows+'</ul>'+
   (links?'<p>'+t('Внешние ссылки · нужна сеть|External links · network required|外部链接 · 需要网络')+
    '</p><ul id="offlineCourseLinks">'+links+'</ul><p id="offlineCourseLinkError" role="status"></p>':'')+
   (r.ready===r.rows.length?'<button id="offlineCourseArchive">'+t('Архив курса · JSON|Course archive · JSON|课程归档 · JSON')+
   ' ↓</button>':'');
 },
 mount(r){
  if($('offlineCourseLinks'))bindStudioLinks($('offlineCourseLinks'),$('offlineCourseLinkError'));
  if($('offlineCourseArchive'))$('offlineCourseArchive').onclick=()=>download(
   r.archive.source.id+'.vlsi-course.json',JSON.stringify(r.archive),'application/json');
  for(const button of $('offlineCourseWorks').querySelectorAll('[data-offline-index]')){
   button.onclick=()=>{
    const work=r.archive.works[Number(button.dataset.offlineIndex)];
    const sheet=courseSheets[work.tool+'Lab'];
    const fields=sheet.fields.map(field=>field[0]==='spec'?[field[0],field[1],work.text]:field);
    labSheet({...sheet,fields});
   };
  }
 }
});
