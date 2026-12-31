'use strict';

iceAuditLab({
 name:'iceBinaryArchive',title:'Архив двоичных результатов|Binary results archive|二进制结果档案',
 hint:'Разбирает 81-байтовые записи очереди печати Win386. Сохраняет исходный файл вместе с неизвестными участками.|Reads 81-byte Win386 print queue records and preserves the original file with unknown byte ranges.|读取 81 字节的 Win386 打印队列记录，保留原始文件和未知字节区间。',
 example:/*ICE_BINARY_ARCHIVE_EXAMPLE*/'',fileLimit:iceBinaryJsonLimit,
 run:inspectIceBinary,
 setup({id,invalidate,calculate}){
  const t=labText,field=$(id('spec')),input=document.createElement('input'),label=document.createElement('label');
  input.id='iceBinaryFile';input.type='file';input.accept='.bin,.dat,.raw,application/octet-stream';
  label.textContent=t('Открыть двоичный файл|Open binary file|打开二进制文件');
  label.append(input);$('sheetFile').after(label);
  const defaults=JSON.parse(field.value);
  input.onchange=async()=>{
   const file=input.files[0];if(!file)return;
   invalidate();
   try{
    if(file.size>iceBinaryArchiveLimit)throw new RangeError('size');
    const data=new Uint8Array(await file.arrayBuffer());
    if(!field.isConnected||input.files[0]!==file)return;
    field.value=JSON.stringify({...defaults,hex:iceBinaryHex(data)},null,2);calculate();
   }catch(error){if(field.isConnected)$('sheetError').textContent=error.message}
  };
 },
 view({records,unknown,byteLength}){
  const t=labText;
  return '<p id="iceBinarySummary" data-records="'+records.length+'" data-bytes="'+byteLength+'">'+
   t('Распознано записей|Records recognized|已识别记录')+' '+records.length+' · '+byteLength+' B</p>'+
   iceAuditTable('iceBinaryRecords',['Запись|Record|记录','Смещение · B|Offset · B|偏移 · B','Текст|Text|文本',
    'NUL · B'],records.slice(0,200).map(r=>[r.number,r.offset,r.text,r.terminator]))+
   '<details><summary>'+t('Неинтерпретированные диапазоны|Uninterpreted ranges|未解释区间')+' · '+unknown.length+'</summary>'+
   iceAuditTable('iceBinaryUnknown',['Начало · B|Start · B|起点 · B','Конец · B|End · B|终点 · B','Причина|Reason|原因'],
    unknown.slice(0,200).map(r=>[r.start,r.end,r.reason]))+'</details>'+
   '<button id="saveIceBinaryOriginal">'+t('Сохранить двоичный оригинал|Save original binary|保存原始二进制文件')+' ↓</button>';
 },
 mount(r){$('saveIceBinaryOriginal').onclick=()=>download('win386-printwnd.bin',iceBytes(r.conditions.hex),'application/octet-stream')}
});
