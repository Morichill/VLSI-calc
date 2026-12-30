'use strict';

iceAuditLab({
 name:'iceSyntax',title:'Различия синтаксиса по версиям|Parser differences by version|解析器版本差异',
 hint:'Сравните принятие команд и первую ошибку. Профиль Studio проверяет синтаксис без запуска физических моделей.|Compare accepted commands and the first diagnostic. The Studio profile checks syntax without running physical models.|比较接受的命令和首条诊断。Studio 配置仅检查语法，不运行物理模型。',
 example:/*ICE_SYNTAX_EXAMPLE*/'',
 run:compareIceSyntax,
 view({rows}){
  const t=labText,labels={matches:t('Совпадает|Matches|匹配'),different:t('Отличается|Differs|有差异'),
   rejected:t('Ошибка|Rejected|拒绝')};
  return '<p id="iceSyntaxSummary" data-rejected="'+rows.filter(r=>r.status==='rejected').length+'">'+
   t('Проверено сочетаний|Profile and recipe pairs checked|已检查配置和配方组合')+' '+rows.length+'</p>'+
   iceAuditTable('iceSyntaxMatrix',['Пример|Case|示例','Профиль|Profile|配置','Статус|Status|状态',
    'Команды|Commands|命令','Первая ошибка|First diagnostic|首条诊断'],
    rows.map(r=>[r.case,r.profile,labels[r.status],r.commands.join(' → '),r.problems[0]&&
     [r.problems[0].line,r.problems[0].code,r.problems[0].token].join(' · ')]));
 }
});
