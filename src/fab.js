'use strict';
const fabKinds=[
 ['Плавка|Melt|熔炼','Код шихты|Charge code|炉料代码'],
 ['Слиток|Ingot|晶锭','Номер затравки|Seed number|籽晶编号'],
 ['Заготовка|Blank|毛坯','Позиция реза|Cut position|切割位置'],
 ['Пластина|Wafer|晶圆','Метка выемки|Notch|缺口'],
 ['Поле|Field|曝光场','Индексы|Indices|索引'],
 ['Кристалл|Die|裸片','Координаты|Coordinates|坐标'],
 ['Корпус|Package|封装','Код сборки|Assembly code|组装编号'],
 ['Плата|Board|电路板','Позиция|Designator|位号'],
 ['Модуль|Module|模块','Серийный номер|Serial number|序列号'],
 ['Образец|Sample|样品','Протокол|Protocol|报告编号']
];
const fabStates=['Черновик|Draft|草稿','На проверке|Review|审核中','Согласовано|Approved|批准','Выпущено|Released|发布'];
function fabJournal(){
 const history=new Map(),local=new Map(),log=[];
 const current=id=>history.get(id)?.at(-1);
 const keys=['name','value','parents','docs','state','start','end','idle','exception','owner','reason'];
 const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const diff=(a,b)=>keys.filter(k=>!equal(a[k],b[k])).map(k=>[k,a[k],b[k]]);
 const requireValue=(ok,msg)=>{if(!ok)throw new RangeError(msg)};
 const valid=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=160;
 const code=r=>JSON.stringify([r.site,r.area,r.kind,r.no]);
 function walk(ids,edges){
  const seen=new Set(ids);
  for(const id of seen)for(const next of edges(id))seen.add(next);
  return [...seen];
 }
 const trace=(id,k='parents')=>walk([id],i=>current(i)[k]);
 function apply(raw){
  const {id,site,area,no,kind,base,name,value,state,start,end,idle=0,parents=[],docs=[],exception='',owner='',reason=''}=raw;
  const old=current(id),rev=(old?.rev||0)+1;
  requireValue([id,site,area,no,name,value].every(valid)&&Number.isInteger(kind)&&fabKinds[kind],'Паспорт неполный|Incomplete passport|资料不完整');
  const row={id,site,area,no,kind,base,name,value,state,start,end,idle,parents,docs,exception,owner,reason,rev};
  if(base!==rev-1){
   const err=new RangeError('Конфликт ревизий|Revision conflict|版本冲突');
   err.conflicts=old?diff(old,row):[];throw err;
  }
  requireValue(old?code(old)===code(row):!local.has(code(row)),'Номер или площадка|Number or site|编号或厂区');
  requireValue(Number.isInteger(state)&&state>=0&&state<=3&&(old?state===0||state===old.state+1:state===0),'Проверьте согласование|Check approval order|检查审核顺序');
  if(state>0)requireValue(diff(row,old).every(([k])=>k==='state'),'Изменения требуют черновика|Edit as draft first|请先保存草稿');
  requireValue([start,end,idle].every(Number.isFinite)&&start>=0&&end>=start&&idle>=0&&idle<=end-start,'Интервал, мин|Interval, min|时间区间');
  requireValue([exception,reason,owner].every(x=>x==='')||[exception,reason,owner].every(valid),'Причина и ответственный|Reason and owner|原因和负责人');
  for(const k of ['parents','docs']){
   const list=row[k];
   requireValue(Array.isArray(list)&&new Set(list).size===list.length&&list.every(i=>current(i)&&i!==id&&!trace(i,k).includes(id)),'Цикл или неизвестный ID|Cycle or missing ID|循环或未知编号');
   row[k]=Object.freeze(list.slice());
  }
  if(!old){history.set(id,[]);local.set(code(row),id)}
  history.get(id).push(Object.freeze(row));log.push(row);
 }
 function batch(rows){
  const mark=log.length;
  try{for(const r of rows)apply(r)}
  catch(e){
   while(log.length>mark){
    const row=log.pop(),h=history.get(row.id);h.pop();
    if(!h.length){history.delete(row.id);local.delete(code(row))}
   }
   throw e;
  }
 }
 function dies(issue){
  const hits=new Set(),relations=new Map();
  // Include historic revisions so a corrected document cannot hide a prior exposure.
  for(const r of log){
   if(issue&&r.exception===issue)hits.add(r.id);
   for(const p of r.parents){
    if(!relations.has(p))relations.set(p,new Set());
    relations.get(p).add(r.id);
   }
  }
  const ids=[...hits];
  for(const linked of walk(ids,x=>current(x).parents))if(current(linked).kind===5)hits.add(linked);
  return [...new Set([...hits,...walk(ids,x=>relations.get(x)||[])])].filter(i=>current(i).kind===5);
 }
 function timeline(id){
  let end=0;
  return trace(id).map(current).sort((a,b)=>a.start-b.start).map((r,i)=>{
   const gap=i?Math.max(0,r.start-end):0;
   end=Math.max(end,r.end);
   return {id:r.id,start:r.start,end:r.end,idle:r.idle,gap};
  });
 }
 const page=(i,size=50)=>log.slice(i*size,(i+1)*size);
 function exchange(){
  const aliases=new Map([...history.keys()].map((id,i)=>[id,'F'+(i+1)]));
  return {format:'RFEStudio-fab-example/1',records:[...history.keys()].map(id=>{
   const r=current(id);
   return {id:aliases.get(id),kind:r.kind,rev:r.rev,state:r.state,parents:r.parents.map(i=>aliases.get(i)),docs:r.docs.map(i=>aliases.get(i))};
  })};
 }
 return {batch,trace,current,diff,dies,timeline,page,exchange,version:(id,n)=>history.get(id)?.[n-1],
  ids:()=>[...history.keys()],snapshot:()=>log.slice(),get length(){return log.length}};
}
function fabDemo(){
 return fabKinds.map((_,kind)=>({id:'B'+(kind+1),kind,site:'BSU',area:'A',no:'001',name:'B'+(kind+1),
  value:['Si-01','S12','14 mm','0°','2,4','4,8','PK7','U1','M64','P11'][kind],state:0,base:0,
  start:kind*15,end:kind*15+12,idle:kind===3?4:0,parents:kind?['B'+kind]:[],docs:kind?['B'+kind]:[]}));
}
