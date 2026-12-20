'use strict';
// Each field is one independently acquired, square-pixel, annotated section.
// Raster order runs from free surface (top) downwards.
const sectionMetrics=[
 ['open','Открытая пористость|Open porosity|开口孔隙率','%'],
 ['closed','Закрытая пористость|Closed porosity|闭口孔隙率','%'],
 ['throat','Горловина поры|Pore throat|孔喉','nm'],
 ['path','Извилистость каналов|Channel tortuosity|孔道曲折度','1'],
 ['network','Связность пустот|Void connectivity|孔隙连通性','%'],
 ['interface','Удельная граница пустот|Void perimeter density|孔隙周长密度','µm⁻¹'],
 ['bridge','Толщина перемычек|Ligament thickness|韧带厚度','nm'],
 ['thread','Прорастающие дислокации|Threading dislocations|穿透位错','cm⁻²'],
 ['spacing','Шаг сетки несоответствия|Misfit spacing|失配间距','nm'],
 ['segment','Длина сегмента|Segment length|线段长度','nm'],
 ['twin','Доля двойников|Twin fraction|孪晶比例','%'],
 ['fault','Дефекты упаковки|Stacking fault traces|层错迹线','µm⁻¹'],
 ['grain','Площадь сечения зерна|Grain section area|晶粒截面积','nm²'],
 ['tilt','Наклон колонн|Column tilt|柱倾角','°'],
 ['curve','Кривизна границы|Boundary curvature|界面曲率','µm⁻¹'],
 ['angle','Высокоугловые границы|High-angle boundaries|大角度晶界','%'],
 ['width','Ширина колонн|Column width|柱宽','nm'],
 ['domain','Хорда когерентной области|Coherent domain chord|相干域弦长','nm'],
 ['corr','Корреляционная длина рельефа|Surface correlation length|表面相关长度','nm'],
 ['peak','Высота пиков|Peak height|峰高','nm']
];
function sectionReference(key,seed){
 const random=depRand(seed),w=64,h=48;
 const phase=random()*6,shift=Math.floor(random()*3),a=4+Math.floor(random()*2);
 return trGrid(h,y=>trGrid(w,x=>{
  let v=false,level=200;
  if(key==='peak'||key==='corr')v=y>=22+a*Math.sin(x*.31+phase)+2*Math.cos(x*.61);
  else if(['open','closed','throat','path','network','interface','bridge'].includes(key)){
   v=Math.abs(x-14-4*Math.sin(y*.15+phase))<=a+(y>17&&y<25?-2:1)||
    (x-36)**2+(y-17)**2<=(a+3)**2||(x-48)**2+(y-34)**2<=(a+1)**2;
  }else if(['thread','spacing','grain','twin','domain'].includes(key)){
   const size=key==='thread'||key==='spacing'?2:a;
   v=(x%16-6-shift)**2+(y%16-8)**2<=size**2;
  }else{
   const centre=10+shift+(key==='curve'?5*Math.cos(.13*y+phase):.18*(y-24));
   for(let j=0;j<3;j++)if(y>=5&&y<=42&&Math.abs(x-centre-19*j)<=(key==='width'?a:2)){
    v=true;if(key==='angle')level=[24,73,134][j];
   }
  }
  if(key==='angle')return v?level:0;
  return v?(random()<.08?132:level):32;
 }));
}
function sectionRead(text){
 if(!text)return [];
 labCheck(text.length<=48000);
 const parts=text.trim().split(/\r?\n[ \t]*\r?\n+/);
 labCheck(parts.length<=24);
 return parts.map(part=>{
  const grid=part.trim().split(/\r?\n/).map(s=>{
   const fields=s.trim().split(/[,;\t ]+/);
   labCheck(fields.every(v=>/^\d{1,3}$/.test(v)&&Number(v)<=255)&&!/[;,]\s*[;,]/.test(s),
    'Нужна матрица целых 0–255|Expected integers 0–255|请输入 0–255 整数矩阵');
   return fields.map(Number);
  });
  labCheck(grid.length>=8&&grid.length<=256&&grid.length%2===0&&grid[0].length>=8&&
   grid[0].length<=256&&grid[0].length%2===0&&grid.every(v=>v.length===grid[0].length),
   'Размеры матрицы должны быть чётными, 8–256|Use even dimensions, 8–256|尺寸须为 8–256 的偶数');
  return grid;
 });
}
function sectionCoarse(g,angle){
 return trGrid(g.length/2,j=>trGrid(g[0].length/2,i=>{
  const y=2*j,x=2*i;
  return (g[y][x]+g[y+1][x]+g[y][x+1]+g[y+1][x+1])/4;
 }));
}
function sectionMeasure(grid,key,pitch,cut,exclude){
 const h=grid.length,w=grid[0].length,N=w*h;
 const map=Uint8Array.from(grid.flat(),v=>Number(key==='angle'?v>0:v>=cut));
 const labels=new Int32Array(N),queue=new Int32Array(N),groups=[];
 const neighbours=(i,fn)=>{
  if(i%w)fn(i-1);
  if(i%w<w-1)fn(i+1);
  if(i>=w)fn(i-w);
  if(i<N-w)fn(i+w);
 };
 const relief=key==='corr'||key==='peak';
 const faces=['open','closed','throat','path','network','interface','bridge'].includes(key);
 let cropped=0,rejected=0;
 for(let index=0;index<N;index++){
  if(!map[index]||labels[index])continue;
  let head=0,tail=1,top=false,bottom=false,side=false;
  queue[0]=index;labels[index]=1;
  const add=j=>{if(map[j]&&!labels[j]){labels[j]=1;queue[tail++]=j}};
  while(head<tail){
   const i=queue[head++];
   if(i<w)top=true;
   if(i>=N-w)bottom=true;
   if(i%w===0||i%w===w-1)side=true;
   neighbours(i,add);
  }
  const edge=side||(!faces&&!relief&&(top||bottom));
  if(edge)cropped++;
  if(exclude&&edge&&!relief){
   for(let j=0;j<tail;j++)map[queue[j]]=2;
   rejected+=tail;continue;
  }
  const cells=queue.slice(0,tail);
  if(faces&&top)for(const i of cells)map[i]=3;
  groups.push({top,bottom,cells});
 }
 const active=i=>map[i]===1||map[i]===3;
 const area=N-rejected,count=trSum(groups.map(g=>g.cells.length));
 const mean=a=>a.length?depMean(a):null;
 let value=null;
 if(key==='open'||key==='closed'||key==='twin'){
  const pixels=key==='twin'?count:trSum(groups.filter(g=>g.top===(key==='open')).map(g=>g.cells.length));
  if(area)value=100*pixels/area;
 }else if(key==='network'){
  if(count)value=100*groups.reduce((s,g)=>Math.max(s,g.cells.length),0)/count;
 }else if(key==='interface'){
  let edges=0;
  for(let i=0;i<N;i++)if(active(i))neighbours(i,j=>{if(!map[j])edges++});
  if(area)value=1000*edges/(N*pitch);
 }else if(key==='path'){
  const dist=new Int32Array(N);dist.fill(-1);
  let tail=0;
  for(let x=0;x<w;x++)if(active(x)){dist[x]=0;queue[tail++]=x}
  for(let j=0;j<tail;j++){
   const i=queue[j];
   if(i>=N-w){value=dist[i]/(h-1);break}
   neighbours(i,k=>{if(active(k)&&dist[k]<0){dist[k]=dist[i]+1;queue[tail++]=k}});
  }
 }else if(key==='thread'){
  value=groups.length*1e14/(N*pitch*pitch);
 }else if(key==='grain')value=mean(groups.map(g=>g.cells.length*pitch*pitch));
 else if(key==='angle'){
  // A nonzero pixel is an annotated boundary, encoded at 90° / 255.
  let total=0;
  let high=0;
  for(let i=0;i<N;i++)if(active(i)){
   total++;
   if(grid[Math.floor(i/w)][i%w]>=cut)high++;
   else map[i]=4;
  }
  if(total)value=100*high/total;
 }else if(relief){
  // Discard the first and last columns when the crop guard is enabled.
  const z=[];
  for(let x=exclude?1:0;x<w-(exclude?1:0);x++){
   let y=0;
   while(y<h&&!active(y*w+x))y++;
   if(y===0||y===h){z.length=0;break}
   z.push((h-y)*pitch);
  }
  if(z.length){
   const centre=mean(z),d=z.map(v=>v-centre),power=trSum(d.map(v=>v*v));
   if(key==='peak')value=Math.max(...d);
   else if(power>0){
    let last=1;
    for(let lag=1;lag<=z.length/2;lag++){
     let corr=0;
     for(let i=lag;i<z.length;i++)corr+=d[i]*d[i-lag]/power;
     if(corr<=1/Math.E){value=(lag-1+(last-1/Math.E)/(last-corr))*pitch;break}
     last=corr;
    }
   }
  }
 }else if(key==='domain'){
  // Vertical intercepts along the film normal, not an XRD size estimate.
  const chords=[];
  for(let x=0;x<w;x++){
   let run=0;
   for(let y=0;y<=h;y++){
    if(y<h&&active(y*w+x))run++;
    else if(run){chords.push(run*pitch);run=0}
   }
  }
  value=mean(chords);
 }else if(['width','bridge','spacing'].includes(key)){
  const spans=[];
  for(let y=0;y<h;y++){
   let prev=null;
   for(let x=0;x<w;){
    const start=x,tag=map[y*w+x];
    while(x<w&&map[y*w+x]===tag)x++;
    if(key==='bridge'){
     if(!tag&&start&&x<w&&active(y*w+start-1)&&active(y*w+x))spans.push((x-start)*pitch);
    }else if(active(y*w+start)){
     if(key==='spacing'){
      const mid=(x+start)/2;
      if(prev!==null)spans.push((mid-prev)*pitch);
      prev=mid;
     }else spans.push((x-start)*pitch);
    }
   }
  }
  value=mean(spans);
 }else{
  const readings=[];
  for(const {cells,top,bottom} of groups){
   const rows=new Map();
   for(const i of cells){
    const y=Math.floor(i/w);
    if(!rows.has(y))rows.set(y,[]);
    rows.get(y).push(i%w);
   }
   const line=[...rows].sort(([a],[b])=>a-b).map(([y,x])=>({x:mean(x),y,width:x.length}));
   if(key==='throat'){
    if(top&&bottom)readings.push(Math.min(...line.map(v=>v.width))*pitch);
   }else if(key==='tilt'&&line.length>1){
    const cy=mean(line.map(v=>v.y)),cx=mean(line.map(v=>v.x));
    const slope=trSum(line.map(v=>(v.y-cy)*(v.x-cx)))/trSum(line.map(v=>(v.y-cy)**2));
    readings.push(Math.atan(slope)*180/Math.PI);
   }else if(key==='curve'){
    const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
    for(let i=1;i<line.length-1;i++){
     const a=line[i-1],b=line[i],c=line[i+1];
     readings.push(2000*Math.abs(c.x-2*b.x+a.x)/(pitch*d(a,b)*d(b,c)*d(a,c)));
    }
   }else if(key==='segment'||key==='fault'){
    let length=0;
    for(let i=1;i<line.length;i++)length+=Math.hypot(1,line[i].x-line[i-1].x);
    if(line.length>1)readings.push(length*pitch);
   }
  }
  value=key==='fault'&&area?1000*trSum(readings)/(N*pitch*pitch):mean(readings);
 }
 return {value,cropped,rejected,objects:groups.length,map:trGrid(h,y=>map.subarray(y*w,y*w+w).join(''))};
}
function sectionSummary(rows,seed){
 const values=rows.map(v=>v.value).filter(Number.isFinite);
 const n=values.length,random=depRand(seed);
 const summary={n,mean:n?depMean(values):null,low:null,high:null};
 if(n>1){
  const boot=trGrid(1000,()=>{
   let sum=0;
   for(let j=0;j<n;j++)sum+=values[Math.floor(n*random())];
   return sum/n;
  }).sort((a,b)=>a-b);
  summary.low=boot[24];summary.high=boot[974];
 }
 return summary;
}
function sectionStats(p){
 const [key,title,unit]=sectionMetrics.find(v=>v[0]===p.metric);
 labCheck(Number.isInteger(p.seed)&&Number.isInteger(p.count)&&p.seed+p.count<2147483647);
 const limit=key==='angle'?p.angle*255/90:p.threshold;
 const low=Math.max(1,limit-p.delta),high=Math.min(255,limit+p.delta);
 const exclude=p.border==='drop',measured=sectionRead(p.data);
 const fields=trGrid(p.count,i=>sectionReference(key,p.seed+i)).concat(measured);
 const rows=[],maps=[];
 for(const [i,g] of fields.entries()){
  const metric=(cut,coarse=false)=>sectionMeasure(coarse?sectionCoarse(g,key==='angle'):g,key,p.pitch*(coarse?2:1),cut,exclude);
  const result=metric(limit),coarse=metric(limit,true).value;
  const exp=i>=p.count;
  rows.push({sample:i+1,source:exp?'input':'model',metric:key,unit,value:result.value,
    coarse,gridDelta:result.value==null||coarse==null?null:coarse-result.value,
    lowerCut:metric(low).value,upperCut:metric(high).value,
    objects:result.objects,cropped:result.cropped,rejected:result.rejected});
  maps.push(result.map);
 }
 const model=sectionSummary(rows.slice(0,p.count),p.seed),experiment=sectionSummary(rows.slice(p.count),p.seed+1);
 return {title,unit,rows,maps,model,experiment,low,limit,high,layers:[],
  bias:model.n&&experiment.n?model.mean-experiment.mean:null,
  limits:'2D section only. No volume, 3D connectivity, crystallographic identification or diffraction coherence is inferred. Independent specimens required for bootstrap.'};
}
function sectionMap(map,pitch){
 const w=map[0].length,h=map.length;
 const bar=Math.max(1,Math.floor(w/4)),paths=['','','','',''];
 for(let j=0;j<h;j++)for(let i=0,end;i<w;i=end){
  for(end=i+1;end<w&&map[j][end]===map[j][i];end++);
  paths[map[j][i]]+='M'+i+' '+j+'h'+(end-i)+'v1H'+i+'Z';
 }
 return '<svg id="sectionScale" viewBox="0 0 '+w+' '+(h+w*.12)+'" style="max-height:340px;width:100%" shape-rendering="crispEdges">'+
  paths.map((d,i)=>d?'<path fill="'+['#e6eef3','#1c6587','#df8b26','#09836a','#939fae'][i]+'" d="'+d+'"/>':'').join('')+
  '<path stroke="#264358" stroke-width="'+w*.012+'" d="M0 '+(h+w*.06)+'h'+bar+'"/>'+
  '<text x="'+(bar+w*.035)+'" y="'+(h+w*.078)+'" font-size="'+w*.055+'" fill="#264358">'+labNumber(bar*pitch)+' nm</text></svg>';
}
function sectionView(r){
 const t=labText;
 const summary=(name,s)=>'<h4>'+t(name)+'</h4>'+labMetrics({N:s.n,['μ, '+r.unit]:s.mean,'2.5%':s.low,'97.5%':s.high});
 const options=r.rows.map((v,i)=>opt(String(i),v.sample+' · '+t(v.source==='model'?'Модель|Model|模型':'Данные|Input|数据'))).join('');
 const index=r.input.data?r.input.count:0;
 const bins=[];
 const values=r.rows.map(v=>v.value).filter(Number.isFinite);
 if(values.length){
  const min=Math.min(...values),max=Math.max(...values),step=(max-min)/8||1;
  for(let i=0;i<(min===max?1:8);i++)bins.push({from:min+i*step,to:min+(i+1)*step,model:0,input:0});
  for(const v of r.rows)if(v.value!=null)bins[Math.min(bins.length-1,Math.floor((v.value-min)/step))][v.source]++;
 }
 return '<h3>'+esc(t(r.title))+' · '+r.unit+'</h3><label>'+t('Поле|Field|视野')+' <select id="sectionPick">'+options+'</select></label>'+
  '<div id="sectionPanel">'+sectionMap(r.maps[index],r.input.pitch)+'</div>'+
  '<small>'+t('Синий — разметка, серый — малый угол, зелёный — доступ с поверхности, оранжевый — исключённый край. Прочерк означает, что оценка недоступна.|Blue marks features, grey is low angle, green is surface access, orange is excluded. A dash indicates no estimate.|蓝色为标记，灰色为小角度，绿色为表面连通，橙色为排除对象。横线表示无法估计。')+'</small>'+
  summary('Синтетические сечения|Synthetic sections|模拟截面',r.model)+
  (r.input.data?summary('Загруженные образцы|Imported specimens|导入样品',r.experiment)+
    labMetrics({'Δ model − input':r.bias}):'<small>'+t('Нет экспериментальных данных|No experimental input|没有实验数据')+'</small>')+
  '<h4>'+t('Распределение по образцам|Specimen distribution|样品分布')+'</h4>'+rsTable(bins)+
  labMetrics({'−':r.low,'T':r.limit,'+':r.high,'Δ, nm':r.input.pitch,'2Δ, nm':2*r.input.pitch})+rsTable(r.rows,48)+
  '<p>'+t('Двумерное сечение. Объёмные доли, трёхмерная связность и дифракционная когерентность не определяются. Для 95 % интервала нужны независимые образцы. Фазы и дефекты размечает пользователь.|2D section only. No volume fractions, 3D connectivity or diffraction coherence inferred. The 95% interval requires independent specimens. Label phases and defects before import.|仅二维截面，不能推出体积分数、三维连通性或衍射相干性。95% 区间要求独立样品。请先标注相和缺陷。')+'</p>';
}
growthLab({
 name:'sectionStats',title:'Микроструктура · измерения|Microstructure · measurements|微结构 · 测量',
 hint:'Одна матрица 0–255 на независимый образец, пустая строка между матрицами. Светлые пиксели — объект, верхняя строка — поверхность. Для угловых границ 0 — фон, 255 — 90°. Без ввода показаны примеры.|One 0–255 matrix per independent specimen, blank line between matrices. Bright features, top row is surface. For boundary angles 0 is background and 255 is 90°. Blank input shows examples.|每个独立样品输入一个 0–255 矩阵，用空行分隔。亮色为目标，首行为表面。晶界角度图中 0 为背景，255 对应 90°。留空显示示例。',
 fields:[['metric','Показатель|Metric|指标',sectionMetrics.map(([key,title])=>[key,title])],
 ['pitch','nm/px',2,.001,1e5],['threshold','T',128,1,255],['angle','θ, °',15,1,90],['delta','±ΔT',12,1,100],
 ['border','Края|Edges|边缘',[['drop','Исключить|Exclude|排除'],['keep','Оставить|Include|保留']]],
 ['count','Синтетические поля|Synthetic fields|模拟视野',4,2,16],sectionSeed,
 ['data','Матрицы CSV|CSV matrices|CSV 矩阵','']],file:'data',run:sectionStats,view:sectionView,
 setup({id,result}){
  const metric=$(id('metric'));
  function update(){
   for(const key of ['angle','threshold']){
    const e=$(id(key)),hidden=(key==='angle')!==(metric.value==='angle');
    e.parentElement.style.display=hidden?'none':'';
    if(hidden&&!e.validity.valid)e.value=e.defaultValue;
   }
  }
  metric.onchange=update;update();
  const panel=$('sheetResult');
  new MutationObserver(()=>{
   const picker=panel.querySelector('#sectionPick'),r=result();
   if(!picker||!r)return;
   picker.value=String(r.input.data?r.input.count:0);
   picker.onchange=e=>{
    e.stopPropagation();
    $('sectionPanel').innerHTML=sectionMap(r.maps[Number(picker.value)],r.input.pitch);
   };
   picker.oninput=e=>e.stopPropagation();
  }).observe(panel,{childList:true});
 }
});
