'use strict';
// Physical byte offsets are independent of the line counter (LF only).
function iceBytes(hex){
 return Uint8Array.from(hex.match(/../g)||[],v=>parseInt(v,16));
}
const iceCodePages={cp1251:'windows-1251',cp866:'ibm866',cp1252:'windows-1252'};

function decodeIceFile(bytes,encoding='auto'){
 if(encoding==='utf8')return new TextDecoder().decode(bytes);
 if(encoding==='auto'){
  try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes)}
  catch{return new TextDecoder(iceCodePages.cp1251).decode(bytes)}
 }
 return new TextDecoder(iceCodePages[encoding]??iceCodePages.cp1251).decode(bytes);
}

function normalizeIceContinuation(text){
 if(!/\r(?!\n)/.test(text))return text;
 let continuation=false;
 return text.replace(/([^\r\n]*)(\r\n|\r|\n|$)/g,(part,line,ending)=>{
  if(!part)return part;
  const startsComment=line.startsWith('*');
  const visible=(continuation&&!startsComment?'*':'')+line;
  continuation=(continuation||startsComment)&&ending==='\r';
  return visible+(ending==='\r'?'\n':ending);
 });
}

const iceEncoders=new Map();
function iceEncode(text,encoding){
 if(!Object.hasOwn(iceCodePages,encoding))throw new RangeError('encoding');
 let codes=iceEncoders.get(encoding);
 if(!codes){
  const bytes=Uint8Array.from({length:256},(_,i)=>i);
  const decoded=new TextDecoder(iceCodePages[encoding]).decode(bytes);
  codes=new Map();
  for(const [byte,char] of [...decoded].entries())if(char!=='\uFFFD')codes.set(char,byte);
  iceEncoders.set(encoding,codes);
 }
 const output=new Uint8Array(text.length);
 let offset=0;
 for(const char of text){
  if(!codes.has(char))throw new RangeError('U+'+char.codePointAt(0).toString(16).toUpperCase().padStart(4,'0'));
  output[offset++]=codes.get(char);
 }
 return output;
}

