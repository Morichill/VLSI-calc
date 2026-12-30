'use strict';

courseLab({
 name:'largeMap',title:'Рендер больших карт|Large map rendering|大型地图渲染',
 hint:'Ограничьте число элементов обзора. Увеличьте область, чтобы увидеть исходные точки. Экспорт сохраняет весь набор или выбранное окно.|Limit overview primitives. Zoom in to see original points. Export the entire dataset or the selected window.|限制总览图元数量。放大后查看原始点，并导出全部数据或所选区域。',
 fields:[['spec','Координаты и значения · JSON|Coordinates and values · JSON|坐标和值 · JSON',/*LARGE_MAP_EXAMPLE*/'']],
 file:'spec',fileLimit:largeMapLimit,
 run({spec}){return {...projectLargeMap(readLargeMap(spec)),input:undefined}},
 view(r){
  const t=labText,{viewport:v,units}=r.conditions;
  const labels={left:t('Слева|Left|左'),right:t('Справа|Right|右'),bottom:t('Снизу|Bottom|下'),top:t('Сверху|Top|上')};
  const fields=Object.entries(labels).map(([key,label])=>'<label>'+label+
   ' <input id="largeMap_'+key+'" type="number" step="any" value="'+v[key]+'"></label>').join('');
  return '<div id="largeMapControls" class="measureTools">'+fields+
   '<label>'+t('Обзор|Overview|总览')+' <select id="largeMapAggregate">'+
    [['mean',t('Среднее|Mean|平均值')],['min',t('Минимум|Minimum|最小值')],['max',t('Максимум|Maximum|最大值')]]
     .map(([id,label])=>opt(id,label)).join('')+'</select></label>'+
   '<button id="largeMapZoom">'+t('Показать область|Show window|显示区域')+'</button>'+
   '<button id="largeMapReset">'+t('Сбросить область|Reset window|重置区域')+'</button></div>'+
   '<p id="largeMapStatus" role="status"></p><canvas id="largeMapCanvas" width="'+v.width+'" height="'+v.height+
   '" aria-label="'+esc(t('Карта величины|Value map|数值地图')+' · '+units.value)+'" style="display:block;width:100%;height:auto"></canvas>'+
   '<div class="measureTools"><button id="largeMapSelection">'+t('Выгрузить исходные точки области|Export original points in window|导出区域原始点')+'</button>'+
   '<button id="largeMapFull">'+t('Выгрузить всю карту|Export all points|导出全部点')+'</button></div>';
 },
 mount(r){
  const t=labText,{units,source}=r.conditions,initial={...r.conditions.viewport};
  const canvas=$('largeMapCanvas'),ctx=canvas.getContext('2d'),status=$('largeMapStatus');
  const aggregate=$('largeMapAggregate'),selection=$('largeMapSelection');
  const keys=['left','right','bottom','top'];
  let valid=true;
  const field=key=>$('largeMap_'+key);
  function draw(){
   const v=r.conditions.viewport,s=r.summary,raw=s.mode==='points',w=canvas.width,h=canvas.height;
   ctx.clearRect(0,0,w,h);ctx.fillStyle='#edf3f7';ctx.fillRect(0,0,w,h);
   const left=48,top=18,right=18,bottom=37,ww=w-left-right,hh=h-top-bottom;
   const px=x=>left+(x-v.left)/(v.right-v.left)*ww,py=y=>top+(v.top-y)/(v.top-v.bottom)*hh;
   ctx.strokeStyle='#536c84';ctx.strokeRect(left,top,ww,hh);
   const tw=raw?4:ww/s.nx,th=raw?4:hh/s.ny;
   for(const row of r.rows){
    const u=s.max===s.min?0.5:(row.value-s.min)/(s.max-s.min);
    ctx.fillStyle='hsl('+(215-178*u)+' 68% '+(36+28*u)+'%)';
    ctx.fillRect(px(row.x)-tw/2,py(row.y)-th/2,tw,th);
   }
   ctx.fillStyle='#183856';ctx.font='12px sans-serif';
   ctx.fillText('x · '+units.position+' · '+v.left+' … '+v.right,left,h-10);
   ctx.fillText('y · '+units.position,left,12);
   ctx.fillText(labNumber(v.top),3,top+9);ctx.fillText(labNumber(v.bottom),3,h-bottom);
   status.dataset.mode=s.mode;status.dataset.drawn=s.drawn;status.dataset.visible=s.visible;
   status.textContent=(raw?t('Исходные точки|Original points|原始点'):
    t('Агрегация по бюджету элементов|Aggregated to fit primitive budget|按图元限额聚合'))+
    ' · '+s.drawn+'/'+s.visible+' · min '+labNumber(s.min)+' '+units.value+' ('+
    labNumber(s.minimumAt.x)+', '+labNumber(s.minimumAt.y)+') · max '+labNumber(s.max)+' '+units.value;
  }
  function apply(v){
   try{
    labCheck(keys.every(key=>Number.isFinite(v[key])&&Math.abs(v[key])<=1e9)&&v.right>v.left&&v.top>v.bottom,'viewport');
    Object.assign(r,projectLargeMap({...r.conditions,viewport:v}));
    for(const key of keys)field(key).value=v[key];
    aggregate.value=v.aggregate;valid=true;
    $('sheetJSON').disabled=$('sheetCSV').disabled=selection.disabled=false;
    draw();
   }catch(error){
    valid=false;ctx.clearRect(0,0,canvas.width,canvas.height);
    status.dataset.mode='empty';status.removeAttribute('data-drawn');status.removeAttribute('data-visible');
    status.textContent=t('Нет результата|No result|无结果')+' · '+error.message;
    $('sheetJSON').disabled=$('sheetCSV').disabled=selection.disabled=true;
   }
  }
  function rawExport(all){
   if(!valid&&!all)return;
   const options={stem:source.id+(all?'-all':'-window'),
    header:['x_'+units.position,'y_'+units.position,'value_'+units.value],
    rows:()=>largeMapPoints(r.conditions.data,all?null:r.conditions.viewport),
    total:all?r.summary.total:r.summary.visible};
   dialog(t('Исходные точки карты|Original map points|地图原始点'),tabularExportControls(options));
   mountTabularExport(options);
  }
  $('largeMapControls').oninput=e=>e.stopPropagation();
  $('largeMapZoom').onclick=()=>{
   const bounds=Object.fromEntries(keys.map(key=>[key,field(key).valueAsNumber]));
   apply({...r.conditions.viewport,...bounds,aggregate:aggregate.value});
  };
  $('largeMapReset').onclick=()=>apply(initial);
  canvas.onclick=event=>{
   if(!valid||r.summary.mode==='points')return;
   const v=r.conditions.viewport,w=canvas.width-66,h=canvas.height-55;
   const fx=(event.offsetX*canvas.width/canvas.clientWidth-48)/w;
   const fy=(event.offsetY*canvas.height/canvas.clientHeight-18)/h;
   if(fx<0||fx>1||fy<0||fy>1)return;
   const dx=v.right-v.left,dy=v.top-v.bottom;
   const x=v.left+fx*dx,y=v.top-fy*dy;
   apply({...v,left:Math.max(v.left,x-dx/4),right:Math.min(v.right,x+dx/4),
    bottom:Math.max(v.bottom,y-dy/4),top:Math.min(v.top,y+dy/4)});
  };
  selection.onclick=()=>rawExport(false);
  $('largeMapFull').onclick=()=>rawExport(true);
  aggregate.value=initial.aggregate;
  draw();
 }
});
