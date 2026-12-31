'use strict';
Object.assign(strings,{
  platePrint:'Научная печать|Scientific printing|科学打印',plateSize:'Панель, мм|Panel, mm|图幅，毫米',plateRows:'Добавить таблицу узлов|Append node table|追加节点表',
  plateLegend:'Общая легенда|Shared legend|共用图例',platePen:'Показать перья HPGL|Preview HPGL pens|预览 HPGL 绘图笔',
  penOpen:'Открыть PLT / DAT|Open PLT / DAT|打开 PLT / DAT',penBack:'К графику|Back to plot|返回图表',
  penPaper:'Поворот листа RO|Apply sheet rotation (RO)|应用纸张旋转 (RO)',
  penPreviewOnly:'Только просмотр. Файл не попадёт в печать.|Preview only. The file will not be printed.|仅预览，文件不会打印。',
  penStrokes:'Штрихи|Strokes|笔画',penLabels:'Подписи|Labels|标签',
  penError:'Не удалось прочитать лист HPGL ICECREM|Cannot read ICECREM HPGL sheet|无法读取 ICECREM HPGL 图纸',
  penSize:'Предел просмотра — 512 КиБ и 16 000 штрихов и подписей|Preview limit is 512 KiB and 16,000 strokes and labels|预览上限为 512 KiB 和 16,000 个笔画与标签',
  plateOverflow:'Панель или подпись выходит за границу|Panel or label outside bounds|面板或标签超出边界',
  plateFit:'Проверка границ пройдена|Bounds check passed|边界检查通过',
  plateHint:'Выберите «Сохранить как PDF», масштаб 100 %, поля по умолчанию и отключите колонтитулы браузера. Встраивание шрифтов зависит от механизма печати. Вторая строка листа с графиками служит линейкой 50 мм.|Choose Save as PDF at 100% with default margins and browser headers off. Font embedding depends on the print engine. The second line is a 50 mm ruler.|选择另存为 PDF，100% 比例，默认页边距并关闭浏览器页眉页脚。字体嵌入取决于打印引擎。第二行为 50 毫米标尺。',
  penWidth:'Толщина пера, мм|Pen width, mm|笔宽，毫米',gridPlate:'Размещение|Arrangement|布局'
});
// Produce a stable, non-cryptographic label of the actual input and local data.
function runLabel(source,fs){
  let h=2166136261;
  const add=s=>{for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619)};
  add(source);for(const key of Object.keys(fs).sort()){add('\0'+key+'\0');add(fs[key])}
  return 'ICE-'+(h>>>0).toString(16).padStart(8,'0').toUpperCase();
}
const penFileLimit=512*1024;
function readPenSheet(text,paper=false){
  if(text.length>penFileLimit)throw RangeError('penSize');
  // The archived plotter uses bare CR/LF for DI and ETX for LB, even inside a line.
  const record=/\s*(?:\x1b\.P1:|LB([^\x03]*)\x03;?|(SP|PU|PD|PA|PR|IN|RO|DI)([^;\r\n]*)(?:;|(?=[\r\n]|$)))/iy;
  let x=0,y=0,pen=1,down=false,relative=false,angle=0,direction=0;
  let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity,strokes=0,labels=0;
  const marks=[];
  function point(a,c){
    if(!paper)return [a,-c];
    switch(angle){
      case 90:return [-c,-a];
      case 180:return [-a,c];
      case 270:return [c,a];
      default:return [a,-c];
    }
  }
  function include(u,v){
    l=Math.min(l,u);r=Math.max(r,u);t=Math.min(t,v);b=Math.max(b,v);
  }
  function add(mark){
    if(marks.length>=16000)throw RangeError('penSize');
    marks.push(mark);
  }
  function label(value){
    const [u,v]=point(x,y),degrees=-direction-(paper?angle:0);
    const radians=degrees*Math.PI/180,width=value.length*64;
    include(u,v);include(u+width*Math.cos(radians),v+width*Math.sin(radians));
    add({point:[u,v],pen,text:value,degrees});
    labels++;
  }
  text=text.trimEnd();
  while(record.lastIndex<text.length){
    const m=record.exec(text);
    if(!m)throw SyntaxError('HPGL');
    if(m[1]!=null){if(pen)label(m[1].trimEnd());continue}
    if(!m[2])continue;
    const cmd=m[2].toUpperCase(),v=m[3].trim().split(/[\s,]+/).filter(Boolean).map(Number);
    if(!v.every(n=>Number.isFinite(n)&&Math.abs(n)<=1e6))throw SyntaxError('HPGL');
    if(cmd==='IN'){x=y=angle=direction=0;pen=1;relative=down=false;continue}
    if(cmd==='SP'){pen=Math.trunc(v[0]||0);continue}
    if(cmd==='RO'){
      angle=v[0]||0;
      if(![0,90,180,270].includes(angle))throw SyntaxError('RO');
      continue;
    }
    if(cmd==='DI'){
      if(v.length&&(v.length!==2||(!v[0]&&!v[1])))throw SyntaxError('DI');
      direction=v.length?Math.atan2(v[1],v[0])*180/Math.PI:0;
      continue;
    }
    if(v.length%2)throw SyntaxError(cmd);
    if(cmd==='PA'||cmd==='PR')relative=cmd==='PR';else down=cmd==='PD';
    for(let i=1;i<v.length;i+=2){
      const a=v[i-1]+(relative?x:0),c=v[i]+(relative?y:0);
      if(down&&pen){
        const start=point(x,y),end=point(a,c);
        include(...start);include(...end);
        add({pen,from:start,point:end});
        strokes++;
      }
      x=a;y=c;
    }
  }
  if(!marks.length)throw SyntaxError('HPGL');
  return {marks,box:[l-160,t-160,r-l+320,b-t+320],angle,strokes,labels};
}
function penPreview(text,weight,paper=false){
  const {marks,box,angle,strokes,labels}=readPenSheet(text,paper);
  const lines=marks.map(({pen,from,point,text,degrees})=>{
    const color=colors[(Math.max(1,pen)-1)%colors.length];
    if(from)return '<path data-pen="'+pen+'" stroke="'+color+'" stroke-width="'+weight*40+'" d="M'+from.join(' ')+'L'+point.join(' ')+'"/>';
    const [u,v]=point;
    const rotate=degrees?' transform="rotate('+degrees+' '+u+' '+v+')"':'';
    return '<text x="'+u+'" y="'+v+'" fill="'+color+'" font-size="104" font-family="monospace" style="white-space:pre"'+rotate+'>'+esc(text)+'</text>';
  });
  return '<svg viewBox="'+box.join(' ')+'" data-ro="'+angle+'" data-strokes="'+strokes+'" data-labels="'+labels+'">'+lines.join('')+'</svg>';
}
function connectPenPreview(plots){
  const file=$('penFile'),preview=$('penPreview'),status=$('penStatus'),back=$('penBack');
  let archive=null;
  function showError(reason){
    preview.replaceChildren();
    status.textContent=tr(reason.message==='penSize'?'penSize':'penError');
  }
  function render(){
    if(!$('pens').open)return;
    const index=[0,1,2,3].map(i=>$('panel'+i).value).find(s=>s!=='');
    const plot=plots[index];
    if(!archive&&!plot){preview.replaceChildren();status.textContent='';return}
    try{
      const source=archive?archive.text:plot.hpgl||hpgl(plot,[plot]);
      const weight=Math.min(2,Math.max(.05,Number($('penWidth').value)));
      preview.innerHTML=penPreview(source,weight,$('penPaper').checked);
      const {strokes,labels,ro}=preview.firstElementChild.dataset;
      const name=archive?archive.name+' · '+tr('penPreviewOnly'):'#'+(Number(index)+1);
      status.textContent=[name,tr('penStrokes')+' '+strokes,tr('penLabels')+' '+labels,'RO '+ro+'°'].join(' · ');
    }catch(error){showError(error)}
  }
  $('penOpen').onclick=()=>file.click();
  file.onchange=async()=>{
    const selected=file.files[0];
    if(!selected)return;
    back.hidden=false;
    archive=null;
    preview.replaceChildren();status.textContent='';
    try{
      if(selected.size>penFileLimit)throw RangeError('penSize');
      const bytes=new Uint8Array(await selected.arrayBuffer());
      if(!file.isConnected||file.files[0]!==selected)return;
      archive={name:selected.name,text:decodeIceFile(bytes)};
      render();
    }catch(error){if(file.isConnected&&file.files[0]===selected)showError(error)}
  };
  back.onclick=()=>{file.value='';archive=null;back.hidden=true;render()};
  back.hidden=true;
  $('pens').ontoggle=render;
  $('pens').onchange=e=>{e.stopPropagation();if(e.target!==file)render()};
  return render;
}
function platePanel(r,ordinal,group){
  const x0=r.window?.[0]??0,x1=r.window?.[1]??r.x.at(-1),lo=group.top-group.decades;
  const X=x=>68+388*(x-x0)/(x1-x0),Y=y=>328-263*(Math.log10(Math.max(1e-36,y))-lo)/group.decades;
  const label=(x,y,value,a='middle')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+a+'">'+esc(value)+'</text>';
  let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 490 399" font-size="15" fill="#243955"><defs><clipPath id="pclip'+ordinal+'"><rect x="68" y="65" width="388" height="263"/></clipPath></defs>';
  svg+=label(12,23,'('+String.fromCharCode(97+ordinal)+')  '+labels[r.i],'start')+label(68,50,'cm⁻³','start');
  for(let i=0;i<=4;i++){
    const x=68+i*97,y=328-i*263/4;
    svg+='<path d="M'+x+' 65V328 M68 '+y+'H456" fill="none" stroke="#d2dce9"/>'+label(x,350,fmt(x0+(x1-x0)*i/4,4))+label(62,y+5,exp(10**(lo+i*group.decades/4)).replace('1.00e','1e'),'end');
  }
  svg+=label(262,382,tr('depth')+' · '+tr('um'))+'<g clip-path="url(#pclip'+ordinal+')">';
  for(const c of r.curves){
    const idx=group.symbols.indexOf(c.symbol),color=colors[idx%colors.length];
    const dash=printSettings.gray?['','8 4','2 4','8 3 2 3','13 3 4 3','12 6'][idx%6]:'';
    svg+='<path fill="none" stroke="'+color+'" stroke-width="2.5" stroke-dasharray="'+dash+'" d="'+r.x.map((x,i)=>(!i||i===r.no?'M':'L')+X(x).toFixed(2)+' '+Y(c.y[i]).toFixed(2)).join('')+'"/>';
  }
  return svg+'</g></svg>';
}
function scientificPrint(){
  const plots=result.plots.map((r,i)=>({...r,i}));
  const opts=plots.map(r=>opt(r.i,(r.i+1)+' · '+labels[r.i])).join('');
  const sel=Array.from({length:4},(_,i)=>'<label>'+String.fromCharCode(97+i)+'<select id="panel'+i+'">'+opt('','—')+opts+'</select></label>').join('');
  dialog(tr('platePrint'),'<div class="scienceLab" id="plateLab"><div class="measureTools">'+sel+'</div><div class="measureTools"><label>'+tr('gridPlate')+'<select id="plateCols"><option>2</option><option>1</option></select></label>'+
    '<label>'+tr('plateSize')+'<input id="panelW" type="number" min="40" max="280" value="90"> × <input id="panelH" type="number" min="38" max="280" value="82"></label>'+
    checkBox('plateLegend',tr('plateLegend'),true)+checkBox('plateRows',tr('plateRows'),false)+btn('emitPlate','printNow',true)+'</div>'+
    '<details id="pens"><summary>'+tr('platePen')+'</summary><div class="measureTools"><label>'+tr('penWidth')+' <input id="penWidth" type="number" value=".35" min=".05" max="2" step=".05"></label>'+
    checkBox('penPaper',tr('penPaper'))+btn('penOpen','penOpen')+'<input id="penFile" type="file" accept=".dat,.plt,.hpgl" hidden>'+btn('penBack','penBack')+
    '</div><small role="status" id="penStatus"></small><div id="penPreview"></div></details>'+
    '<small>'+tr('plateHint')+'</small><div id="plateStatus" role="status"></div><div id="plateWindow"></div></div>');
  for(let j=0;j<4;j++)$('panel'+j).value=plots[j]?j:'';
  const cfg=printSettings;
  const dims=cfg.size==='Letter'?[215.9,279.4]:cfg.size==='A3'?[297,420]:[210,297];
  if(cfg.dir==='landscape')dims.reverse();
  const [width,height]=dims.map(v=>v-2*cfg.margin-1);
  const pens=connectPenPreview(plots);
  function refresh(){
    const cols=Number($('plateCols').value),w=Number($('panelW').value),h=Number($('panelH').value);
    const list=[0,1,2,3].map(i=>$('panel'+i).value).filter(s=>s!=='').map(i=>plots[+i]);
    const group={symbols:[...new Set(list.flatMap(a=>a.curves.map(c=>c.symbol)))],
      top:Math.ceil(Math.log10(Math.max(1,...list.flatMap(a=>a.curves.map(c=>Math.max(...c.y)))))),
      decades:Math.max(4,...list.map(a=>a.decades))};
    const legend=group.symbols.map((s,i)=>'<span style="color:'+colors[i%colors.length]+'" >'+(cfg.gray?["━━","– –","···","–·–","━·━","━ ━"][i%6]:"━━")+" "+esc(s)+'</span>').join(' &nbsp; ');
    const header='<div class="plateTitle">VLSI Studio · '+esc(fileName)+' · '+tr('total')+'</div>';
    const panels=list.map((r,i)=>'<div class="figurePanel" style="width:'+w+'mm;height:'+h+'mm">'+platePanel(r,i,group)+'</div>').join('');
    const grid='<div class="figureGrid" style="grid-template-columns:repeat('+Math.min(cols,list.length||1)+','+w+'mm)">'+panels+'</div>';
    let pages=[header+'<div class="ruler50">50 mm</div>'+grid+($('plateLegend').checked?'<div class="commonLegend">'+legend+'</div>':'')];
    if($('plateRows').checked){
      const rows=list.flatMap(r=>r.curves.flatMap(c=>r.x.map((x,i)=>[r.i+1,i+1,c.symbol,fmt(x,7),exp(c.y[i]),i<r.no?'—':exp(c.active[i])])));
      const limit=Math.max(1,Math.floor((height-32)/6));
      const heading='<table><thead><tr>'+['#','i','ELEM','x [µm]',tr('total')+' [cm⁻³]',tr('active')+' [cm⁻³]'].map(s=>'<th>'+esc(s)+'</th>').join('')+'</tr></thead><tbody>';
      for(let i=0;i<rows.length;i+=limit)pages.push(header+heading+rows.slice(i,i+limit).map(row=>'<tr>'+row.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table>');
    }
    const tag=result.runLabel;
    $('plateWindow').classList.toggle('inkOnly',cfg.gray);
    $('plateWindow').innerHTML=pages.map((html,i)=>'<div class="sciencePage" style="width:'+width+'mm;height:'+height+'mm"><div class="plateBody">'+html+'</div><div class="plateFoot">'+esc(tag)+' · '+(i+1)+' / '+pages.length+'</div></div>').join('');
    const bad=!list.length||w<40||h<38||[...$('plateWindow').querySelectorAll('.plateBody,.plateTitle')].some(el=>el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1)||
      [...$('plateWindow').querySelectorAll('text')].some(el=>{const b=el.getBBox();return b.x<0||b.x+b.width>490||b.y<0||b.y+b.height>399});
    $('plateStatus').textContent=tr(bad?'plateOverflow':'plateFit')+' · '+pages.length;
    $('emitPlate').disabled=bad;
    pens();
  }
  $('plateLab').onchange=refresh;
  $('emitPlate').onclick=async()=>{
    await document.fonts.ready;refresh();
    if($('emitPlate')?.disabled)return;
    $('pageSize').textContent='@page {size:'+cfg.size+' '+cfg.dir+';margin:'+cfg.margin+'mm}';
    $('paper').style.filter='none';
    $('paper').classList.toggle('inkOnly',cfg.gray);
    $('paper').innerHTML=$('plateWindow').innerHTML;
    $('dialog').close();document.body.classList.add('printSheet');
    window.print();
  };
  refresh();
}
