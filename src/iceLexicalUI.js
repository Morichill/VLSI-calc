'use strict';

iceAuditLab({
 name:'iceLexical',title:'Лексическая карта ICECREM|ICECREM lexical map|ICECREM 词法映射',
 hint:'Позиции указаны в исходных байтах. Столбцы Win386 учитывают табуляцию, а номер строки растёт только после LF.|Positions refer to the original bytes. Win386 columns include tab stops and only LF advances the line number.|位置对应源字节。Win386 列包含制表位，只有 LF 增加行号。',
 example:/*ICE_LEXICAL_EXAMPLE*/'',
 run:compareIceCoordinates,
 view({diagnostics,tokens}){
  const t=labText,first=diagnostics[0];
  return '<p id="iceLexicalSummary" data-code="'+(first?.code??'none')+'" data-column="'+(first?.column??0)+'">'+
   (first?esc(t(winDiagnostics[first.code])):t('Лексических ошибок нет|No lexical diagnostics|无词法诊断'))+'</p>'+
   iceAuditTable('iceLexicalPositions',['Код|Code|代码','Строка Win386|Win386 line|Win386 行','Столбец|Column|列',
    'Смещение · B|Offset · B|偏移 · B','Конец · B|End · B|终点 · B'],
    diagnostics.map(r=>[r.code,r.line,r.column,r.byteStart,r.byteEnd]))+
   '<details><summary>'+t('Токены|Tokens|令牌')+' · '+tokens.length+'</summary>'+
   iceAuditTable('iceLexicalTokens',['Тип|Type|类型','Строка|Row|行','Столбец|Column|列','Начало · B|Start · B|起点 · B',
    'Конец · B|End · B|终点 · B'],tokens.slice(0,200).map(r=>[r.role,r.row,r.column,r.byteStart,r.byteEnd]))+'</details>';
 }
});
