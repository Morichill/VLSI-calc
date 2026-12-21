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
 ['Образец|Sample|样品','Протокол|Protocol|报告编号'],
 ["Заказ|Order|订单", "срок сдачи|Due time, min|交期，分钟"],
 ["Разделение партии|Lot split|拆批", "список дочерних партий|Child lots|子批次"],
 ["Объединение партий|Lot merge|合批", "состав входа|Input lots|输入批次"],
 ["Очередь печи|Furnace queue|炉队列", "приоритет|Priority|优先级"],
 ["Загрузка кассеты|Cassette loading|晶圆盒装载", "номер слота|Slot number|槽位"],
 ["Переналадка|Changeover|换型", "тип предыдущего рецепта|Previous recipe|原配方"],
 ["Ожидание после очистки|Post-clean wait|清洗后等待", "предельное время|Maximum wait, min|最长时间，分钟"],
 ["Повтор операции|Rework|返工", "номер прохода|Pass number|次数"],
 ["Карантин|Quarantine|隔离", "основание блокировки|Hold reason|原因"],
 ["Списание|Scrap|报废", "причина выбытия|Scrap reason|原因"],
 ["Ростовая установка|Growth chamber|生长炉", "версия тигля|Crucible version|坩埚版本"],
 ["Пила|Saw|切割机", "код полотна|Blade code|刀片编号"],
 ["Полировальник|Polisher|抛光机", "партия суспензии|Slurry lot|浆料批次"],
 ["Мокрая станция|Wet bench|湿法台", "возраст ванны|Bath age|槽液龄"],
 ["Сканер|Scanner|光刻机", "комплект оптики|Optics set|光学组件"],
 ["Имплантер|Implanter|注入机", "источник ионов|Ion source|离子源"],
 ["Реактор|Reactor|反应器", "история стенок|Wall history|腔壁记录"],
 ["Установка отжига|Annealer|退火炉", "калибровка пирометра|Pyrometer calibration|高温计校准"],
 ["Зондовая станция|Probe station|探针台", "карта игл|Probe card|探针卡"],
 ["Климатическая камера|Climate chamber|环境箱", "рабочий объём|Working volume|工作容积"],
 ["Набор масок|Mask set|掩膜组", "хеш слоёв|Layer hash|层哈希"],
 ["Карта материалов|Materials|材料", "версия констант|Constants version|常数版本"],
 ["Спецификация процесса|Process specification|工艺规范", "номер допуска|Tolerance ID|公差编号"],
 ["Сетка расчёта|Mesh|网格", "версия генератора|Generator version|生成器版本"],
 ["Модель прибора|Device model|器件模型", "вариант уравнений|Equation set|方程组"],
 ["Угловая модель|Corner model|工艺角模型", "метка режима|Corner|工作角"],
 ["Набор нагрузок|Loads|负载", "версия профиля|Profile version|工况版本"],
 ["Тестовая программа|Test program|测试程序", "ревизия векторов|Vector revision|向量版本"],
 ["Эталонный прогон|Reference run|参考运行", "код решателя|Solver ID|求解器编号"],
 ["Акт выпуска|Release record|发布记录", "подпись ответственного|Signatory|签署人"],
 ["План запуска|Launch plan|投产计划", "количество пластин|Wafer count|晶圆数"],
 ["Рецепт на станке|Tool recipe|机台配方", "контрольная сумма|Checksum|校验和"],
 ["Факт обработки|Operation record|加工记录", "метка времени|Timestamp|时间戳"],
 ["Телеметрия|Telemetry|遥测", "часовой пояс|Time zone|时区"],
 ["Карта дефектов|Defect map|缺陷图", "система координат|Coordinate system|坐标系"],
 ["Результат инспекции|Inspection|检验", "класс годности|Grade|等级"],
 ["Передача в сборку|Assembly transfer|转入装配", "состав лотка|Tray contents|托盘内容"],
 ["Отгрузка|Shipment|出货", "номер контейнера|Container ID|集装箱编号"],
 ["Возврат с эксплуатации|Field return|现场退货", "наработка|Operating time|运行时间"],
 ["Вскрытие корпуса|Decapsulation|开封", "идентификатор снимка|Image ID|图像编号"]
];
const fabStates=['Черновик|Draft|草稿','На проверке|Review|审核中','Согласовано|Approved|批准','Выпущено|Released|发布'];
function fabJournal(){
 const history=new Map(),local=new Map(),messages=new Map(),log=[];
 const current=id=>history.get(id)?.at(-1);
 const keys=['name','value','parents','docs','state','start','end','idle','exception','owner','reason','tool','recipe','availability','budget','blocks','unit','payload'];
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
  const positive=v=>Number.isSafeInteger(+v)&&+v>0;
  if(kind>=10&&kind<20){
   const {tool,recipe}=raw;
   requireValue(valid(tool)&&valid(recipe)&&end>start,'Станок, рецепт и длительность|Tool, recipe and duration|机台、配方和时间');
   if([10,13,16].includes(kind))requireValue(Number.isFinite(+value)&&+value>=0,'Число ≥ 0|Number ≥ 0|数字 ≥ 0');
   if([14,17].includes(kind))requireValue(positive(value),'Целое > 0|Integer > 0|正整数');
   if([11,12].includes(kind)){
    const lots=value.split(',').map(s=>s.trim());
    requireValue(lots.length>=2&&lots.every(valid)&&new Set(lots).size===lots.length,'Нужны разные партии|Distinct lots required|需要不同批次');
   }
   Object.assign(row,{tool,recipe});
  }else if(kind>=20&&kind<30){
   const {availability,budget,blocks=''}=raw;
   requireValue(['ready','service','offline'].includes(availability)&&Number.isFinite(budget)&&budget>=0,'Состояние и ресурс|State and budget|状态和寿命');
   requireValue(typeof blocks==='string'&&(!blocks||blocks.split(',').every(span=>{
    const pair=span.trim().split('-');
    return pair.length===2&&pair.every(s=>s.trim()&&Number.isFinite(+s))&&+pair[0]>=0&&+pair[1]>+pair[0];
   })),'Окна ТО 10-20,40-60|Maintenance 10-20,40-60|维护 10-20,40-60');
   Object.assign(row,{availability,budget,blocks});
  }else if(kind>=30){
   requireValue(typeof raw.payload==='string'&&raw.payload.trim()&&raw.payload.length<=32000,'Укажите данные|Provide data|请填写数据');
   row.payload=raw.payload;
   if(kind>=40){
    requireValue(valid(raw.message)&&valid(raw.unit),'Нужны ID сообщения и единица|Message ID and unit required|消息编号和单位');
    if(kind===40)requireValue(positive(value),'Количество пластин|Wafer count|晶圆数');
    if(kind===48)requireValue(Number.isFinite(+value)&&+value>=0,'Наработка ≥ 0|Operating time ≥ 0|运行时间 ≥ 0');
    Object.assign(row,{message:raw.message,unit:raw.unit});
    const seen=messages.get(row.message);
    if(seen){
     requireValue(Object.keys(row).every(k=>k==='rev'||equal(row[k],seen[k])),'Конфликт ID сообщения|Message ID conflict|消息编号冲突');
     return;
    }
   }
  }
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
  if(kind>=30){
   const source=raw.restoredFrom!=null&&kind<40?history.get(id)?.[raw.restoredFrom-1]:null;
   if(raw.restoredFrom!=null){
    requireValue(source&&Number.isInteger(raw.restoredFrom)&&!diff(row,source).some(([k])=>k!=='state'),'Снимок изменён|Modified snapshot|快照已更改');
    row.restoredFrom=source.rev;
   }
   row.links=source?source.links:state>0?old.links:Object.freeze([...new Set([...parents,...docs])].map(i=>Object.freeze([i,current(i).rev])));
  }
  if(row.message)messages.set(row.message,row);
  if(!old){history.set(id,[]);local.set(code(row),id)}
  history.get(id).push(Object.freeze(row));log.push(row);
 }
 function restore(id,n){
  const r=history.get(id)?.[n-1],prev=current(id);
  requireValue(r&&r.kind>=30&&r.kind<40,'Ревизия|Revision|版本');
  const copy={...r,base:prev.rev,state:0,restoredFrom:n};
  batch([copy]);
  return current(id);
 }
 function batch(rows){
  const mark=log.length;
  try{for(const r of rows)apply(r)}
  catch(e){
   while(log.length>mark){
    const row=log.pop(),h=history.get(row.id);h.pop();
    if(row.message)messages.delete(row.message);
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
   for(const p of [...r.parents,...r.docs,...(r.tool?[r.tool]:[])]){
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
 return {restore,batch,trace,current,diff,dies,timeline,page,exchange,version:(id,n)=>history.get(id)?.[n-1],
  ids:()=>[...history.keys()],snapshot:()=>log.slice(),get length(){return log.length}};
}
function fabDemo(){
 return fabKinds.slice(0,10).map((_,kind)=>({id:'B'+(kind+1),kind,site:'BSU',area:'A',no:'001',name:'B'+(kind+1),
  value:['Si-01','S12','14 mm','0°','2,4','4,8','PK7','U1','M64','P11'][kind],state:0,base:0,
  start:kind*15,end:kind*15+12,idle:kind===3?4:0,parents:kind?['B'+kind]:[],docs:kind?['B'+kind]:[]}));
}

// Non-preemptive planning. All times are minutes on the route clock.
function fabDispatch(j){
 const tools=new Map(),pending=new Map(),result=new Map();
 for(const id of j.ids()){
  const r=j.current(id);
  if(r.kind>=20&&r.kind<30){
   const blocks=r.blocks?r.blocks.split(',').map(span=>span.split('-').map(Number)).sort((a,b)=>a[0]-b[0]):[];
   tools.set(id,{r,blocks,free:0,recipe:'',used:0});
  }else if(r.kind>=10&&r.kind<20)pending.set(id,r);
 }
 const rejected=(r,status)=>({id:r.id,tool:r.tool,recipe:r.recipe,status,start:null,end:null});
 // A min-heap of releases and tool wakeups. Each tool also owns a priority queue.
 // Releases at the same instant are processed before a tool selects a waiting job.
 function heap(less){
  const data=[];
  return {
   get size(){return data.length},
   push(x){
    let i=data.length;
    while(i>0){
     const p=(i-1)>>1;if(!less(x,data[p]))break;
     data[i]=data[p];i=p;
    }
    data[i]=x;
   },
   pop(){
    const first=data[0],x=data.pop();
    if(data.length){
     let i=0;
     while(2*i+1<data.length){
      let c=2*i+1;
      if(c+1<data.length&&less(data[c+1],data[c]))c++;
      if(!less(data[c],x))break;
      data[i]=data[c];i=c;
     }
     data[i]=x;
    }
    return first;
   }
  };
 }
 const events=heap((a,b)=>a.at<b.at||a.at===b.at&&(a.type<b.type||a.type===b.type&&a.index<b.index));
 const children=new Map(),remaining=new Map(),origins=new Map(),failed=new Set();
 let index=0;
 for(const tool of tools.values()){
  tool.queue=heap((a,b)=>a.priority>b.priority||a.priority===b.priority&&a.index<b.index);
  tool.block=0;
 }
 function admit(id){
  const r=pending.get(id);
  events.push({at:Math.max(r.start,origins.get(id)),type:0,index:index++,id});
 }
 function wake(tool,at){
  if(tool.queued)return;
  tool.queued=true;
  events.push({at:Math.max(at,tool.free),type:1,index:index++,tool});
 }
 function finish(r,out){
  result.set(r.id,out);
  for(const id of children.get(r.id)||[]){
   if(out.end===null)failed.add(id);
   else origins.set(id,Math.max(origins.get(id),out.end));
   remaining.set(id,remaining.get(id)-1);
   if(!remaining.get(id))admit(id);
  }
 }
 for(const r of pending.values()){
  let count=0,origin=0;
  for(const id of r.parents){
   if(pending.has(id)){
    if(!children.has(id))children.set(id,[]);
    children.get(id).push(r.id);count++;
   }else origin=Math.max(origin,j.current(id).end);
  }
  origins.set(r.id,origin);remaining.set(r.id,count);
  if(!count)admit(r.id);
 }
 while(events.size){
  const event=events.pop(),at=event.at;
  if(event.type===0){
   const r=pending.get(event.id),tool=tools.get(r.tool);
   let reason;
   if(failed.has(r.id))reason='dependency';
   else if(r.kind===18)reason='hold';
   else if(r.kind===19)reason='scrap';
   else if(!tool)reason='missing';
   else if(tool.r.site!==r.site||tool.r.area!==r.area)reason='site';
   else if(tool.r.availability!=='ready')reason=tool.r.availability;
   if(reason){finish(r,rejected(r,reason));continue}
   tool.queue.push({r,index:event.index,priority:r.kind===13?+r.value:0});
   wake(tool,at);
   continue;
  }
  const tool=event.tool;
  tool.queued=false;
  while(tool.block<tool.blocks.length&&tool.blocks[tool.block][1]<=at)tool.block++;
  const block=tool.blocks[tool.block];
  while(tool.queue.size){
   const job=tool.queue.pop(),r=job.r,duration=r.end-r.start,origin=origins.get(r.id);
   let reason;
   if(tool.used+duration>tool.r.budget)reason='budget';
   else if(r.kind===16&&at-(r.parents.length?origin:r.start)>+r.value)reason='expired';
   else if(r.kind===15&&tool.recipe&&tool.recipe!==r.value)reason='recipe';
   if(reason){finish(r,rejected(r,reason));continue}
   if(block&&at+duration>block[0]){
    events.push({at:block[1],type:0,id:r.id,index:job.index});
    continue;
   }
   tool.free=at+duration;tool.used+=duration;tool.recipe=r.recipe;
   finish(r,{id:r.id,tool:r.tool,recipe:r.recipe,status:'ok',start:at,end:tool.free,
    origin,priority:job.priority,wait:at-Math.max(r.start,origin),slot:r.kind===14?+r.value:null,
    due:r.kind===10?+r.value:null,late:r.kind===10?Math.max(0,tool.free-r.value):null,
    remaining:tool.r.budget-tool.used,revision:r.rev,toolRevision:tool.r.rev});
   if(tool.queue.size)wake(tool,tool.free);
   break;
  }
 }
 if(result.size!==pending.size)throw new RangeError('Цикл|Cycle|循环');
 return [...result.values()];
}

function fabLineDemo(){
 const base={site:'BSU',area:'A',state:0,base:0,start:0,end:10,idle:0,parents:[],docs:[]};
 const row=(id,kind,value,extra)=>({...base,kind,id,name:id,no:id,value,...extra});
 const tool={tool:'R1',recipe:'SiC'};
 return [
  row('R1',26,'SiC-07',{availability:'ready',budget:60,blocks:'12-24'}),
  row('Q1',13,'1',tool),row('Q2',13,'5',tool),row('Q3',10,'40',{...tool,parents:['Q1']}),
  row('Q4',16,'8',{...tool,parents:['Q2']}),
  row('CFG',32,'TOL-1',{docs:['Q2'],payload:'T = 950 ± 5 K'}),
  row('EV1',43,'UTC',{docs:['CFG'],message:'MSG-001',unit:'K',payload:'951.4'})
 ];
}
