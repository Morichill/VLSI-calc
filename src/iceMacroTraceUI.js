'use strict';

iceAuditLab({
 name:'iceMacroTrace',title:'Семантика старых макросов|Legacy macro semantics|旧宏语义',
 hint:'Профиль Studio раскрывает вложенные файлы и показывает, откуда взяты подстановки. Профиль Win386 проверяет исходную команду MACRO.|The Studio profile expands nested files and shows where substitutions came from. The Win386 profile checks the original MACRO command.|Studio 配置展开嵌套文件并显示替换来源。Win386 配置检查原始 MACRO 命令。',
 example:/*ICE_MACRO_TRACE_EXAMPLE*/'',
 run:traceIceMacro,
 view({calls,expanded,diagnostics,nativeCommands}){
  const t=labText,first=diagnostics[0];
  return '<p id="iceMacroTraceSummary" data-calls="'+calls.length+'" data-diagnostic="'+(first?.code??'none')+'">'+
   (first?esc(first.code+' · '+first.line+' · '+first.detail):esc(nativeCommands?.join(' → ')??t('Подстановки и вызовы|Bindings and calls|绑定和调用')))+
   '</p>'+iceAuditTable('iceMacroTraceCalls',['Файл|File|文件','Глубина|Depth|深度','Вызов|Invocation|调用',
    'Строка вызова|Call line|调用行','Значения и источники|Values and sources|值和来源'],
    calls.map(r=>[r.file,r.depth,r.number,r.line,r.bindings.map(b=>{
      const location=b.argumentLine?' #'+b.argumentLine+' → #'+b.line:' #'+b.line;
      return b.key+'='+b.value+' · '+b.source+location;
    }).join('; ')]))+
   (expanded===null?'':'<details><summary>'+t('Развёрнутый рецепт|Expanded recipe|展开的配方')+'</summary><pre>'+esc(expanded.slice(0,32000))+'</pre></details>');
 }
});
