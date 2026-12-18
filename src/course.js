'use strict';
strings.course='Практикум|Course|实验课';
const courseSheets=Object.create(null);
function courseLab(sheet){courseSheets[sheet.name+'Lab']={...sheet,course:true}}
function courseMenu(target){labMenu(target,courseSheets)}
$('course').onclick=()=>labSheet(courseSheets.guidedLab);
function courseRead(c){
 if(!c)return;
 labCheck(typeof c==='object'&&!Array.isArray(c)&&JSON.stringify(c).length<=4000000);
 return {lesson:c.lesson,assignment:c.assignment,book:c.book};
}
function courseSave(key,v){
 const d=docs[active];d.course??={};d.course[key]=v;scheduleDraft();
}
function courseLink(id,label,handler){
 const node=rsButton(id,label,handler);
 node.type='button';return node;
}
const courseField=(key,title,options)=>[key,title,options.map(v=>Array.isArray(v)?v:[v,v])];
const courseYN=[['yes','Да|Yes|是'],['no','Нет|No|否']];
