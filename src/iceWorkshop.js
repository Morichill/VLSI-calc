'use strict';
// Physical byte offsets are independent of the line counter (LF only).
function iceBytes(hex){
 return Uint8Array.from(hex.match(/../g)||[],v=>parseInt(v,16));
}
function iceStream(bytes,encoding){
 const decoder=new TextDecoder(encoding==='cp866'?'ibm866':'windows-1251');
 const parts=[],numbers=[],rows=[];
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
 let eof=null;
 for(const p of parts){
  let row=decoder.decode(bytes.subarray(p.start,p.end));
  numbers.push(p.line);
  if(p.end===p.next&&!row.startsWith('*')){
   // A pending unquoted token is not committed at physical EOF.
   const field=/([^ \t=]+)[ \t]*=[ \t]*([^" \t]*)$/.exec(row);
   if(field){
    const col=iceColumn(row.slice(0,field.index));
    eof={code:field[2]?'TRAIL':'ASSIGN',line:p.line,col,end:col+field[1].length-1,token:field[1]};
    row=row.slice(0,field.index);
   }else if(!row.includes('='))row='';
   else eof={code:'TRAIL',line:p.line,col:0,end:0,token:''};
  }
  rows.push(row);
 }
 const result=winRead(rows.join('\n'));
 for(const group of result.records)for(const token of group)token[2]=numbers[token[2]-1];
 for(const f of [...result.errors,...result.fields]){f.physical=f.line;f.line=numbers[f.line-1]}
 if(eof){
  if(eof.code==='ASSIGN'){result.records.pop();result.packed.pop()}
  result.errors.push(eof);
 }
 return {...result,parts,text:decoder.decode(bytes)};
}
function iceColumn(s){
 let col=1;
 for(const c of s)col+=c==='\t'?8-(col-1)%8:1;
 return col;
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
 '<div class="measureTools"><select id="icePage"><option>CP1251</option><option>CP866</option></select><input type="file" id="iceFile" accept=".ice,.txt"></div>'+
 '<div id="iceInspection"></div><div id="iceRepair"><p>'+t('Предлагаемый вариант · можно изменить|Suggested edit · editable|建议修改 · 可编辑')+'</p>'+
 '<textarea style="width:100%" rows="4" id="iceDraft"></textarea><div class="measureTools"><button id="iceTest">'+t('Проверить|Check|检查')+'</button>'+
 '<button id="iceInsert" disabled>'+t('Вставить в конец редактора|Append to editor|追加至编辑器')+'</button><span id="iceCheck" role="status"></span></div></div>');
 const selection=()=>iceCases[+$('icePair').value];
 let raw;
 function show(bytes,expected,good){
  const encoding=$('icePage').value.toLowerCase();
  const r=iceCompare(bytes,encoding,expected),e=r.errors[0];
  const hex=Array.from(bytes.subarray(0,4096),x=>x.toString(16).padStart(2,'0')).join(' ');
  let marked='',row=0;
  for(const p of r.parts.slice(0,200)){
   const s=r.text.slice(p.start,p.end);
   let col=1;
   const hit=e&&e.line===p.line&&(e.physical===undefined||e.physical===row+1);
   let line='';
   for(const c of s){
    const next=col+(c==='\t'?8-(col-1)%8:1);
    const v=c==='\x1a'?'␚':esc(c);
    line+=hit&&col<=e.end&&next>e.col?'<mark>'+v+'</mark>':v;col=next;
   }
   marked+=p.line+' ['+p.start+'…'+p.next+')  '+line+'  '+(p.next===p.end?'EOF':p.next-p.end===2?'CRLF':bytes[p.end]===13?'CR':'LF')+'\n';
   row++;
  }
  const status=expected?'EXE '+(r.match?'✓':'Δ '+(r.diff??'!')):'';
  $('iceInspection').innerHTML='<p id="iceStatus">'+status+' · '+encoding+' · '+bytes.length+' B · ↻ '+(r.roundtrip?'✓':'Δ')+' · '+
   (e?esc(t(winDiagnostics[e.code]))+' · '+r.error.join(' '):tr('noIssues'))+'</p><pre style="overflow:auto;tab-size:8">'+marked+'</pre>'+
   '<details><summary>HEX · 0…'+Math.min(bytes.length,4096)+'</summary><pre style="white-space:pre-wrap">'+hex+'</pre></details>'+
   '<details><summary>ICE · '+r.records.length+'</summary><pre style="overflow:auto">'+esc(JSON.stringify(r.records.slice(0,60),null,1))+'</pre></details>';
  $('iceDraft').value=good?iceStream(iceBytes(good.hex),encoding).text:r.text;
  $('iceInsert').disabled=true;$('iceCheck').textContent='';
 }
 function sample(index){
  const c=selection();raw=null;$('iceFile').value='';$('icePage').value=c.encoding.toUpperCase();
  show(iceBytes(c.variants[index].hex),c.variants[index],c.variants[0]);
 }
 $('icePair').onchange=$('iceFail').onclick=()=>sample(1);
 $('iceGood').onclick=()=>sample(0);
 $('icePage').onchange=()=>{if(raw)show(raw);else sample(1)};
 $('iceFile').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  if(f.size>65536){$('iceInspection').textContent='Max 64 KiB';$('iceInsert').disabled=true;return}
  const bytes=new Uint8Array(await f.arrayBuffer());
  if(e.target.isConnected&&e.target.files[0]===f)show(raw=bytes);
 };
 $('iceDraft').oninput=()=>{$('iceInsert').disabled=true;$('iceCheck').textContent=''};
 $('iceTest').onclick=()=>{
  const s=$('iceDraft').value,r=winRead(s);
  const ok=!r.errors.length&&r.records.length&&JSON.stringify(winRead(winWrite(s)).packed)===JSON.stringify(r.packed);
  $('iceCheck').textContent=ok?'✓ ICE → CRLF → ICE':extensions(s,r)[0]?.name||'Δ';
  $('iceInsert').disabled=!ok;
 };
 $('iceInsert').onclick=()=>{
  const editor=$('editor');
  editor.value+=(editor.value&&!editor.value.endsWith('\n')?'\n':'')+$('iceDraft').value;
  $('dialog').close();mark();flow();
 };
 sample(1);
}