function iceStream(bytes,encoding){
 const text=new TextDecoder(iceCodePages[encoding]??iceCodePages.cp1251).decode(bytes);
 const parts=[];
 let start=0,line=1;
 for(let i=0;i<bytes.length;i++){
  if(bytes[i]!==10&&bytes[i]!==13)continue;
  const end=i;
  if(bytes[i]===13&&bytes[i+1]===10)i++;
  parts.push({start,end,next:i+1,line});
  if(bytes[i]===10)line++;
  start=i+1;
 }
 if(start<bytes.length)parts.push({start,end:bytes.length,next:bytes.length,line});
 const result=winRead(text,{legacyEOF:true});
 for(const entry of [...result.errors,...result.fields])entry.physical=entry.row;
 return {...result,parts,text};
}
function iceEditableText({text,commentRows}){
 const rows=text.split(/\r\n?|\n/);
 for(const row of commentRows)if(!rows[row-1].startsWith('*'))rows[row-1]='*'+rows[row-1];
 return rows.join('\n');
}
function iceCompare(bytes,encoding,expected){
 const r=iceStream(bytes,encoding),e=r.errors[0];
 const error=e?[e.code,e.line,e.col,e.end]:null;
 const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
 const a=r.records.flat(),b=expected?.records.flat()||[];
 const diff=expected?Array.from({length:Math.max(a.length,b.length)},(_,i)=>i).find(i=>!same(a[i],b[i])):undefined;
 const restored=new Uint8Array(bytes.length);
 for(const p of r.parts)restored.set(bytes.subarray(p.start,p.next),p.start);
 const again=iceStream(restored,encoding);
 return {...r,error,diff,match:expected&&diff===undefined&&same(error,expected.error),
  roundtrip:restored.every((v,i)=>v===bytes[i])&&same(r.records,again.records)&&same(r.errors,again.errors)};
}
function iceWorkshop(){
 const t=labText;
 const names=[
 'Пустые строки|Blank lines|空行','Кавычки|Quotes|引号','Продолжение|Continuation|续行','Обрыв записи|Truncation|截断','CR без LF|CR only|仅 CR',
 'Табуляция|Tabs|制表符','Десятичная запятая|Decimal comma|小数逗号','Показатель D|D exponent|D 指数','Знак|Sign|符号','Повтор|Duplicate|重复',
 'Сокращение|Abbreviation|缩写','Путь|Path|路径','Конец DOS|DOS EOF|DOS 结束符','CP866','CP1251','Длина имени|Name length|文件名长度',
 'Регистр|Case|大小写','Разделитель|Delimiter|分隔符','Комментарий|Comment|注释','Нет значения|Missing value|缺少值'];
 dialog('ICE · Win386','<div class="measureTools"><select id="icePair">'+iceCases.map((c,i)=>opt(i,c.id+' · '+t(names[i]))).join('')+
 '</select><button id="iceFail">'+t('Ошибка|Error|错误')+'</button><button id="iceGood">'+t('Эталон|Reference|参考')+'</button></div>'+
 '<p>'+t('Выберите пару или загрузите однобайтовый файл. В редактор передаётся текст с обычными переводами строк. Исходный файл остаётся без изменений.|Choose a pair or a single-byte file. The editor receives normalized line endings. The original file stays unchanged.|选择示例或单字节文件。编辑器将规范化换行，原文件保持不变。')+'</p>'+
 '<div class="measureTools"><select id="icePage"><option>CP1251</option><option>CP866</option><option>CP1252</option></select><input type="file" id="iceFile" accept=".ice,.txt"></div>'+
 '<div id="iceInspection"></div><div id="iceRepair"><p>'+t('Предлагаемый вариант · можно изменить|Suggested edit · editable|建议修改 · 可编辑')+'</p>'+
 '<textarea style="width:100%" rows="4" id="iceDraft"></textarea><div class="measureTools"><button id="iceTest">'+t('Проверить|Check|检查')+'</button>'+
 '<button id="iceInsert" disabled>'+t('Вставить в конец редактора|Append to editor|追加至编辑器')+'</button>'+
 '<button id="iceExport" disabled>'+t('Сохранить ICE|Save ICE|保存 ICE')+' ↓</button><span id="iceCheck" role="status"></span></div></div>');
 const selection=()=>iceCases[+$('icePair').value];
 let raw,encoded,preview=1;
 function clearCheck(){
  encoded=null;
  $('iceExport').disabled=$('iceInsert').disabled=true;
  $('iceCheck').textContent='';
 }
 function show(bytes,expected,good){
  const encoding=$('icePage').value.toLowerCase();
  const r=iceCompare(bytes,encoding,expected),e=r.errors[0];
  const hex=Array.from(bytes.subarray(0,4096),x=>x.toString(16).padStart(2,'0')).join(' ');
  const markStart=e?.argumentColumn??e?.col,markEnd=e?.argumentColumn??e?.end;
  let marked='',row=0;
  for(const p of r.parts.slice(0,200)){
   const s=r.text.slice(p.start,p.end);
   let col=1;
   const hit=e&&e.line===p.line&&(e.physical===undefined||e.physical===row+1);
   let line='';
   for(const c of s){
    const next=col+(c==='\t'?8-(col-1)%8:1);
    const v=c==='\x1a'?'␚':esc(c);
    line+=hit&&col<=markEnd&&next>markStart?'<mark>'+v+'</mark>':v;col=next;
   }
   marked+=p.line+' ['+p.start+'…'+p.next+')  '+line+'  '+(p.next===p.end?'EOF':p.next-p.end===2?'CRLF':bytes[p.end]===13?'CR':'LF')+'\n';
   row++;
  }
  const status=expected?'EXE '+(r.match?'✓':'Δ '+(r.diff??'!')):'';
  const position=e?.argumentColumn?e.code+' · '+t('строка|line|行')+' '+e.line+' · '+
   t('столбец|column|列')+' '+e.argumentColumn:r.error?.join(' ');
  $('iceInspection').innerHTML='<p id="iceStatus">'+status+' · '+encoding+' · '+bytes.length+' B · ↻ '+(r.roundtrip?'✓':'Δ')+' · '+
   (e?esc(t(winDiagnostics[e.code]))+' · '+esc(position):tr('noIssues'))+'</p><pre style="overflow:auto;tab-size:8">'+marked+'</pre>'+
   '<details><summary>HEX · 0…'+Math.min(bytes.length,4096)+'</summary><pre style="white-space:pre-wrap">'+hex+'</pre></details>'+
   '<details><summary>ICE · '+r.records.length+'</summary><pre style="overflow:auto">'+esc(JSON.stringify(r.records.slice(0,60),null,1))+'</pre></details>';
  $('iceDraft').value=iceEditableText(good?iceStream(iceBytes(good.hex),encoding):r);
  clearCheck();
 }
 function renderSample(){
  const c=selection(),variant=c.variants[preview];
  const expected=$('icePage').value.toLowerCase()===c.encoding?variant:undefined;
  show(iceBytes(variant.hex),expected,c.variants[0]);
 }
 function sample(index){
  preview=index;raw=null;
  $('iceFile').value='';$('icePage').value=selection().encoding.toUpperCase();
  renderSample();
 }
 $('icePair').onchange=$('iceFail').onclick=()=>sample(1);
 $('iceGood').onclick=()=>sample(0);
 $('icePage').onchange=()=>{if(raw)show(raw);else renderSample()};
 $('iceFile').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  clearCheck();
  raw=null;$('iceDraft').value='';
  if(f.size>65536){$('iceInspection').textContent='Max 64 KiB';return}
  const bytes=new Uint8Array(await f.arrayBuffer());
  if(e.target.isConnected&&e.target.files[0]===f)show(raw=bytes);
 };
 $('iceDraft').oninput=clearCheck;
 $('iceTest').onclick=()=>{
  clearCheck();
  const s=$('iceDraft').value,r=winRead(s);
  if(r.errors.length||!r.records.length){
   $('iceCheck').textContent=extensions(s,r)[0]?.name||'Δ';
   return;
  }
  const formatted=winWrite(s),next=winRead(formatted);
  if(next.errors.length||JSON.stringify(next.packed)!==JSON.stringify(r.packed)){
   $('iceCheck').textContent='Δ';
   return;
  }
  const page=$('icePage').value;
  $('iceInsert').disabled=false;
  try{
   encoded=iceEncode(formatted,page.toLowerCase());
   $('iceCheck').textContent='✓ ICE → CRLF → ICE · '+page;
   $('iceExport').disabled=false;
  }catch(error){
   $('iceCheck').textContent=t('Символ отсутствует в кодировке|Character is unavailable in code page|代码页不包含此字符')+
    ' '+page+' · '+error.message;
  }
 };
 $('iceExport').onclick=()=>{
  if(encoded)download('process-'+$('icePage').value.toLowerCase()+'.ice',
   new Blob([encoded],{type:'application/octet-stream'}));
 };
 $('iceInsert').onclick=()=>{
  const editor=$('editor');
  editor.value+=(editor.value&&!editor.value.endsWith('\n')?'\n':'')+$('iceDraft').value;
  $('dialog').close();mark();flow();
 };
 sample(1);
}

if(typeof module!=='undefined')module.exports={iceEncode,iceCodePages};
