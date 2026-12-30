'use strict';
function rsSplit(line,sep){
 let quoted=false,v='',cols=[];
 for(let i=0;i<line.length;i++){
  const c=line[i];
  if(c==='"'){
   if(quoted&&line[i+1]==='"'){v+=c;i++}else quoted=!quoted;
  }else if(!quoted&&c===sep){cols.push(v.trim());v=''}else v+=c;
 }
 labCheck(!quoted);return [...cols,v.trim()];
}
function rsRead(text,sep){
 const lines=text.split(/\r\n?|\n/).map((text,index)=>({text,line:index+1})).filter(row=>row.text.trim());
 labCheck(lines.length>0);
 if(sep==='auto')sep=[';','\t',','].find(s=>rsSplit(lines[0].text,s).length>1);
 if(sep==='tab')sep='\t';
 labCheck(sep);
 const table=lines.map(row=>rsSplit(row.text,sep));
 labCheck(table[0].length<=128&&table.every(row=>row.length===table[0].length));
 return {sep,table,lines:lines.map(row=>row.line)};
}
function rsDecode(bytes,code){
 if(code==='auto')code=bytes[0]===255&&bytes[1]===254?'utf-16le':bytes[0]===254&&bytes[1]===255?'utf-16be':'utf-8';
 try{return {code,text:new TextDecoder(code,{fatal:true}).decode(bytes)}}
 catch(e){throw new RangeError('Кодировка|Encoding|编码')}
}
const rsColumns=[['x','X',1],['y','Y',2],['lo','−σ / ±σ',3],['hi','+σ',0],['wafer','Пластина|Wafer|晶圆',0],['die','Кристалл|Die|芯片',0]];
const measureMetadata={source:'Источник|Source|来源',author:'Автор|Author|作者',
 date:'Дата измерения|Measurement date|测量日期',license:'Лицензия или условия использования|Licence or terms of use|许可或使用条件'};
