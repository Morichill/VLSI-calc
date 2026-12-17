'use strict';
Object.assign(strings,{
 geometry2:'Контур 2D|2D contour|二维轮廓',geometry3:'Тела 3D|3D solids|三维实体',meshOne:'Сетка 1D|1D mesh|一维网格',
 spanX:'Ширина|Width|宽度',spanY:'Высота|Height|高度',mouth:'Устье|Opening|开口',floorW:'Дно|Bottom|底部',
 wallTilt:'Наклон от вертикали, °|Tilt from vertical, °|偏离垂直角，°',cornerR:'Радиус дна|Corner radius|底部圆角半径',
 mirrorHalf:'Отразить правую половину|Mirror right half|镜像右半部分',windowCut:'Вычесть окно|Subtract window|减去窗口',
 contourHint:'Размеры в мкм. Задайте дно или наклон. Для дополнительных окон введите массив замкнутых контуров JSON, например [[[1,1],[2,1],[2,2],[1,1]]]. Вложенные окна чередуют материал и пустоту. Скругление аппроксимируется 16 отрезками на угол.|Dimensions in μm. Specify bottom width or tilt. Add closed JSON windows such as [[[1,1],[2,1],[2,2],[1,1]]]. Nested windows alternate solid and void. Each fillet uses 16 segments.|尺寸单位 μm。指定底宽或倾角。可添加闭合 JSON 窗口，如 [[[1,1],[2,1],[2,2],[1,1]]]。嵌套轮廓交替表示实体和空腔。每个圆角用 16 段近似。',
 contourInvalid:'Проверьте размеры, радиус и замыкание|Check dimensions, radius and closure|检查尺寸、半径和闭合性',contourCross:'Пересечение или касание контуров|Contours intersect or touch|轮廓相交或接触',voidSpace:'Пустота|Void|空腔',nestDepth:'Вложенность|Nesting|嵌套深度',closeTol:'Допуск замыкания|Closure tolerance|闭合容差'
});
const contourDefaults={spanX:10,spanY:6,mouth:4,floorW:2,depth:3,cornerR:0,closeTol:.001,mirrorHalf:true,windowCut:false,windows:'[]'};
function polyIn(path,x,y){
  let inside=false;
  for(let i=0,j=path.length-1;i<path.length;j=i++){
    const [u,v]=path[i],[s,t]=path[j];
    if((v>y)!==(t>y)&&x<(s-u)*(y-v)/(t-v)+u)inside=!inside;
  }
  return inside;
}
function contourModel(spec){
  const {spanX:w,spanY:h,mouth:m,floorW:b,depth:d,cornerR:r,closeTol:tol}=spec;
  const fail=(k='contourInvalid')=>{throw Error(k)};
  if(![w,h,m,b,d,r,tol].every(Number.isFinite)||Math.min(w,h,m,b,d)<=0||Math.max(w,h)>1e6||r<0||tol<0||Math.max(m,b)>=w||d>=h)fail();
  const slope=(m-b)/(2*d),theta=Math.atan(slope),u=r*Math.tan((Math.PI/2-theta)/2);
  if(u>=b/2||u>=Math.hypot(d,(m-b)/2))fail();
  const half=[[w,0],[(w+m)/2,0]];
  for(let i=0;i<=(r?16:0);i++){
    const a=theta+(Math.PI/2-theta)*i/16;
    half.push([(w+b)/2-u+r*Math.cos(a),d-r+r*Math.sin(a)]);
  }
  const shape=spec.mirrorHalf?[[0,0],...half.slice(1).map(([x,y])=>[w-x,y]),...half.slice(1).reverse(),[w,0],[w,h],[0,h]]:
    [[0,0],...half.slice(1).reverse(),[w,0],[w,h],[0,h]];
  if(!spec.mirrorHalf)shape.splice(1,0,[w/2,0],[w/2,d]);
  let extra;
  try{extra=JSON.parse(spec.windows)}catch{fail()}
  if(!Array.isArray(extra)||extra.length>50||extra.reduce((s,p)=>s+(p?.length||0),0)>800)fail();
  const rings=[shape];
  for(const path of extra){
    if(!Array.isArray(path)||path.length<4||!path.every(v=>Array.isArray(v)&&v.length===2&&v.every(Number.isFinite)&&v[0]>0&&v[0]<w&&v[1]>0&&v[1]<h))fail();
    if(Math.hypot(path[0][0]-path.at(-1)[0],path[0][1]-path.at(-1)[1])>tol)fail();
    rings.push(path.slice(0,-1));
  }
  const det=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const edges=[];
  for(const poly of rings)for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length];
    if(Math.hypot(a[0]-b[0],a[1]-b[1])<1e-10)fail();
    for(const [c,e,owner,j] of edges){
      if(poly===owner&&(i===j+1||i===poly.length-1&&j===0))continue;
      if([0,1].some(k=>Math.max(a[k],b[k])<Math.min(c[k],e[k])||Math.max(c[k],e[k])<Math.min(a[k],b[k])))continue;
      if(det(a,b,c)*det(a,b,e)<=0&&det(c,e,a)*det(c,e,b)<=0)fail('contourCross');
    }
    edges.push([a,b,poly,i]);
  }
  const nesting=rings.map(p=>rings.filter(other=>other!==p&&polyIn(other,...p[0])).length);
  if(nesting.slice(1).some(n=>!n))fail('contourCross');
  const area=rings.reduce((sum,p,j)=>sum+(nesting[j]%2?-1:1)*Math.abs(p.reduce((s,a,i)=>s+det([0,0],a,p[(i+1)%p.length]),0))/2,0);
  return {w,h,area,rings,nesting,tilt:theta*180/Math.PI};
}
function readContour(raw){
  if(!raw)return;
  const spec=Object.fromEntries(Object.keys(contourDefaults).map(k=>[k,raw[k]]));
  if(typeof spec.windows!=='string'||typeof spec.mirrorHalf!=='boolean')throw Error('contourInvalid');
  contourModel(spec);return spec;
}
function contourEditor(){
  const initial=docs[active].contour||contourDefaults;
  const keys=['spanX','spanY','mouth','floorW','wallTilt','depth','cornerR','closeTol'];
  const fields=keys.map(k=>'<label>'+tr(k)+'<input id="geo_'+k+'" type="number" step="any" value="'+(initial[k]??0)+'"></label>').join('');
  dialog(tr('geometry2'),'<div id="contours" class="scienceLab"><small>'+tr('contourHint')+'</small><div class="measureTools">'+fields+checkBox('mirrorHalf',tr('mirrorHalf'),initial.mirrorHalf)+'<button id="windowCut">'+tr('windowCut')+'</button></div><textarea id="windows" style="height:56px">'+esc(initial.windows)+'</textarea><div id="geoWarn" role="alert"></div><div id="geoDrawing"></div><div id="geoArea"></div><div class="actions"><button id="geoApply" class="primary">'+tr('save')+'</button><button id="geoFile">JSON ↓</button><button id="toSolids">'+tr('geometry3')+'</button></div></div>');
  let spec,model;
  function render(e){
    try{
      spec=Object.fromEntries(keys.map(k=>[k,$('geo_'+k).valueAsNumber]));
      if(e?.target.id==='geo_wallTilt'){
        if(Math.abs(spec.wallTilt)>=90)throw Error('contourInvalid');
        spec.floorW=spec.mouth-2*spec.depth*Math.tan(spec.wallTilt*Math.PI/180);
        $('geo_floorW').value=spec.floorW;
      }
      delete spec.wallTilt;
      spec.windows=$('windows').value;spec.mirrorHalf=$('mirrorHalf').checked;spec.windowCut=spec.windows!=='[]';
      model=contourModel(spec);
      if(e?.target.id!=='geo_wallTilt')$('geo_wallTilt').value=fmt(model.tilt,9);
      $('geoWarn').textContent='';
    }catch(err){
      $('geoWarn').textContent=tr(err.message);$('geoDrawing').replaceChildren();$('geoArea').replaceChildren();
      $('geoApply').disabled=$('geoFile').disabled=$('toSolids').disabled=true;return;
    }
    $('geoApply').disabled=$('geoFile').disabled=$('toSolids').disabled=false;
    const {w,h,area,rings,nesting}=model;
    const path=rings.map(p=>'M'+p.map(v=>v.join(',')).join('L')+'Z').join('');
    $('geoDrawing').innerHTML='<svg viewBox="0 0 '+w+' '+h+'" width="100%" style="display:block;height:31vh"><path d="'+path+'" fill="#50a2be" stroke="#284f6c" fill-rule="evenodd" vector-effect="non-scaling-stroke"/></svg>';
    $('geoArea').textContent='Si '+fmt(area,9)+' µm² · '+tr('voidSpace')+' '+fmt(w*h-area,9)+' µm² · '+tr('nestDepth')+' '+nesting.join(', ');
  }
  $('windowCut').onclick=()=>{
    try{
      const windows=JSON.parse($('windows').value),x=spec.spanX/10,y=spec.spanY/10;
      windows.push([[x,y],[2*x,y],[2*x,2*y],[x,2*y],[x,y]]);
      $('windows').value=JSON.stringify(windows);render();
    }catch{$('geoWarn').textContent=tr('contourInvalid')}
  };
  $('contours').oninput=render;
  $('geoApply').onclick=()=>{docs[active].contour=spec;changed=true;renderTabs();scheduleDraft();$('dialog').close()};
  $('geoFile').onclick=()=>download('contour.json',JSON.stringify({unit:'um',spec,...model},null,2),'application/json');
  $('toSolids').hidden=typeof solidEditor!=='function';
  $('toSolids').onclick=()=>solidEditor(model);
  render();
}
