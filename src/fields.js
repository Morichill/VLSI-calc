'use strict';
// A rectilinear field has increasing x/y axes (µm), row-major nodal samples,
// optional two-component flux and field vectors. A null sample is a hole.
function checkGrid(g){
  const axis=a=>Array.isArray(a)&&a.length>1&&a.length<=1024&&a.every((v,i)=>Number.isFinite(v)&&Math.abs(v)<=1e7&&(!i||v-a[i-1]>1e-12));
  if(!g||!axis(g.x)||!axis(g.y)||g.x.length*g.y.length>65536)throw Error('x, y');
  for(const key of ['c','flux','electric']){
    const a=g[key];
    if(a==null&&key!=='c')continue;
    if(!Array.isArray(a)||a.length!==g.y.length||!a.every(row=>Array.isArray(row)&&row.length===g.x.length&&row.every(v=>v===null||
      (key==='c'?Number.isFinite(v)&&Math.abs(v)<1e40:Array.isArray(v)&&v.length===2&&v.every(Number.isFinite)))))throw Error(key);
  }
  if(!g.c.some(row=>row.some(Number.isFinite)))throw Error('c');
  return g;
}
function cellIndex(a,t){
  if(t<a[0]||t>a.at(-1))return -1;
  let i=0,j=a.length-1;
  while(j-i>1){const m=(i+j)>>1;if(t<a[m])j=m;else i=m}
  return i;
}
function gridSample(g,x,y,field='c'){
  const i=cellIndex(g.x,x),j=cellIndex(g.y,y),v=g[field];
  if(i<0||j<0||!v)return null;
  const u=(x-g.x[i])/(g.x[i+1]-g.x[i]),w=(y-g.y[j])/(g.y[j+1]-g.y[j]);
  const points=[v[j][i],v[j][i+1],v[j+1][i],v[j+1][i+1]];
  if(points.includes(null))return null;
  const blend=([a,b,c,d])=>(a*(1-u)+b*u)*(1-w)+(c*(1-u)+d*u)*w;
  return field==='c'?blend(points):[0,1].map(k=>blend(points.map(p=>p[k])));
}
function gridTrace(g,points){
  const samples=[];let length=0;
  for(let j=1;j<points.length;j++){
    const [x,y]=points[j-1],dx=points[j][0]-x,dy=points[j][1]-y,d=Math.hypot(dx,dy);
    if(!d)continue;
    // Include intersections with every cell edge. Midpoints expose masked cells.
    const cuts=[0,1];
    for(const [axis,a,b] of [[g.x,x,dx],[g.y,y,dy]])if(b)for(const v of axis){
      const u=(v-a)/b;if(u>0&&u<1)cuts.push(u);
    }
    const knots=[...new Set(cuts)].sort((a,b)=>a-b);
    const push=t=>samples.push([length+t*d,x+t*dx,y+t*dy,gridSample(g,x+t*dx,y+t*dy)]);
    if(!samples.length)push(0);
    for(let k=1;k<knots.length;k++){push((knots[k-1]+knots[k])/2);push(knots[k])}
    length+=d;
  }
  return samples;
}
function sampleField(frame){
  const x=Array.from({length:49},(_,i)=>i/12),y=Array.from({length:33},(_,i)=>i/12);
  const map=f=>y.map(b=>x.map(a=>a<.6&&b>2.1?null:f(a-1.7-frame*.35,b-1.3)));
  return {x,y,c:map((a,b)=>1e18*(Math.exp(-a*a-2*b*b)-.32)),flux:map((a,b)=>[a,2*b]),electric:map((a,b)=>[1,.45*a-.6*b])};
}
function profileField(r){
  const x=Array.from({length:13},(_,i)=>i/6),y=r.x.slice(r.no);
  const c=netDoping(r).slice(r.no).map(v=>x.map(()=>v));
  const phi=r.electric?.phi;
  const electric=phi?.length===y.length?y.map((_,j)=>{
    const a=Math.max(0,j-1),b=Math.min(y.length-1,j+1);
    return x.map(()=>[0,-(phi[b]-phi[a])*1e4/(y[b]-y[a])]);
  }):null;
  return {x,y,c,electric};
}
function fieldSvg(g,opt){
  const {x,y,c}=g,w=636,h=348,dx=x.at(-1)-x[0],dy=y.at(-1)-y[0];
  const X=v=>58+w*(v-x[0])/dx,Y=v=>26+h*(v-y[0])/dy;
  const f=t=>Number(t.toFixed(4)),point=([a,b])=>f(X(a))+','+f(Y(b));
  const text=(a,b,t)=>'<text x="'+a+'" y="'+b+'" font-size="12" fill="#253f59">'+esc(t)+'</text>';
  const {lo,hi,levels,nonlinear,diverge}=opt;
  const trans=v=>nonlinear?Math.sign(v)*Math.log1p(1000*Math.abs(v)/Math.max(Math.abs(lo),Math.abs(hi))):v;
  const gradient=v=>{
    const a=trans(lo),b=trans(hi),t=trans(Math.max(lo,Math.min(hi,v)));
    if(diverge&&lo<0&&hi>0)return 'hsl('+(t<0?218:8)+' 74% '+(96-57*Math.abs(t/(t<0?a:b)))+'%)';
    const u=(t-a)/(b-a);return 'hsl('+(232-190*u)+' 76% '+(24+38*u)+'%)';
  };
  let low=0,high=0,missing=0,tiles='',lines=levels.map(()=>''),vectors='';
  for(let j=0;j<y.length-1;j++)for(let i=0;i<x.length-1;i++){
    const p=[[x[i],y[j]],[x[i+1],y[j]],[x[i+1],y[j+1]],[x[i],y[j+1]]];
    const v=[c[j][i],c[j][i+1],c[j+1][i+1],c[j+1][i]],hole=v.includes(null);
    const a=X(x[i]),b=Y(y[j]),width=X(x[i+1])-a,height=Y(y[j+1])-b;
    const mean=hole?0:v.reduce((t,s)=>t+s,0)/4;
    if(hole)missing++;else{if(Math.min(...v)<lo)low++;if(Math.max(...v)>hi)high++}
    tiles+='<rect x="'+f(a)+'" y="'+f(b)+'" width="'+f(width+.03)+'" height="'+f(height+.03)+'" fill="'+(hole?'url(#missingField)':gradient(mean))+'"/>';
    if(hole)continue;
    levels.forEach((z,k)=>{
      const cross=[];
      for(let m=0;m<4;m++){
        const n=(m+1)%4;
        if((v[m]<z)===(v[n]<z))continue;
        const q=(z-v[m])/(v[n]-v[m]);
        cross.push(point(p[m].map((r,d)=>r+q*(p[n][d]-r))));
      }
      if(cross.length===4&&((v[0]-z)*(v[2]-z)<(v[1]-z)*(v[3]-z)))cross.push(cross.shift());
      for(let m=0;m<cross.length;m+=2)lines[k]+='M'+cross[m]+'L'+cross[m+1];
    });
  }
  for(let j=0;j<10;j++)for(let i=0;i<16;i++){
    const a=x[0]+dx*(i+.5)/16,b=y[0]+dy*(j+.5)/10;
    if(gridSample(g,a,b)==null)continue;
    const v=opt.flux&&gridSample(g,a,b,'flux');
    if(v&&Math.hypot(...v)){
      const angle=Math.atan2(v[1]*h/dy,v[0]*w/dx)*180/Math.PI;
      vectors+='<path class="fluxArrow" transform="translate('+X(a)+' '+Y(b)+') rotate('+angle+')" stroke="#15203c" stroke-width="1.6" fill="none" d="M-9 0H9l-5 -4m5 4l-5 4"/>';
    }
  }
  if(opt.electric&&g.electric){
    const trace=(a,b,dir)=>{
      const path=[];
      for(let n=0;n<250;n++){
        const v=gridSample(g,a,b,'electric');
        if(!v||gridSample(g,a,b)==null||!Math.hypot(...v))break;
        path.push(point([a,b]));
        const step=dir/Math.hypot(v[0]/dx,v[1]/dy)/150;
        a+=step*v[0];b+=step*v[1];
      }
      return path;
    };
    for(let i=1;i<12;i++){
      const a=x[0]+dx*i/12,b=y[0]+dy*((7*i)%12)/12;
      const path=trace(a,b,-1).reverse().concat(trace(a,b,1).slice(1));
      if(path.length>1)vectors+='<path class="electricPath" d="M'+path.join('L')+'" fill="none" stroke="#7de9f3" stroke-width="2" stroke-dasharray="5 3"/>';
    }
  }
  let legend=text(58,17,'x · '+tr('um'))+text(4,17,'y · '+tr('um'))+text(580,17,'Nᴅ − Nᴀ · cm⁻³');
  for(let i=0;i<=4;i++)legend+=text(52+i*w/4,393,fmt(x[0]+i*dx/4,4))+text(3,30+i*h/4,fmt(y[0]+i*dy/4,4));
  for(let i=0;i<128;i++)legend+='<rect x="'+(58+i*w/128)+'" y="404" width="5.1" height="11" fill="'+gradient(lo+(hi-lo)*i/127)+'"/>';
  legend+=text(58,432,(low?'◀ ':'')+exp(lo))+text(616,432,exp(hi)+(high?' ▶':''))+text(293,432,diverge&&hi===-lo?'0':'');
  const paths=lines.map((d,k)=>'<path class="isoLine" data-level="'+levels[k]+'" fill="none" stroke="'+['#fff','#ffe16c','#b4ffd2'][k%3]+'" stroke-width="2" d="'+d+'"/>').join('');
  return {low,high,missing,svg:'<svg id="fieldImage" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 724 440" width="100%"><defs><pattern id="missingField" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#eee"/><path stroke="#7e8798" d="M0 8L8 0"/></pattern></defs><g shape-rendering="crispEdges">'+tiles+'</g>'+vectors+paths+legend+'<g id="traceInk"></g></svg>',point};
}
Object.assign(strings,{
 fieldMap:'Карта 2D|2D map|二维图',mapDemo:'Учебное поле|Synthetic field|示例场',mapICE:'1D по глубине, одинаково по x|1D depth profile, uniform in x|一维深度分布，沿 x 均匀',
 mapLoad:'Загрузить сетку|Load grid|加载网格',isoSet:'Изолинии|Contours|等值线',diverge:'Разделить у нуля|Split at zero|以零为界',
 fluxArrows:'Поток|Flux|通量',ePaths:'Линии поля|Field lines|电场线',saturated:'Ячейки ниже / выше шкалы|Cells below / above scale|低于和高于色标的单元',
 uncomputed:'Без решения|Unsolved|无解',mapTrace:'Нажимайте на карту для ломаной. Значения в вершинах по часовой стрелке от верхней левой.|Click to draw a polyline. Corners run clockwise from top left.|点击绘制折线。顶点值从左上角开始顺时针排列。',
 clearLine:'Стереть линию|Clear line|清除折线',gridInvalid:'Проверьте оси, сетку и диапазон|Check axes, grid and range|请检查网格、坐标和范围'
});
let lastField=null;
$('fieldMap').onclick=()=>{
  let grids=[],points=[],index=0,trace=[],frame;
  const button=k=>'<button id="'+k+'">'+tr(k)+'</button>';
  dialog(tr('fieldMap'),'<div id="fieldLab" class="scienceLab"><div class="measureTools"><select id="gridSource">'+opt('demo',tr('mapDemo'))+(result?.plots.length?opt('ice',tr('mapICE')):'')+'</select><select id="gridIndex"></select>'+button('mapLoad')+'<input id="gridFile" type="file" accept=".json" hidden><button id="gridCopy">JSON ↓</button><button id="gridSvg">SVG ↓</button></div>'+
    '<div class="measureTools"><label>Min <input id="gridMin"></label><label>Max <input id="gridMax"></label><label>'+tr('isoSet')+' <input id="isoSet" value="0"></label>'+
    ['log1p','diverge','fluxArrows','ePaths'].map(k=>'<label><input type="checkbox" id="'+k+'" '+(k==='diverge'?'checked':'')+'>'+tr(k)+'</label>').join('')+'</div><div id="gridMessage" role="status"></div><div id="fieldView"></div><div class="measureTools">'+button('clearLine')+'<button id="gridCSV">CSV ↓</button><span id="vertex"></span></div><small>'+tr('mapTrace')+'</small><div id="traceChart"></div></div>');
  function tracePlot(){
    const g=grids[index];
    trace=gridTrace(g,points);$('gridCSV').disabled=!trace.length;
    $('traceInk').innerHTML='<polyline stroke="#ff4c86" stroke-width="3" fill="none" points="'+points.map(frame.point).join(' ')+'"/>'+points.map(p=>'<circle transform="translate('+frame.point(p)+')" r="4" fill="#eff" stroke="#bf2c61"/>').join('');
    const v=trace.filter(p=>p[3]!=null).map(p=>p[3]);
    $('traceChart').replaceChildren();
    if(!v.length)return;
    const min=Math.min(...v),max=Math.max(...v),length=trace.at(-1)[0];
    let d='',move=true;
    for(const [s,,,c] of trace){
      if(c==null){move=true;continue}
      d+=(move?'M':'L')+(95+s/length*580)+' '+(107-(c-min)/(max-min||1)*90);move=false;
    }
    $('traceChart').innerHTML='<svg viewBox="0 0 724 140" width="100%" fill="#345"><text x="3" y="20">'+exp(max)+'</text><text x="3" y="108">'+exp(min)+'</text><text x="285" y="132">s = 0 … '+fmt(length,5)+' '+tr('um')+'</text><path d="M95 10V107H675" fill="none" stroke="#a0b6c8"/><path d="'+d+'" fill="none" stroke="#2670bc" stroke-width="2"/></svg>';
  }
  function render(){
    index=+$('gridIndex').value;
    const g=grids[index],lo=Number($('gridMin').value),hi=Number($('gridMax').value);
    const levels=$('isoSet').value.trim().split(/[,;\s]+/).filter(Boolean).map(Number);
    if(!(hi>lo)||![hi,lo,...levels].every(Number.isFinite)||levels.length>16){$('gridMessage').textContent=tr('gridInvalid');return}
    $('fluxArrows').disabled=!g.flux;$('ePaths').disabled=!g.electric;
    frame=fieldSvg(g,{lo,hi,levels,nonlinear:$('log1p').checked,diverge:$('diverge').checked,flux:$('fluxArrows').checked,electric:$('ePaths').checked});
    $('gridMessage').textContent=tr('saturated')+' '+frame.low+' / '+frame.high+' · '+tr('uncomputed')+' '+frame.missing;
    $('fieldView').innerHTML=frame.svg;
    lastField={grids,index,svg:frame.svg,source:$('gridSource').selectedOptions[0].textContent};
    $('fieldImage').onclick=e=>{
      const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(e.currentTarget.getScreenCTM().inverse());
      const u=(pt.x-58)/636,v=(pt.y-26)/348;
      if(u<0||v<0||u>1||v>1)return;
      const x=g.x[0]+(g.x.at(-1)-g.x[0])*u,y=g.y[0]+(g.y.at(-1)-g.y[0])*v;
      const i=cellIndex(g.x,x),j=cellIndex(g.y,y);
      $('vertex').textContent='['+i+', '+j+'] '+[g.c[j][i],g.c[j][i+1],g.c[j+1][i+1],g.c[j+1][i]].map(t=>t==null?'—':exp(t)).join(' · ');
      if(points.length<48)points.push([x,y]);tracePlot();
    };
    $('vertex').textContent='';tracePlot();
  }
  function use(next){
    if(!Array.isArray(next)||!next.length||next.length>128)throw Error('slices');
    next.forEach(checkGrid);
    grids=next;points=[];
    $('gridIndex').innerHTML=grids.map((g,i)=>opt(i,'#'+(i+1))).join('');
    let max=0;
    for(const g of grids)for(const row of g.c)for(const v of row)max=Math.max(max,Math.abs(v));
    $('gridMin').value=-(max||1);$('gridMax').value=max||1;$('isoSet').value='0';render();
  }
  let external;
  $('gridSource').onchange=()=>use($('gridSource').value==='demo'?[sampleField(0),sampleField(1)]:$('gridSource').value==='ice'?result.plots.slice(0,128).map(profileField):external);
  $('mapLoad').onclick=()=>$('gridFile').click();
  $('gridFile').onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    try{
      if(file.size>16000000)throw Error('16 MB');
      const obj=JSON.parse(await file.text()),list=obj.slices??[obj];
      if(!Array.isArray(list)||!list.length||list.length>128)throw Error('slices');
      list.forEach(checkGrid);external=list;
      if(!$('gridSource').querySelector('[value="file"]'))$('gridSource').add(new Option('JSON','file'));
      $('gridSource').value='file';use(list);
    }catch(err){$('gridMessage').textContent=tr('gridInvalid')+' · '+err.message}
    e.target.value='';
  };
  for(const id of ['gridIndex','gridMin','gridMax','isoSet','log1p','diverge','fluxArrows','ePaths'])$(id).onchange=render;
  $('clearLine').onclick=()=>{points=[];tracePlot()};
  $('gridCSV').onclick=()=>download('trace.csv','s_um,x_um,y_um,Nnet_cm-3\n'+trace.map(row=>row.join(',')).join('\n'),'text/csv');
  $('gridSvg').onclick=()=>download('field.svg',$('fieldImage').outerHTML,'image/svg+xml');
  $('gridCopy').onclick=()=>download('field.json',JSON.stringify({slices:grids}),'application/json');
  $('gridSource').onchange();
};