function measurementLineageView(r){
 if(!r.lineage)return '<small id="measurementLineage">'+
  labText('Происхождение не задано.|Provenance has not been supplied.|尚未填写来源。')+'</small>';
 const [source,transform]=r.lineage.nodes;
 const labels=[labText('Файл|File|文件'),labText('Преобразование|Transformation|转换'),labText('График|Plot|图表')];
 return '<section id="measurementLineage"><p>'+labels[0]+' '+esc(source.displayName)+' · '+esc(source.encoding)+
  ' → '+labels[1]+' '+esc(JSON.stringify(transform.columns))+' → '+labels[2]+' · µm / cm⁻³</p>'+
  labMetrics(Object.fromEntries(Object.entries(measureMetadata).map(([key,label])=>[labText(label),source[key]])))+
  rsTable(r.lineage.origins.map(({line},i)=>({row:i+1,line,x:r.rows[i].x,y:r.rows[i].y})))+
  '<button id="measurementPackage">measurement.vlsidata.json ↓</button><span id="measurementPackageStatus" role="status"></span></section>';
}
function measurementUnitView({units,rows}){
 const t=labText;
 const info=Object.fromEntries(Object.entries(units).map(([axis,d])=>[
  axis.toUpperCase(),profileUnitCatalog[d.sourceUnit].label+' → '+profileUnitCatalog[d.displayUnit].label+' · ×'+profileScale(d)
 ]));
 const source=t('источник|source|源'),display=t('отображение|display|显示');
 return '<section id="measureUnitView">'+labMetrics(info)+rsTable(rows.slice(0,5).map(r=>({
  ['X · '+source]:r.source.x,['X · '+display]:r.display.x,
  ['Y · '+source]:r.limit+String(r.source.y),['Y · '+display]:r.limit+String(r.display.y)
 })))+'<div class="actions"><button id="measureUnitJSON">profile-units.json ↓</button>'+
  '<button id="measureUnitCSV">profile-units.csv ↓</button></div></section>';
}
function trainingExportView(){
 const t=labText;
 return '<details id="trainingExport"><summary>'+t('Обезличивание учебных данных|De-identify training data|教学数据去标识化')+
  '</summary><p>'+t('Проверьте числовые данные перед публикацией. Исходный файл в пакет не входит.|Review numeric values before publishing. The package excludes the source file.|发布前请检查数值。数据包不含源文件。')+
  '</p><label>'+t('Имена пластин и кристаллов|Wafer and die names|晶圆与芯片名称')+
  ' <select id="trainingNames">'+opt('aliases',t('Псевдонимы|Aliases|别名'))+opt('remove',t('Удалить|Remove|移除'))+
  '</select></label><div id="trainingPreview"></div><button id="trainingSave" disabled>training-profile.json ↓</button></details>';
}
function mountTrainingExport(r){
 const t=labText,preview=$('trainingPreview'),save=$('trainingSave'),names=$('trainingNames');
 let payload;
 function show(){
  payload=null;save.disabled=true;
  try{
   payload=makeTrainingPackage(r,{sampleNames:names.value,author:'remove',absolutePaths:'remove'});
   const {fields}=payload.protocol;
   preview.innerHTML='<p>'+t('Поля публикации|Publication changes|发布变更')+' · '+esc(fields.join(', '))+'</p>'+
    rsTable(payload.rows.slice(0,5).map(({display,wafer,die,group})=>({wafer,die,group,...display})));
   save.disabled=false;
  }catch(e){preview.textContent=e.message}
 }
 const details=$('trainingExport');
 details.ontoggle=()=>{if(details.isConnected&&details.open)show()};
 names.oninput=e=>{e.stopPropagation();show()};
 save.onclick=()=>{if(payload)download('training-profile.json',JSON.stringify(payload,null,2)+'\n','application/json')};
}
researchLab({name:'measureImport',title:'Импорт измерений|Import measurements|导入测量',
 hint:'Номера столбцов от 1, 0 отключает поле. Проверьте предпросмотр перед расчётом. Авто выбирает UTF или Windows-1251.|Column numbers start at 1, 0 disables a field. Check preview before calculation. Auto tries UTF then Windows-1251.|列号从1开始，0表示禁用。计算前请检查预览。自动选择 UTF 或 Windows-1251。',
 fields:[['code','Кодировка|Encoding|编码',['auto','utf-8','windows-1251','gb18030','utf-16le','utf-16be'].map(x=>[x,x])],
 ['sep','Разделитель|Delimiter|分隔符',[['auto','Auto'],[';', ';'],[',',','],['tab','Tab']]],['skip','Пропуск строк|Skip rows|跳过行',1,0,50],
 ...rsColumns.map(([k,l,n])=>[k,l,n,k==='x'||k==='y'?1:0,128]),
 ['xu','X → µm',profileUnitOptions('x')],['yu','Y → cm⁻³',profileUnitOptions('y')],
 ['data','CSV / TSV','x;C;σ\n0,1;2,45e18;1,1e16\n0,1;2,44e18;1,2e16\n0,2;<2e16;1e15']],
 setup({id,invalidate}){
  const field=k=>$(id(k)),box=field('data');
  box.parentNode.insertAdjacentHTML('beforebegin','<input type="file" id="rawFile"><div class="labWide" id="rawPreview"></div>');
  $('sheetResult').insertAdjacentHTML('beforebegin','<p id="measureUnitStatus" role="status"></p>');
  const pending=()=>$('measureUnitStatus').textContent=labText(
   'Выполните расчёт, чтобы обновить преобразования.|Run the calculation to update conversions.|请计算以更新换算。');
  $('sheetRoot').addEventListener('input',pending);
  const file=$('rawFile'),preview=$('rawPreview');
  preview.insertAdjacentHTML('afterend','<details class="labWide"><summary>'+
    labText('Происхождение данных|Data provenance|数据来源')+'</summary><div class="labGrid">'+
    Object.entries(measureMetadata).map(([key,label])=>'<label>'+labText(label)+
     '<input type="'+(key==='date'?'date':'text')+'" maxlength="240" id="measureOrigin_'+key+'"></label>').join('')+
    '</div></details>');
  const save=rsButton('rawSave','Исходник ↓|Original ↓|原文件 ↓',()=>download(box.raw.name,box.raw.bytes,'application/octet-stream'));
  save.disabled=true;
  function inspect(){
   invalidate();pending();preview.replaceChildren();
   try{
    if(box.raw){
     const {bytes}=box.raw;let decoded;box.value='';
     try{decoded=rsDecode(bytes,field('code').value)}catch(e){if(field('code').value!=='auto')throw e;decoded=rsDecode(bytes,'windows-1251')}
     box.raw.encoding=decoded.code;box.value=decoded.text;
    }
    const {sep,table}=rsRead(box.value,field('sep').value);
    preview.innerHTML=labMetrics({[box.raw?.encoding||'UTF-8']:sep==='\t'?'TAB':sep,N:table.length})+rsTable(table.slice(0,5));
   }catch(e){$('sheetError').textContent=labText(e.message)}
  }
  file.onchange=async()=>{
   const f=file.files[0];if(!f)return;
   invalidate();pending();preview.replaceChildren();
   box.value='';box.raw=null;save.disabled=true;
   if(f.size>48000){preview.replaceChildren();$('sheetError').textContent='max 48 kB';return}
   const bytes=new Uint8Array(await f.arrayBuffer());
   if(file.files[0]!==f||!box.isConnected)return;
   box.raw={bytes,name:f.name};save.disabled=false;inspect();
  };
  box.oninput=()=>{box.raw=null;save.disabled=true;file.value='';inspect()};
  field('code').onchange=field('sep').onchange=inspect;
  const keys=['code','sep','skip','xu','yu',...rsColumns.map(c=>c[0])],key='vlsi.measure.schema.1';
  rsButton('schemaSave','Сохранить схему|Save schema|保存模板',()=>{
   try{classroomStore.setItem(key,JSON.stringify(keys.map(k=>field(k).value)));$('schemaRead').disabled=false}catch{$('sheetError').textContent='localStorage'}
  });
  const restore=rsButton('schemaRead','Загрузить схему|Load schema|读取模板',()=>{
   try{JSON.parse(classroomStore.getItem(key)).forEach((v,i)=>field(keys[i]).value=v);inspect()}catch{$('sheetError').textContent='localStorage'}
  });
  try{restore.disabled=!classroomStore.getItem(key)}catch{restore.disabled=true}
  inspect();
 },
 run(p){
  const box=$('measureImport_data'),raw=box.raw;
  const {sep,table,lines}=rsRead(raw?box.value:p.data,p.sep),groups=new Map();
  let units;
  try{units=profileUnitsForImport(p.xu,p.yu)}catch(e){throw new RangeError(e.message)}
  const convert=profileConverter(units),unitRows=[];
  const indices=rsColumns.map(([k])=>p[k]).filter(Boolean);
  labCheck(Number.isInteger(p.skip)&&table.length>p.skip&&indices.every(i=>Number.isInteger(i)&&i<=table[0].length)&&new Set(indices).size===indices.length&&(!p.hi||p.lo));
  const rows=table.slice(p.skip).map(c=>{
   const get=k=>p[k]?c[p[k]-1]:'';
   const num=s=>{labCheck(s.trim()!==''&&Number.isFinite(+s.replace(',','.')));return +s.replace(',','.')};
   const limit=get('y').match(/^[<>≤≥]/)?.[0]||'',lo=p.lo?num(get('lo')):null;
   const source={x:num(get('x')),y:num(get('y').slice(limit.length)),minus:lo,plus:p.hi?num(get('hi')):lo};
   let display;
   try{display=convert(source)}catch(e){throw new RangeError(e.message)}
   unitRows.push({source,display,limit});
   const {x,y}=display,wafer=get('wafer'),die=get('die');
   labCheck([wafer,die].every(s=>!/[,\r\n"]|^[=+@-]/.test(s)));
   const key=JSON.stringify([wafer,die,x]);
   if(!groups.has(key))groups.set(key,{group:groups.size+1,x,wafer,die,values:[],limits:0});
   const g=groups.get(key);if(limit)g.limits++;else g.values.push(y);
   return {...display,limit,wafer,die,group:g.group};
  });
  const original=raw?{name:raw.name,encoding:raw.encoding,base64:measurementBase64(raw.bytes)}:null;
  const meta=Object.fromEntries(Object.keys(measureMetadata).map(key=>[key,$('measureOrigin_'+key).value.trim()]));
  let lineage=null;
  if(Object.values(meta).some(Boolean)){
   const columns=Object.fromEntries(rsColumns.map(([key])=>[key,p[key]]));
   try{lineage=measurementLineage(meta,original||{name:'input.txt',encoding:'utf-8'},
    {sep,skip:p.skip,columns,xFactor:profileScale(units.x),yFactor:profileScale(units.y),units},lines.slice(p.skip))}
   catch(e){throw new RangeError(measureMetadata[e.message]||e.message)}
  }
  return {rows,sep,original,lineage,unitReport:{format:profileUnitsFormat,units,rows:unitRows},
   groups:[...groups.values()].map(({values,...g})=>({...g,n:values.length,mean:values.length?depMean(values):null}))};
 },
 view:r=>labMetrics({N:r.rows.length,G:r.groups.length})+(r.rows.length===1?dvSvg(dvLabel(360,90,'Y = '+r.rows[0].y)):
 depCurve(r.rows.map((v,i)=>({...v,i:i+1})),'i',['y'],'#','cm⁻³'))+
 measurementUnitView(r.unitReport)+rsTable(r.rows)+rsTable(r.groups)+measurementLineageView(r)+trainingExportView(),
 mount(r){
  $('measureUnitStatus').textContent='';
  $('measureUnitJSON').onclick=()=>download('profile-units.json',JSON.stringify(r.unitReport,null,2)+'\n','application/json');
  $('measureUnitCSV').onclick=()=>download('profile-units.csv',profileUnitsCSV(r.unitReport),'text/csv');
  mountTrainingExport(r);
  if(!r.lineage)return;
  const button=$('measurementPackage'),status=$('measurementPackageStatus');
  button.onclick=async()=>{
   button.disabled=true;
   try{
    const raw=r.original?.base64??measurementBase64(new TextEncoder().encode(r.input.data));
    const pack=await makeMeasurementPackage(r.lineage,r.rows,raw);
    if(button.isConnected)download('measurement.vlsidata.json',JSON.stringify(pack,null,2)+'\n','application/json');
   }catch(e){if(status.isConnected)status.textContent=labText('Ошибка экспорта|Export failed|导出失败')+' · '+e.message}
   finally{button.disabled=false}
  };
 }
});
