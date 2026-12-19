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
 const lines=text.split(/\r\n?|\n/).filter(x=>x.trim());
 labCheck(lines.length>0);
 if(sep==='auto')sep=[';','\t',','].find(s=>rsSplit(lines[0],s).length>1);
 if(sep==='tab')sep='\t';
 labCheck(sep);
 const table=lines.map(l=>rsSplit(l,sep));
 labCheck(table[0].length<=128&&table.every(row=>row.length===table[0].length));
 return {sep,table};
}
function rsDecode(bytes,code){
 if(code==='auto')code=bytes[0]===255&&bytes[1]===254?'utf-16le':bytes[0]===254&&bytes[1]===255?'utf-16be':'utf-8';
 try{return {code,text:new TextDecoder(code,{fatal:true}).decode(bytes)}}
 catch(e){throw new RangeError('Кодировка|Encoding|编码')}
}
const rsColumns=[['x','X',1],['y','Y',2],['lo','−σ / ±σ',3],['hi','+σ',0],['wafer','Пластина|Wafer|晶圆',0],['die','Кристалл|Die|芯片',0]];
researchLab({name:'measureImport',title:'Импорт измерений|Import measurements|导入测量',
 hint:'Номера столбцов от 1, 0 отключает поле. Проверьте предпросмотр перед расчётом. Авто выбирает UTF или Windows-1251.|Column numbers start at 1, 0 disables a field. Check preview before calculation. Auto tries UTF then Windows-1251.|列号从1开始，0表示禁用。计算前请检查预览。自动选择 UTF 或 Windows-1251。',
 fields:[['code','Кодировка|Encoding|编码',['auto','utf-8','windows-1251','gb18030','utf-16le','utf-16be'].map(x=>[x,x])],
 ['sep','Разделитель|Delimiter|分隔符',[['auto','Auto'],[';', ';'],[',',','],['tab','Tab']]],['skip','Пропуск строк|Skip rows|跳过行',1,0,50],
 ...rsColumns.map(([k,l,n])=>[k,l,n,k==='x'||k==='y'?1:0,128]),
 ['xu','X → µm',[['1','µm'],['0.001','nm'],['1000','mm']]],['yu','Y → cm⁻³',[['1','cm⁻³'],['1e-6','m⁻³']]],
 ['data','CSV / TSV','x;C;σ\n0,1;2,45e18;1,1e16\n0,1;2,44e18;1,2e16\n0,2;<2e16;1e15']],
 setup({id,invalidate}){
  const field=k=>$(id(k)),box=field('data');
  box.parentNode.insertAdjacentHTML('beforebegin','<input type="file" id="rawFile"><div class="labWide" id="rawPreview"></div>');
  const file=$('rawFile'),preview=$('rawPreview');
  const save=rsButton('rawSave','Исходник ↓|Original ↓|原文件 ↓',()=>download(box.raw.name,box.raw.bytes,'application/octet-stream'));
  save.disabled=true;
  function inspect(){
   invalidate();preview.replaceChildren();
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
   try{localStorage.setItem(key,JSON.stringify(keys.map(k=>field(k).value)));$('schemaRead').disabled=false}catch{$('sheetError').textContent='localStorage'}
  });
  const restore=rsButton('schemaRead','Загрузить схему|Load schema|读取模板',()=>{
   try{JSON.parse(localStorage.getItem(key)).forEach((v,i)=>field(keys[i]).value=v);inspect()}catch{$('sheetError').textContent='localStorage'}
  });
  try{restore.disabled=!localStorage.getItem(key)}catch{restore.disabled=true}
  inspect();
 },
 run(p){
  const raw=$('measureImport_data').raw,{sep,table}=rsRead(p.data,p.sep),groups=new Map();
  const indices=rsColumns.map(([k])=>p[k]).filter(Boolean);
  labCheck(Number.isInteger(p.skip)&&table.length>p.skip&&indices.every(i=>Number.isInteger(i)&&i<=table[0].length)&&new Set(indices).size===indices.length&&(!p.hi||p.lo));
  const rows=table.slice(p.skip).map(c=>{
   const get=k=>p[k]?c[p[k]-1]:'';
   const num=s=>{labCheck(s.trim()!==''&&Number.isFinite(+s.replace(',','.')));return +s.replace(',','.')};
   const x=num(get('x'))*p.xu,limit=get('y').match(/^[<>≤≥]/)?.[0]||'',y=num(get('y').slice(limit.length))*p.yu;
   const minus=p.lo?num(get('lo'))*p.yu:null,plus=p.hi?num(get('hi'))*p.yu:minus,wafer=get('wafer'),die=get('die');
   labCheck(minus>=0&&plus>=0&&[wafer,die].every(s=>!/[,\r\n"]|^[=+@-]/.test(s)));
   const key=JSON.stringify([wafer,die,x]);
   if(!groups.has(key))groups.set(key,{group:groups.size+1,x,wafer,die,values:[],limits:0});
   const g=groups.get(key);if(limit)g.limits++;else g.values.push(y);
   return {x,y,minus,plus,limit,wafer,die,group:g.group};
  });
  return {rows,sep,original:raw?{name:raw.name,encoding:raw.encoding,base64:btoa(String.fromCharCode(...raw.bytes))}:null,
   groups:[...groups.values()].map(({values,...g})=>({...g,n:values.length,mean:values.length?depMean(values):null}))};
 },
 view:r=>labMetrics({N:r.rows.length,G:r.groups.length})+(r.rows.length===1?dvSvg(dvLabel(360,90,'Y = '+r.rows[0].y)):
 depCurve(r.rows.map((v,i)=>({...v,i:i+1})),'i',['y'],'#','cm⁻³'))+rsTable(r.rows)+rsTable(r.groups)
});
