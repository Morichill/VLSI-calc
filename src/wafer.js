'use strict';
Object.assign(strings,{
 waferDesign:'Пластина|Wafer|晶圆',diameter:'Диаметр, мм|Diameter, mm|直径，mm',miller:'Срез (h k l)|Plane (h k l)|晶面 (h k l)',
 directionFlat:'Вдоль базового среза [u v w]|Along flat [u v w]|主定位边方向 [u v w]',
 miscut:'Наклон вокруг X, °|Miscut about X, °|绕 X 偏角，°',flatDepth:'Глубина среза, мм|Flat depth, mm|切边深度，mm',
 bevel:'Фаска, мм|Bevel, mm|倒角，mm',excludeEdge:'Отступ от фаски, мм|Edge exclusion beyond bevel, mm|倒角内禁区，mm',
 chipW:'Ширина кристалла, мм|Die width, mm|芯片宽度，mm',chipH:'Высота кристалла, мм|Die height, mm|芯片高度，mm',
 waferAxes:'Оси X, Y, Z в базисе кристалла|X, Y, Z in the crystal basis|晶体基底中的 X、Y、Z',
 chipSelect:'Выберите кристалл мышью|Click a die to select|点击选择芯片',
 waferNote:'Кубическая решётка. Вектор среза должен лежать в исходной плоскости. Геометрия сохраняется в проекте. Физическая модель ICE 4.3 использует только ORNT=100 или 111, указанный в SUBSTR.|Cubic lattice. The flat direction must lie in the original plane. Geometry is saved in the project. ICE 4.3 uses only ORNT=100 or 111 from SUBSTR.|立方晶格。定位边方向须在原始晶面内。几何数据随项目保存。ICE 4.3 仅使用 SUBSTR 指定的 ORNT=100 或 111。',
 waferInvalid:'Проверьте размеры и индексы. Требуется h·u + k·v + l·w = 0.|Check dimensions and indices. Require h·u + k·v + l·w = 0.|请检查尺寸与指数，须满足 h·u + k·v + l·w = 0。'
});
const waferDefaults={diameter:150,miller:'1 0 0',directionFlat:'0 1 0',miscut:0,flatDepth:3,bevel:.5,excludeEdge:2,chipW:10,chipH:8};
function waferGeometry(spec){
  const {diameter,miller,directionFlat,miscut,flatDepth,bevel,excludeEdge,chipW,chipH}=spec;
  const normal=s=>{
    const v=String(s).trim().split(/[ ,]+/).map(Number),size=Math.hypot(...v);
    if(v.length!==3||!size||!v.every(k=>Number.isInteger(k)&&Math.abs(k)<=99))throw Error('hkl');
    return v.map(k=>k/size);
  };
  const x=normal(directionFlat),n=normal(miller);
  if(Math.abs(x.reduce((s,v,i)=>s+v*n[i],0))>1e-10)throw Error('uvw');
  const y=n.map((_,i)=>n[(i+1)%3]*x[(i+2)%3]-n[(i+2)%3]*x[(i+1)%3]);
  const t=miscut*Math.PI/180,c=Math.cos(t),s=Math.sin(t);
  const axes=[x,y.map((v,i)=>c*v+s*n[i]),n.map((v,i)=>c*v-s*y[i])];
  const r=diameter/2,usable=r-bevel-excludeEdge;
  if(![diameter,miscut,flatDepth,bevel,excludeEdge,chipW,chipH].every(Number.isFinite)||r<=0||r>400||Math.abs(miscut)>90||
    Math.min(flatDepth,bevel,excludeEdge)<0||Math.min(chipH,chipW)<=0||usable<=flatDepth||diameter**2/(chipW*chipH)>12000||
    Math.max(chipH,chipW)>diameter)throw Error('dimensions');
  const dies=[];
  for(let i=-Math.floor(r/chipW);i<=r/chipW;i++)for(let j=-Math.floor(r/chipH);j<=r/chipH;j++){
    const a=i*chipW,b=j*chipH;
    if(Math.hypot(Math.abs(a)+chipW/2,Math.abs(b)+chipH/2)>usable||b-chipH/2<flatDepth-usable)continue;
    dies.push({id:i+','+j,x:a,y:b,xyz:x.map((v,k)=>a*v+b*axes[1][k])});
  }
  if(!dies.length)throw Error('empty');
  return {axes,dies,r,usable};
}
function readWafer(raw){
  if(!raw)return;
  const settings=Object.fromEntries(Object.keys(waferDefaults).map(k=>[k,raw[k]]));
  const grid=waferGeometry(settings);
  return {...settings,die:grid.dies.find(d=>d.id===raw.die)?.id||'0,0'};
}
$('waferDesign').onclick=()=>{
  const defaults=docs[active].wafer||waferDefaults;
  const fields=Object.keys(waferDefaults).map(k=>'<label>'+tr(k)+'<input id="wafer_'+k+'" type="'+(typeof waferDefaults[k]==='number'?'number" step="any':'text')+'" value="'+esc(defaults[k])+'"></label>').join('');
  dialog(tr('waferDesign'),'<div id="waferLab" class="scienceLab"><div class="measureTools">'+fields+'</div><div id="waferError" role="alert"></div><div class="waferGrid"><div><div id="waferSketch"></div></div><div><h3>'+tr('waferAxes')+'</h3><div id="waferMatrix"></div><p>'+tr('chipSelect')+'</p><div id="chipInfo"></div><div class="actions"><button id="applyWafer" class="primary">'+tr('apply')+'</button><button id="waferFile">JSON ↓</button><button id="geometry2">'+tr('geometry2')+'</button></div></div></div><small>'+tr('waferNote')+'</small></div>');
  const resetView=svgView($('waferSketch'));
  let highlighted;
  let spec,geometry,chosen=defaults.die||'0,0';
  function selectDie(id){
    const die=geometry.dies.find(v=>v.id===id)||geometry.dies.find(v=>v.id==='0,0')||geometry.dies[0];
    chosen=die.id;spec.die=chosen;
    highlighted?.removeAttribute('fill');
    highlighted=$('waferSketch').querySelector('[data-die="'+chosen+'"]');
    highlighted?.setAttribute('fill','#ea892c');
    $('chipInfo').innerHTML='<b>№ '+chosen+' · '+geometry.dies.length+'</b><p>X '+fmt(die.x,5)+' mm · Y '+fmt(die.y,5)+' mm</p><p>[100] / [010] / [001]<br>'+die.xyz.map(v=>fmt(v,6)).join(' / ')+' mm</p>';
  }
  function render(){
    try{
      spec=Object.fromEntries(Object.keys(waferDefaults).map(k=>[k,typeof waferDefaults[k]==='number'?$('wafer_'+k).valueAsNumber:$('wafer_'+k).value]));
      geometry=waferGeometry(spec);
    }catch{
      $('waferSketch').replaceChildren();highlighted=null;resetView();$('chipInfo').replaceChildren();$('waferMatrix').replaceChildren();
      $('waferError').textContent=tr('waferInvalid');$('waferFile').disabled=$('applyWafer').disabled=true;return;
    }
    $('waferError').textContent='';$('waferFile').disabled=$('applyWafer').disabled=false;
    const {r,dies,usable,axes}=geometry;
    function edge(radius,fill){
      const y=radius-spec.flatDepth,w=Math.sqrt(Math.max(0,radius**2-y*y));
      if(!w)return '<circle r="'+radius+'" fill="'+fill+'"/>';
      return '<path d="M'+(-w)+' '+y+'A'+radius+' '+radius+' 0 1 1 '+w+' '+y+'Z" fill="'+fill+'"/>';
    }
    $('waferSketch').innerHTML='<svg viewBox="-1.15 -1.15 2.3 2.3" width="100%"><g fill="#459abe" transform="scale('+1/r+')">'+edge(r,'#2c475f')+edge(r-spec.bevel,'#f2cfa5')+edge(usable,'#d5edf7')+dies.map(d=>'<rect data-die="'+d.id+'" x="'+(d.x-spec.chipW/2)+'" y="'+(-d.y-spec.chipH/2)+'" width="'+spec.chipW+'" height="'+spec.chipH+'" stroke="#f5fbff" stroke-width="'+(.005*r)+'"/>').join('')+'</g><path d="M-1.03 0H1.03 M0 1.03V-1.03" stroke="#193453" stroke-width=".006" pointer-events="none"/><text x="1.05" y=".03" font-size=".08">X</text><text x="-.025" y="-1.04" font-size=".08">Y</text></svg>';
    $('waferMatrix').innerHTML='<table><tbody>'+axes.map((a,i)=>'<tr><th>'+'XYZ'[i]+'</th>'+a.map(v=>'<td>'+v.toFixed(6)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
    resetView();selectDie(chosen);
  }
  $('geometry2').onclick=contourEditor;
  $('waferSketch').onclick=e=>{if(e.target.dataset.die)selectDie(e.target.dataset.die)};
  $('waferLab').oninput=render;
  $('applyWafer').onclick=()=>{docs[active].wafer=spec;changed=true;renderTabs();scheduleDraft();$('dialog').close()};
  $('waferFile').onclick=()=>download('wafer.json',JSON.stringify({spec,axes:geometry.axes,region:geometry.dies.find(d=>d.id===chosen),unit:'mm'},null,2),'application/json');
  render();
};
