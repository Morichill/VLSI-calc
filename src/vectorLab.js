'use strict';
function vectorSheet(){
  const t=labText;
  const activePlot=current,available=result.plots;
  const cfg={...printSettings};
  const select=(id,label,values)=>'<label>'+label+' <select id="'+id+'">'+values.map(([v,s])=>opt(v,s)).join('')+'</select></label>';
  const choices=values=>values.map(v=>[v,v]);
  const sources=[['plot',tr('printPlot')]];
  if(activePlot.hpgl)sources.push(['plotter',t('PLOTER · исходный лист|PLOTER · original sheet|PLOTER · 原始图纸')]);
  sources.push(['test',t('Контрольный лист|Test sheet|测试页')],['pair','A + B · PLOT']);
  const others=available.flatMap((r,i)=>i===activePlot.i?[]:[[i,'PLOT '+(i+1)+' · '+(r.title||'')]]);
  dialog('Win386 · '+t('Графический лист|Vector sheet|矢量图纸'),
    '<div class="actions">'+select('vecSource',t('Источник|Source|来源'),sources)+
    select('vecOverlay',t('Наложить B|Overlay B|叠加 B'),[['','—'],...others])+
    select('vecSize',tr('paperSize'),choices(['A4','A3','Letter']))+
    select('vecDir',tr('orientation'),['portrait','landscape'].map(k=>[k,tr(k)]))+
    '<label>'+tr('margin')+' <input id="vecMargin" type="number" min="0" max="30" step=".5" required></label></div>'+
    '<div class="actions">'+select('vecMode',t('Масштаб|Scale|缩放'),[['fit',t('Вписать в поля|Fit inside margins|适合页边距')],['screen',t('Окно Win386|Win386 viewport|Win386 视口')]])+
    select('vecLegend',t('Легенда|Legend|图例'),[['outside',t('Над графиком|Above plot|图表上方')],['native','PLCUR · Win386']])+
    select('vecDpi','DPI',choices([96,300,600]))+
    '<label><input type="checkbox" id="vecDash">'+t('Штрихи PENPATH|PENPATH dashes|PENPATH 虚线')+'</label>'+
    select('vecPen',t('Перо|Pen|画笔'),[[1,'1 · Win386'],[0,t('0 · одна точка|0 · one dot|0 · 单点')],[2,'2'],[4,'4']])+
    select('vecZoom',t('Просмотр, %|Preview, %|预览，%'),choices([50,75,100,200,400]))+
    '<label><input type="checkbox" id="vecHP">HPGL · XY</label>'+
    '<label hidden><input type="checkbox" id="vecRotate">'+tr('penPaper')+'</label><button id="vecPLT">PLT</button>'+
    '<button id="vecExport">JSON</button>'+btn('vecPrint','printNow',true)+'</div>'+
    '<div id="vecInfo" role="status"></div><small id="vecHint"></small>'+
    '<div id="vecPreview"></div><details><summary>'+t('Карта отклонений PDF|PDF difference map|PDF 差异图')+'</summary><input type="file" id="vecDiff" accept="image/png"><div id="vecScroll"><img id="vecMap" hidden alt="Δ PDF"></div></details>');
  $('vecDir').value=cfg.dir;$('vecSize').value=cfg.size;$('vecMargin').value=cfg.margin;
  $('vecDpi').value=300;$('vecZoom').value=75;
  const previous=selected().at(-2);
  if(previous&&!activePlot.output?.fresh)$('vecOverlay').value=previous.i;
  let lastKey,commands,scene;
  let job,markup;
  function zoom(){
    for(const elem of [$('vecPreview').firstElementChild,$('vecMap')])if(elem)elem.style.zoom=Number($('vecZoom').value)/100;
  }
  function sheetJob(source){
    const dpi=+$('vecDpi').value,pen=+$('vecPen').value;
    if(source==='plotter'){
      const key='plotter/'+cfg.rotate;
      if(lastKey!==key){
        scene=readPenSheet(activePlot.hpgl,cfg.rotate);
        lastKey=key;
      }
      return winPlotterPage(scene,cfg,dpi,pen);
    }
    const key=[source,cfg.secondary,cfg.legend,cfg.dashed].join('/');
    if(lastKey!==key){
      let a=source==='test'?null:activePlot,b=cfg.secondary?available[cfg.secondary-1]:null;
      if(source==='pair')[a,b]=winOverlaySample();
      commands=winCommands(a,cfg.legend==='outside',b,cfg.dashed);
      lastKey=key;
    }
    return winVector(cfg.hpgl?winPlotter(commands).mapped:commands,cfg,dpi,$('vecMode').value,pen);
  }
  function sourceControls(source){
    const plotter=source==='plotter';
    $('vecOverlay').disabled=source!=='plot'||!others.length;
    for(const id of ['vecMode','vecLegend','vecOverlay','vecDash','vecHP'])$(id).parentElement.hidden=plotter;
    for(const id of ['vecMode','vecLegend','vecHP'])$(id).disabled=plotter;
    $('vecDash').disabled=plotter||source==='test';
    $('vecRotate').parentElement.hidden=!plotter;
    let hint=t('Пунктир показывает поля. В режиме окна Win386 рисунок может выходить за них. Установите масштаб печати 100 % и отключите колонтитулы.|Dashed lines mark margins. Win386 viewport mode can crop the plot. Print at 100% without headers or footers.|虚线表示页边距。Win386 视口可能裁剪图形。请采用 100% 缩放并禁用页眉页脚。');
    if(plotter)hint=t('PLT сохраняет исходные команды PLOTER. Поворот и поля действуют только на просмотр и печать.|PLT keeps the original PLOTER commands. Rotation and margins affect preview and printing only.|PLT 保留原始 PLOTER 命令。旋转和页边距仅影响预览和打印。');
    if(source==='plot'){
      const help=activePlot.hpgl?
        t('Для точной копии PLT выберите источник «PLOTER · исходный лист».|For an exact PLT copy choose “PLOTER · original sheet”.|要精确复制 PLT，请选择“PLOTER · 原始图纸”。'):
        t('Для исходного листа плоттера выполните PLOT PAPER=TRUE.|Run PLOT PAPER=TRUE to obtain the original plotter sheet.|运行 PLOT PAPER=TRUE 获取原始绘图仪图纸。');
      hint=help+' '+hint;
    }
    $('vecHint').textContent=hint;
  }
  function update(){
    const source=$('vecSource').value,plotter=source==='plotter';
    sourceControls(source);
    const invalid=!$('vecMargin').checkValidity();
    $('vecPLT').disabled=invalid&&!plotter;
    $('vecPrint').disabled=$('vecExport').disabled=invalid;
    if(invalid){$('vecPreview').replaceChildren();$('vecInfo').textContent=tr('margin');return}
    cfg.dir=$('vecDir').value;cfg.size=$('vecSize').value;cfg.margin=$('vecMargin').valueAsNumber;
    cfg.primary=source==='plot'||plotter?activePlot.i+1:null;
    cfg.secondary=source==='plot'&&$('vecOverlay').value!==''?Number($('vecOverlay').value)+1:null;
    cfg.legend=plotter?'plotter':$('vecLegend').value;
    cfg.dashed=!$('vecDash').disabled&&$('vecDash').checked;
    cfg.hpgl=plotter||$('vecHP').checked;
    cfg.rotate=plotter&&$('vecRotate').checked;
    try{job=sheetJob(source)}
    catch(error){
      if(!plotter)throw error;
      $('vecPrint').disabled=$('vecExport').disabled=true;
      $('vecPreview').replaceChildren();
      $('vecInfo').textContent=tr(error.message==='penSize'?'penSize':'penError');
      return;
    }
    const {width,height,w,h,dot,margin,thickness,shapes,sx,sy}=job;
    const mm=v=>Number(v.toFixed(5));
    const body=shapes.map(({from,point:[x,y],color,text,rot,pen,degrees})=>{
      let ink='black';
      if(!cfg.gray)ink=plotter?colors[(pen-1)%colors.length]:'rgb('+[color&255,(color>>8)&255,(color>>16)&255]+')';
      if(from)return '<path d="M'+mm(from[0])+' '+mm(from[1])+'L'+mm(x)+' '+mm(y)+'" fill="none" stroke="'+ink+'" stroke-width="'+mm(thickness)+'"/>';
      if(plotter)return '<text transform="translate('+mm(x)+' '+mm(y)+') rotate('+mm(degrees)+')" font-size="'+mm(104*job.mmPerUnit)+'" textLength="'+mm(text.length*64*job.mmPerUnit)+'" lengthAdjust="spacingAndGlyphs" style="white-space:pre" fill="'+ink+'">'+esc(text)+'</text>';
      return '<text transform="translate('+mm(x)+' '+mm(y)+') rotate('+(rot?-90:0)+')" font-size="'+mm(36*sy*dot)+'" fill="'+ink+'" dominant-baseline="hanging">'+esc(text)+'</text>';
    }).join('');
    // One SVG user unit is one mm in both the preview and the PDF.
    const layer='<svg x="'+margin+'" y="'+margin+'" width="'+mm(w*dot)+'" height="'+mm(h*dot)+'" overflow="hidden">'+body+'</svg>';
    const guide='<rect x="'+margin+'" y="'+margin+'" width="'+(width-2*margin)+'" height="'+(height-2*margin)+'" stroke="#008d8b" fill="none" stroke-dasharray="2 1" stroke-width=".22"/>';
    const sheet=guides=>'<svg class="vectorPage" xmlns="http://www.w3.org/2000/svg" style="display:block;background:white;width:'+width+'mm;height:'+height+'mm" viewBox="0 0 '+width+' '+height+'" font-family="Consolas,monospace">'+layer+(guides?guide:'')+'</svg>';
    markup=sheet(false);
    $('vecPreview').innerHTML=sheet(true);
    const details=plotter?tr('penStrokes')+' '+job.strokes+' · '+tr('penLabels')+' '+job.labels+' · RO '+job.angle+'°':
      'X × '+(sx*dot*10).toFixed(3)+' · Y × '+(sy*dot*10).toFixed(3);
    $('vecInfo').textContent=width+' × '+height+' mm · '+w+' × '+h+' px · '+details+' · '+tr('penWidth')+' '+thickness.toFixed(4);
    zoom();
  }
  $('vecDiff').onchange=()=>{
    const file=$('vecDiff').files[0],img=$('vecMap');
    img.hidden=true;
    if(file?.type!=='image/png')return;
    const reader=new FileReader();
    reader.onload=()=>{img.src=reader.result;img.hidden=false;zoom()};
    reader.readAsDataURL(file);
  };
  for(const id of ['vecSource','vecHP','vecRotate','vecDash','vecOverlay','vecLegend','vecSize','vecDir','vecMode','vecPen','vecDpi'])$(id).onchange=update;
  $('vecMargin').oninput=update;$('vecZoom').onchange=zoom;
  $('vecPLT').onclick=()=>{
    if($('vecSource').value==='plotter')download('icecrem-plot-'+(activePlot.i+1)+'.plt',activePlot.hpgl,'application/octet-stream');
    else download('win386-vector.plt',winPlotter(commands).text,'application/octet-stream');
  };
  $('vecExport').onclick=()=>download('win386-vector.json',JSON.stringify({settings:cfg,source:$('vecSource').value,
    toleranceMm:.7,job,printer:null,driver:null,measuredOffsetMm:null,accepted:null},null,2),'application/json');
  $('vecPrint').onclick=()=>{
    $('pageSize').textContent='@page {size:'+cfg.size+' '+cfg.dir+';margin:0} #paper{margin:0;padding:0}';
    $('paper').style.filter='none';$('paper').classList.remove('inkOnly');
    $('paper').innerHTML=markup;
    $('dialog').close();document.body.classList.add('printSheet');
    window.print();
  };
  update();
}
