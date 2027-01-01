'use strict';
let strictICE=false,legacyReadEOF=false;
try{
 const flags=JSON.parse(classroomStore.getItem('vlsi.ice.syntax.v1'));
 strictICE=flags?.strict===true;
 legacyReadEOF=flags?.legacyEOF===true;
}catch{}
function saveIceSyntaxSettings(){
 try{classroomStore.setItem('vlsi.ice.syntax.v1',JSON.stringify({strict:strictICE,legacyEOF:legacyReadEOF}))}catch{}
}
Object.assign(strings,{
 compat:'Совместимость ICECREM 4.3|ICECREM 4.3 compatibility|ICECREM 4.3 兼容性',strict:'Строгий режим по таблице ICE 4.3|Strict ICE 4.3 catalog mode|严格 ICE 4.3 目录模式',dialect:'Расширения и неизвестные поля|Extensions and unknown fields|扩展和未知字段',codes:'Коды команд|Command codes|命令代码',resets:'Сбросы RESTTL|RESTTL resets|RESTTL 重置',branches:'Покрытие ветвей JS|JS branch coverage|JS 分支覆盖率',checks:'Контрольные снимки x87 и JS|x87 and JS snapshots|x87 与 JS 快照',
 limits:'До 400 узлов и 6 примесей, 20 варьируемых параметров, 40 строк чувствительности. В REFFIL до 10 кривых и 400 точек суммарно.|Up to 400 nodes, 6 dopants, 20 variables, 40 sensitivity rows. REFFIL accepts up to 10 curves and 400 points in total.|最多 400 个节点、6 种杂质、20 个变量、40 行灵敏度。REFFIL 最多 10 条曲线，合计不超过 400 个数据点。',
 scope:'Строгий режим проверяет имена и единицы, известные из EXE. Снимки и покрытие сняты при сборке на тестах, включая исходные примеры 7–9. В таблице показаны выборочные поля. Полное совпадение всех режимов не установлено.|Strict mode checks names and units from the EXE. Build-time tests include the original examples 7–9. The table shows selected fields. Full equivalence remains unverified.|严格模式按 EXE 检查名称与单位。构建时测试包括原例 7–9。表中为部分字段，尚未验证完全等价。',
 precision:'Округление входных чисел|Input rounding|输入舍入',addresses:'Поля STA и память|STA fields and memory|STA 字段与内存',compareAddress:'Адрес|Address|地址',noIssues:'Нет замечаний|No issues|无问题',
});
const winDiagnostics={
 CMD:'Неизвестная команда|Unknown command|未知命令',KEY:'Неизвестное поле|Unknown keyword|未知字段',
 LONG_KEY:'Более 8 символов|Over 8 characters|超过 8 个字符',LONG_ARG:'Более 98 символов|Over 98 characters|超过 98 个字符',
 TRAIL:'Команда после полей|Command after keywords|字段后的命令',ASSIGN:'Нужен аргумент|Argument missing|缺少参数',
 QUOTE:'Нет закрывающей кавычки|Missing closing quote|引号未闭合',DUP:'Повтор поля|Duplicate keyword|重复字段',
 REAL:'Вещественное число и единица|Real number and unit|实数与单位',INT:'Целое число|Integer required|需要整数',
 BOOL:'TRUE / FALSE',VOID:'[S]',BOX:'Нет в списке Win386|Invalid Win386 option|不在 Win386 列表中',
 INACTIVE:'Неактивное подменю|Inactive submenu|未激活子菜单'
};
function extensions(text,parsed=winRead(text)){
 return parsed.errors.map(v=>{
  const span=v.col?v.col+'–'+v.end+' · ':v.argumentColumn?v.argumentColumn+' · ':'';
  return {line:v.line,name:span+labText(winDiagnostics[v.code])+' · '+v.token.replaceAll('|','¦')};
 });
}
function fillWinFields(fields,done){
 dialog('ICECREM 4.3 · [void]',fields.map(({cmd,key,line,unit},i)=>
  '<label class="row">'+line+' · '+esc(cmd+' '+key+' '+unit)+' <input type="number" step="any" required id="void'+i+'"></label>').join('')+
  '<button id="voidRun" class="primary">'+tr('run')+'</button>');
 $('voidRun').onclick=()=>{
  if(!fields.every((v,i)=>$('void'+i).reportValidity()))return;
  const editor=$('editor');
  const bom=editor.value.startsWith('\uFEFF')?'\uFEFF':'';
  const rows=editor.value.slice(bom.length).split('\n');
  fields.map((v,i)=>({...v,number:$('void'+i).value})).sort((a,b)=>b.offset-a.offset).forEach(f=>{
   const s=rows[f.row-1];rows[f.row-1]=s.slice(0,f.offset)+f.number+s.slice(f.offset+6);
  });
  $('dialog').close();editor.value=bom+rows.join('\n');mark();flow();done();
 };
}
function compatDialog(){
  const parsed=winRead($('editor').value,{legacyEOF:legacyReadEOF}),extra=extensions($('editor').value,parsed);
  const rows=(a)=>'<table>'+a.map(row=>'<tr>'+row.map(c=>'<td>'+esc(c)+'</td>').join('')+'</tr>').join('')+'</table>';
  const section=(key,html)=>'<details id="compat-'+key+'"><summary>'+tr(key)+'</summary>'+html+'</details>';
  const floats=[];
  for(const b of blocks())for(const [k,v] of Object.entries(b.p)){
    const m=splitValue(v);if(!m)continue;
    const x=Number(m[1].replace(/[dD]/,'e')),y=Math.fround(x);
    floats.push([b.line+1,k,x,y,y-x]);
  }
  const state=[['STA','0x',''],['NO','749A0',1],['N','749A4',1],['NELEM','749A8',1],['ELEM','749AC',6],['K','74320',6],['SiO₂ × 0.44','74978',1],['XMAX','74984',1],['C','6F820','6 × 400'],['C act','71DA0','6 × 400'],['ORNT','6D630',1],['NDEC','6D628',1],['NUCUR','6D62C',1],['NSS','6DB78',1],['WAFTHI','6DC00',1]];
  const compare=[['EX','№','ICE',tr('compareAddress'),'x87 → f32','JS → f32']];
  for(const [ex,j,n,count,samples] of verification.checks)for(const [a,x,y] of samples)compare.push([ex,j,n+' ('+count+')',a,x,y]);
  const coverage=Object.entries(verification.coverage).filter(([,v])=>v[1]).map(([n,[hit,total]])=>[n,hit+' / '+total,fmt(hit/total*100)+'%']);
  dialog(tr('compat'),checkBox('strictICE',tr('strict'),strictICE)+checkBox('legacyReadEOF',
    labText('Конец файла Win386 при проверке и строгом запуске|Use Win386 EOF in diagnostics and strict runs|诊断和严格运行使用 Win386 文件结尾'),legacyReadEOF)+
    '<p>'+tr('limits')+'</p><p>'+tr('scope')+'</p>'+
    '<button id="iceBench">'+labText('Файлы ICE · тренажёр|ICE file workshop|ICE 文件练习')+'</button>'+
    kernelPanel()+recReport()+editorReport()+documentReport()+navigationReport()+branchReport()+section('dialect',extra.length?rows(extra.map(v=>[v.line,v.name])):tr('noIssues'))+
    '<details id="winRecords"><summary>Win386 · '+parsed.records.length+' / '+parsed.fields.length+'</summary>'+rows([['#','ICE','KEY','TYPE','ID','SLOT','VALUE','FP32'],...parsed.fields.map(v=>[v.line,v.cmd,v.key,v.type,v.id,v.slot,v.value,v.number??''])])+'</details>'+
    section('codes',rows(Object.entries(commandCodes)))+section('addresses',rows(state))+
    section('precision',rows([['№','ICE','Number','Float32','Δ'],...floats]))+
    section('resets',rows((result?.resets||[]).map(e=>[e.line,'N '+e.n+' → '+e.newN,'ELEM '+e.elements+' → '+e.newElements,'Si '+fmt(e.oxide)+' → '+fmt(e.newOxide)])))+
    section('checks',rows(compare))+section('branches',rows(coverage)));
  $('checkKernel').onclick=checkKernel;
  $('iceBench').onclick=iceWorkshop;
  $('strictICE').onchange=e=>{strictICE=e.target.checked;saveIceSyntaxSettings();$('services').classList.toggle('strict',strictICE)};
  $('legacyReadEOF').onchange=e=>{legacyReadEOF=e.target.checked;saveIceSyntaxSettings();compatDialog();$('legacyReadEOF').focus()};
}
