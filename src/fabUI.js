'use strict';
researchLab({name:'fab',title:'Происхождение партии|Lot genealogy|批次追踪',
 hint:'Учебный маршрут. Время в минутах от запуска. До закрытия сохраните журнал в JSON.|Demo route. Minutes since launch. Save the JSON journal before closing.|示例流程。时间单位为分钟。关闭前请保存 JSON。',
 fields:[],run:()=>({}),view:()=>'<div id="fabEditor"></div>',
 mount(){
  $('sheetRun').hidden=$('sheetCSV').hidden=true;
  $('sheetRoot').oninput=null;
  $('sheetJSON').onclick=()=>download('fab.json',JSON.stringify(j.snapshot()),'application/json');
  let j=fabJournal(),page=0,base=0;
  j.batch(fabDemo());
  const t=labText,editor=$('fabEditor'),get=k=>$('fab_'+k);
  const fields={id:'ID',kind:'Объект|Object|对象',name:'Имя|Name|名称',site:'Фабрика|Fab|工厂',area:'Участок|Area|区域',no:'Номер|Number|编号',value:'',parents:'Предки · ID,ID|Parents · ID,ID|父项 · ID,ID',docs:'Документы · ID,ID|Documents · ID,ID|文件 · ID,ID',start:'Начало|Start|开始',end:'Конец|End|结束',idle:'Простой|Idle|空闲',state:'Состояние|State|状态',exception:'Исключение|Issue|异常',reason:'Причина|Reason|原因',owner:'Ответственный|Owner|负责人'};
  Object.assign(fields,{tool:'ID станка|Tool ID|机台编号',recipe:'Рецепт|Recipe|配方',availability:'Доступность|Availability|可用性',
   budget:'Ресурс, мин|Budget, min|寿命，分钟',blocks:'ТО, мин · 12-24,60-90|Service, min · 12-24,60-90|维护，分钟 · 12-24,60-90',
   payload:'Данные|Payload|数据',message:'ID сообщения|Message ID|消息编号',unit:'Единица|Unit|单位'});
  const select=(k,list)=>'<select id="fab_'+k+'">'+list.map((s,i)=>opt(String(i),t(s))).join('')+'</select>';
  const btn=(k,s)=>'<button id="fab_'+k+'">'+t(s)+'</button>';
  editor.innerHTML='<div class="measureTools">'+btn('demo','Добавить пример очереди|Add queue example|添加队列示例')+
   btn('plan','Диспетчер|Schedule|调度')+btn('export','План JSON ↓|Schedule JSON ↓|调度 JSON ↓')+
   btn('restore','Восстановить снимок|Restore snapshot|恢复快照')+'</div><div id="fab_schedule"></div><div class="measureTools">'+btn('new','Создать|New|新增')+btn('save','Записать ревизию|Save revision|保存版本')+
   btn('share','Пример RFEStudio ↓|RFEStudio example ↓|RFEStudio 示例 ↓')+'</div><div class="labGrid">'+
   Object.entries(fields).map(([k,label])=>'<label><span id="fab_label'+k+'">'+t(label)+'</span>'+
    (k==='kind'?select(k,fabKinds.map(v=>v[0])):k==='state'?select(k,fabStates):
     k==='availability'?'<select id="fab_availability">'+['ready','service','offline'].map((v,i)=>opt(v,t(['Готов|Ready|就绪','Обслуживание|Service|维护','Отключён|Offline|离线'][i]))).join('')+'</select>':
     k==='payload'?'<textarea id="fab_payload" rows="3" maxlength="32000"></textarea>':'<input id="fab_'+k+'" type="'+(['start','end','idle','budget'].includes(k)?'number':'text')+'">')+'</label>').join('')+
   '</div><div class="measureTools">'+t('Сравнить с|Compare with|比较')+'<input id="fab_other" list="fab_choices" placeholder="ID"><datalist id="fab_choices"></datalist></div><div id="fab_report"></div>'+
   '<div class="measureTools">'+btn('prev','←')+'<span id="fab_count"></span>'+btn('next','→')+'</div><div id="fab_log"></div>'+
   '<p>'+t('Открыть журнал JSON вместо текущего|Replace journal from JSON|从 JSON 替换日志')+' <input type="file" id="fab_open" accept=".json"></p>'+
   '<details><summary>'+t('Добавить пакет JSON|Append JSON batch|追加 JSON 批次')+'</summary><textarea id="fab_batch" rows="4" style="width:100%"></textarea>'+btn('apply','Применить|Apply|应用')+'</details>';
  const table=rows=>'<table><tbody>'+rows.map(a=>'<tr>'+a.map(v=>'<td>'+esc(String(v))+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
  function guard(f){
   $('sheetError').textContent='';
   try{f()}catch(e){
    $('sheetError').textContent=t(e.message)+(e.conflicts?' '+JSON.stringify(e.conflicts):'');
   }
  }
  function report(r){
   const b=j.current(get('other').value);
   get('report').innerHTML=(r.links?'<p>'+esc(r.links.map(([id,n])=>id+' v'+n).join(' · '))+'</p>':'')+labMetrics({'rev':r.rev, [t('Документы|Documents|文件')]:j.trace(r.id,'docs').join(' ← '),
    [t('Кристаллы под риском|Affected dies|受影响裸片')]:j.dies(r.exception).join(', ')||'—'})+
    (b?table(j.diff(r,b)):'')+
    table([['ID',t(fields.start),t(fields.end),t(fields.idle),t('Нет данных|Gap|无数据')],...j.timeline(r.id).map(Object.values)]);
   const line=j.timeline(r.id),max=Math.max(1,...line.map(x=>x.end));
   get('report').innerHTML+='<svg width="100%" viewBox="0 0 760 '+(22*line.length)+'">'+line.map((x,i)=>
    '<text x="0" y="'+(22*i+15)+'">'+esc(x.id.slice(0,12))+'</text>'+
    [[x.start-x.gap,x.gap,'#b5c3cc'],[x.start,x.end-x.start-x.idle,'#08786d'],[x.end-x.idle,x.idle,'#cf792b']].map(([a,d,c])=>
     '<rect x="'+(120+630*a/max)+'" y="'+22*i+'" width="'+630*d/max+'" height="16" fill="'+c+'"/>').join('')).join('')+'</svg>'+
    '<small>'+t('Серый — пропуск, оранжевый — суммарный простой в конце полосы|Grey = gap, orange = total idle shown at end|灰色为缺失，橙色为累计空闲')+'</small>';
  }
  get('kind').onchange=()=>{
   const k=+get('kind').value;
   get('labelvalue').textContent=t(fabKinds[k][1]);
   for(const [field,show] of Object.entries({tool:k>=10&&k<20,recipe:k>=10&&k<20,availability:k>=20&&k<30,
    budget:k>=20&&k<30,blocks:k>=20&&k<30,payload:k>=30,message:k>=40,unit:k>=40})){
    get(field).parentElement.style.display=show?'':'none';
   }
   get('restore').disabled=!base||k<30||k>=40;
   if(k>=20&&k<30&&!get('availability').value)get('availability').value='ready';
  };
  function edit(r){
   base=r.rev||0;
   for(const k in fields){
    get(k).value=r[k]??'';
    get(k).disabled=!!base&&['id','kind','site','area','no'].includes(k);
   }
   get('kind').onchange();
   get('other').value='';get('choices').innerHTML='<option value="">—</option>'+j.page(page,25).filter(x=>x.id!==r.id).map(x=>'<option>'+esc(x.id)+'</option>').join('');
   get('other').onchange=()=>{if(base)report(r)};
   if(base)report(r);else get('report').replaceChildren();
  }
  function draw(){
   get('prev').disabled=!page;get('next').disabled=(page+1)*25>=j.length;
   get('count').textContent=(page*25+1)+'–'+Math.min(j.length,(page+1)*25)+' / '+j.length;
   const box=get('log');box.replaceChildren();
   for(const r of j.page(page,25)){
    const b=document.createElement('button');b.textContent=r.id+' · '+r.name+' · v'+r.rev+' · '+t(fabStates[r.state]);b.onclick=()=>edit(r);box.append(b);
   }
  }
  function latest(){get('schedule').replaceChildren();page=Math.floor((j.length-1)/25);draw();edit(j.page(j.length-1,1)[0])}
  get('prev').onclick=()=>{page--;draw()};get('next').onclick=()=>{page++;draw()};
  get('new').onclick=()=>edit({id:crypto.randomUUID(),kind:0,state:0,idle:0,site:get('site').value,area:get('area').value});
  get('save').onclick=()=>guard(()=>{
   const row={base};
   for(const k in fields){
    const v=get(k).value.trim();
    row[k]=['parents','docs'].includes(k)?v?v.split(',').map(x=>x.trim()):[]:
     ['kind','state','start','end','idle','budget'].includes(k)?v?Number(v):NaN:v;
   }
   j.batch([row]);latest();
  });
  get('demo').onclick=()=>guard(()=>{j.batch(fabLineDemo());latest();get('plan').click()});
  get('restore').onclick=()=>guard(()=>{j.restore(get('id').value,base);latest()});
  get('plan').onclick=()=>guard(()=>{
   const plan=fabDispatch(j);
   let start=0;
   const statuses={ok:'В плане|Scheduled|已排程',hold:'Карантин|Hold|隔离',scrap:'Списано|Scrapped|报废',
    site:'Другой участок|Wrong site|区域错误',missing:'Нет станка|Tool missing|无机台',dependency:'Зависимость|Blocked input|前序阻塞',
    service:'Обслуживание|Service|维护',offline:'Отключён|Offline|离线',expired:'Ожидание превышено|Wait exceeded|等待超时',
    recipe:'Неверный рецепт|Recipe mismatch|配方不符',budget:'Нет ресурса|Budget exceeded|寿命不足'};
   function show(){
    get('schedule').innerHTML='<p>'+t('Предварительный план по последним версиям, включая черновики. Время в минутах.|Preview of latest versions including drafts. Times in minutes.|按最新版本预排，包括草稿。单位为分钟。')+'</p>'+
    (plan.length?table([['ID',t(fields.tool),t(fields.recipe),t(fields.state),t(fields.start),t(fields.end),t('Очередь|Wait|等待'),t('Просрочка|Late|逾期'),t('Остаток|Remaining|剩余')],
     ...plan.slice(start,start+50).map(a=>[a.id,a.tool,a.recipe,t(statuses[a.status]),a.start??'—',a.end??'—',a.wait??'—',a.late??'—',a.remaining??'—'])]):
     t('Добавьте пример очереди или свой заказ.|Add the queue example or an order.|添加示例或订单。'));
    if(plan.length>50){
     const navigation=document.createElement('div');
     navigation.className='measureTools';
     navigation.innerHTML=btn('earlier','←')+(start+1)+'–'+Math.min(start+50,plan.length)+' / '+plan.length+btn('later','→');
     get('schedule').append(navigation);
     get('earlier').disabled=!start;get('later').disabled=start+50>=plan.length;
     get('earlier').onclick=()=>{start-=50;show()};
     get('later').onclick=()=>{start+=50;show()};
    }
   }
   show();
  });
  get('export').onclick=()=>guard(()=>download('schedule.json',JSON.stringify(fabDispatch(j),null,2),'application/json'));
  get('apply').onclick=()=>guard(()=>{j.batch(JSON.parse(get('batch').value));latest()});
  get('share').onclick=()=>download('fab-example.json',JSON.stringify(j.exchange()),'application/json');
  get('open').onchange=async e=>{
   const f=e.target.files[0];if(!f)return;
   const data=await f.text();if(!editor.isConnected||e.target.files[0]!==f)return;
   guard(()=>{const fresh=fabJournal();fresh.batch(JSON.parse(data));labCheck(fresh.length);j=fresh;latest()});
  };
  latest();
 }});
