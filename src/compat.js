'use strict';
let strictICE=false;
Object.assign(strings,{
 compat:'Совместимость ICECREM 4.3|ICECREM 4.3 compatibility|ICECREM 4.3 兼容性',strict:'Строгий режим по таблице ICE 4.3|Strict ICE 4.3 catalog mode|严格 ICE 4.3 目录模式',dialect:'Расширения и неизвестные поля|Extensions and unknown fields|扩展和未知字段',codes:'Коды команд|Command codes|命令代码',resets:'Сбросы RESTTL|RESTTL resets|RESTTL 重置',branches:'Покрытие ветвей JS|JS branch coverage|JS 分支覆盖率',checks:'Контрольные снимки x87 и JS|x87 and JS snapshots|x87 与 JS 快照',
 limits:'До 400 узлов и 6 примесей, 20 варьируемых параметров, 40 строк чувствительности. Для ANPASS до 10 кривых и 405 точек суммарно.|Up to 400 nodes, 6 dopants, 20 variables, 40 sensitivity rows. ANPASS supports up to 10 curves and 405 points in total.|最多 400 个节点、6 种杂质、20 个变量、40 行灵敏度。ANPASS 最多 10 条曲线，共 405 点。',
 scope:'Строгий режим проверяет имена и единицы, известные из EXE. Снимки и покрытие сняты при сборке на тестах, включая исходные примеры 7–9. В таблице показаны выборочные поля. Полное совпадение всех режимов не установлено.|Strict mode checks names and units from the EXE. Build-time tests include the original examples 7–9. The table shows selected fields. Full equivalence remains unverified.|严格模式按 EXE 检查名称与单位。构建时测试包括原例 7–9。表中为部分字段，尚未验证完全等价。',
 precision:'Округление входных чисел|Input rounding|输入舍入',addresses:'Поля STA и память|STA fields and memory|STA 字段与内存',compareAddress:'Адрес|Address|地址',noIssues:'Нет замечаний|No issues|无问题',
});
function extensions(text){
  const out=[];
  for(const r of parseOperations(text)){
    const cmd=r.cmd;
    const add=name=>out.push({line:r.line+1,name});
    if(!Object.hasOwn(iceCatalog,cmd)){add(cmd);continue}
    if(cmd==='COMMENT')continue;
    const spec=Object.assign(Object.create(null),...iceCatalog[cmd]);
    for(const [k,v] of Object.entries(r.p)){
      if(!Object.hasOwn(spec,k)){add(cmd+' '+k);continue}
      const number=splitValue(v);
      if(number?.[2]&&spec[k]!=='*'&&number[2].toLowerCase()!==spec[k].toLowerCase())add(k+' · '+number[2]);
    }
  }
  text.split('\n').forEach((s,i)=>{if(/^\s*#@(local|param|module|off|end)\b/i.test(s))out.push({line:i+1,name:s})});
  return out.sort((a,b)=>a.line-b.line);
}
function compatDialog(){
  const extra=extensions($('editor').value);
  const rows=(a)=>'<table>'+a.map(row=>'<tr>'+row.map(c=>'<td>'+esc(c)+'</td>').join('')+'</tr>').join('')+'</table>';
  const section=(key,html)=>'<details id="compat-'+key+'"><summary>'+tr(key)+'</summary>'+html+'</details>';
  const floats=[];
  for(const b of blocks())for(const [k,v] of Object.entries(b.p)){
    const m=splitValue(v);if(!m)continue;
    const x=Number(m[1].replace(/[dD]/,'e')),y=Math.fround(x);
    floats.push([b.line+1,k,x,y,y-x]);
  }
  const state=[['STA','0x',''],['NO','749A0',1],['N','749A4',1],['NELEM','749A8',1],['ELEM','749AC',6],['K','74320',6],['SiO₂ × 0.44','74978',1],['XMAX','74994',1],['C','6F820','6 × 400'],['C act','71DA0','6 × 400'],['ORNT','6D630',1],['NDEC','6D628',1],['NUCUR','6D62C',1],['NSS','6DB78',1],['WAFTHI','6DC00',1]];
  const compare=[['EX','№','ICE',tr('compareAddress'),'x87 → f32','JS → f32']];
  for(const [ex,j,n,count,samples] of verification.checks)for(const [a,x,y] of samples)compare.push([ex,j,n+' ('+count+')',a,x,y]);
  const coverage=Object.entries(verification.coverage).filter(([,v])=>v[1]).map(([n,[hit,total]])=>[n,hit+' / '+total,fmt(hit/total*100)+'%']);
  dialog(tr('compat'),checkBox('strictICE',tr('strict'),strictICE)+'<p>'+tr('limits')+'</p><p>'+tr('scope')+'</p>'+
    section('dialect',extra.length?rows(extra.map(v=>[v.line,v.name])):tr('noIssues'))+
    section('codes',rows(Object.entries(commandCodes)))+section('addresses',rows(state))+
    section('precision',rows([['№','ICE','Number','Float32','Δ'],...floats]))+
    section('resets',rows((result?.resets||[]).map(e=>[e.line,'N '+e.n+' → '+e.newN,'ELEM '+e.elements+' → '+e.newElements,'Si '+fmt(e.oxide)+' → '+fmt(e.newOxide)])))+
    section('checks',rows(compare))+section('branches',rows(coverage)));
  $('strictICE').onchange=e=>{strictICE=e.target.checked;$('services').classList.toggle('strict',strictICE)};
}
