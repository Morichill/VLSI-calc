'use strict';
// Illustrative v0 (nm/s), lateral ratio, inward slope, delivery, mask selectivity.
// Bosch uses cycle-averaged inputs. This is a symmetric isolated cross-section.
const etchSystems=[
 ['Si · KOH',12,.08,.707,.08,90],['Si · TMAH',9,.12,.67,.12,80],
 ['Si · XeF₂',24,1,0,.42,120],['Si · SF₆',22,.56,.03,.36,30],
 ['Si · HBr',6,.05,.04,.45,18],['Si · Cl₂',8,.09,.05,.36,22],
 ['SiO₂ · HF',4,1,0,.1,60],['SiO₂ · CHF₃',5,.06,.06,.56,12],
 ['Si₃N₄ · H₃PO₄',2,1,0,.14,45],['Si₃N₄ · CF₄',6,.18,.08,.48,10],
 ['Al · Cl₂',13,.12,.07,.23,16],['TiN · BCl₃',4,.14,.09,.34,9],
 ['W · SF₆',11,.28,.04,.32,15],['GaN · Cl₂',5,.07,.11,.53,14],
 ['SiC · SF₆/O₂',3,.06,.1,.6,8],['Polymer · O₂',14,.42,.05,.3,6],
 ['Si · Bosch',55,.035,.012,.85,85],['Si · Cryo',28,.022,.018,.68,70],
 ['SiO₂ · Release',6,1,0,.65,150],['SiGe · Selective',7,.91,.01,.4,95]
];
function etchKinetics(p,f){
 const v=p.v/(1+p.load*f),maskTime=p.M*p.S/p.v;
 const reach=z=>z===Infinity?Infinity:(z+p.delivery*z*z/(2*p.W))/v;
 const closure=p.slope?p.W/(2*p.slope):Infinity;
 const openTime=p.H<=closure?reach(p.H):null;
 const stop=Math.min(p.t,maskTime,reach(Math.min(closure,p.H)));
 const depth=stop===openTime?p.H:stop===reach(closure)?closure:
  2*v*stop/(1+Math.sqrt(1+2*p.delivery*v*stop/p.W));
 return {f,depth,stop,maskTime,maskLeft:Math.max(0,p.M-p.v*stop/p.S),
  openTime,opened:stop===openTime,closed:closure<p.H&&stop===reach(closure),
  lost:stop===maskTime,rate:v/(1+p.delivery*depth/p.W)};
}
// Exact sheared ellipse. Sample its arc, then interpolate the contour on z.
// Normal velocity in the right half-plane is d' * hypot(r nx, nz - slope nx).
function etchSection(p,d,z){
 labCheck(z>=0&&z<=d,'z ∉ [0, '+d+'] nm');
 return Math.max(0,p.W/2-p.slope*z+p.r*Math.sqrt((d-z)*(d+z)));
}
function etchContour(p,d,n){
 return trGrid(n+1,j=>{
  const a=Math.PI*j/(2*n),z=d*Math.sin(a);
  const half=etchSection(p,d,z);
  return {z,left:-half,right:half,CD:2*half,under:Math.max(0,half-p.W/2)};
 });
}
function etchHalf(rows,z){
 labCheck(z>=0&&z<=rows.at(-1).z,'z ∉ [0, '+rows.at(-1).z+'] nm');
 let lo=0,hi=rows.length-1;
 while(hi-lo>1){const mid=(lo+hi)>>1;if(rows[mid].z<z)lo=mid;else hi=mid}
 const a=rows[lo],b=rows[hi];
 return a.right+(b.right-a.right)*(z-a.z)/(b.z-a.z);
}
function etchFront(p){
 labCheck(Number.isInteger(p.N));
 const result=etchKinetics(p,p.f),d=result.depth;
 const meshes=[p.N,2*p.N,4*p.N].map(n=>etchContour(p,d,n));
 const rows=meshes.at(-1),z=p.section*d,half=etchSection(p,d,z);
 const refinement=meshes.slice(1).map((fine,i)=>{
  const coarse=meshes[i],errors=fine.map(v=>Math.abs(v.CD-2*etchHalf(coarse,v.z)));
  return {N:coarse.length-1,N2:fine.length-1,maxCD_nm:Math.max(...errors),
   RMS_nm:Math.sqrt(trSum(errors.map(e=>e*e))/fine.length)};
 });
 const loading=trGrid(21,j=>etchKinetics(p,j/20));
 const speeds=trGrid(91,j=>{
  const deg=j*2*Math.atan2(1,p.slope)/Math.PI;
  const a=deg*Math.PI/180,nx=Math.sin(a),nz=Math.cos(a);
  return {deg,vn:result.rate*Math.hypot(p.r*nx,nz-p.slope*nx)};
 });
 const measurements=labNumericLines(p.sem,3);
 labCheck(measurements.length<=500);
 const errors=measurements.map(([z,left,right],i)=>{
  labCheck(left<right&&Math.abs(left)<1e8&&Math.abs(right)<1e8&&(!i||z>measurements[i-1][0]),
   'SEM · нужны z по возрастанию и xL < xR|SEM · use increasing z and xL < xR|SEM · 深度递增且 xL < xR');
  const x=etchSection(p,d,z);
  return {z,left,right,CD:right-left,model:2*x,dL:-x-left,dR:x-right,dCD:2*x-(right-left)};
 });
 const rmse=errors.length?Math.sqrt(trSum(errors.map(v=>v.dL**2+v.dR**2))/(2*errors.length)):null;
 return {system:etchSystems[+p.pair][0],...result,rows,loading,speeds,refinement,errors,rmse,
  z,CD:2*half,under:Math.max(0,half-p.W/2)};
}
function etchDrawing(r){
 const p=r.input,margin=50,edge=Math.max(r.rows[0].right,p.W/2,...r.errors.flatMap(v=>[Math.abs(v.left),Math.abs(v.right)])),scale=320/edge;
 const X=x=>380+scale*x,Y=z=>margin+230*z/r.depth;
 const trace=(a,k)=>a.map(q=>X(q[k])+','+Y(q.z)).join(' ');
 const outline=trace(r.rows,'left')+' '+trace(r.rows.slice().reverse(),'right');
 const dots=r.errors.flatMap(v=>[v.left,v.right].map(x=>'<circle cx="'+X(x)+'" cy="'+Y(v.z)+'" r="3" fill="#bf4d17"/>')).join('');
 const guide=x=>'<path d="M'+X(x)+' 36V280" stroke="#516680" stroke-dasharray="5 4"/>';
 return '<svg viewBox="0 0 760 316" width="100%" style="max-height:340px;font-size:14px;fill:#28445d">'+
 '<rect x="20" y="50" width="720" height="230" fill="#d7e5f0"/>'+
 '<polygon points="'+outline+'" fill="white" stroke="#00796f" stroke-width="2"/>'+
 guide(-p.W/2)+guide(p.W/2)+
 '<path d="M'+X(-r.CD/2)+' '+Y(r.z)+'h'+scale*r.CD+'" stroke="#1858a5" stroke-width="2"/>'+
 dots+'<text x="22" y="21">W = '+labNumber(p.W)+' nm</text><text x="300" y="21">CD = '+labNumber(r.CD)+' nm</text>'+
 '<text x="22" y="304">z = '+labNumber(r.depth)+' nm</text><text x="510" y="304" fill="#bf4d17">SEM · '+r.errors.length+'</text></svg>';
}
function etchFrontView(r){
 const t=labText,reason=[
  r.opened&&t('Вскрыт подслой|Substrate exposed|下层已露出'),
  r.lost&&t('Маска исчерпана|Mask exhausted|掩膜耗尽'),
  r.closed&&t('Стенки сомкнулись|Walls met|侧壁闭合')
 ].filter(Boolean).join(' · ')||t('Конец выдержки|Time elapsed|时间结束');
 return '<h3>'+esc(r.system)+' · '+reason+'</h3>'+
 labMetrics({'d, nm':r.depth,'t, s':r.stop,'M, nm':r.maskLeft,'t mask, s':r.maskTime,
  [t('Вскрытие*, с|Exposure*, s|露出*, s')]:r.openTime,'z, nm':r.z,'CD, nm':r.CD,
  [t('Подтрав, нм|Undercut, nm|侧蚀, nm')]:r.under,'SEM RMSE, nm':r.rmse})+
 '<small>'+t('* Прогноз при сохранении маски. Пунктир — края окна, синяя линия — сечение. Масштабы осей разные.|* Forecast with intact mask. Dashed lines show opening edges, blue marks the section. Axes scaled independently.|* 假设掩膜完好。虚线为窗口边缘，蓝线为截面。坐标轴比例不同。')+'</small>'+
 etchDrawing(r)+labPlot(r.rows,'z',[['CD','CD'],['under',t('Подтрав|Undercut|侧蚀')]],'z, nm','nm',r.z)+
 labPlot(r.loading,'f',[['depth','d']],'f','nm',r.f)+
 labPlot(r.speeds,'deg',[['vn','vₙ']],'θ, °','nm/s')+
 '<h3>'+t('Сходимость контура|Contour convergence|轮廓收敛')+'</h3>'+rsTable(r.refinement)+
 (r.errors.length?'<h3>SEM · nm</h3>'+rsTable(r.errors,500):'');
}
lithoLab({
 name:'etchFront',title:'Фронт травления · сечение|Etch front · section|刻蚀前沿 · 截面',
 hint:'Учебные параметры. Смена процесса обновляет v₀, r, s, ARDE и S. Размеры в нм. SEM без заголовка — глубина, левая и правая координаты от центра окна.|Illustrative parameters. Process selection resets v₀, r, s, ARDE and S. Lengths in nm. Headerless SEM rows contain depth and left/right coordinates relative to opening centre.|示例参数。切换工艺会重置 v₀、r、s、ARDE 和 S。长度单位 nm。SEM 每行输入深度及相对窗口中心的左右坐标，无表头。',
 fields:[['pair','Процесс|Process|工艺',etchSystems.map(([name],i)=>[String(i),name])],
 ['W','W, nm',1000,1,1e6],['H','H, nm',1500,1,1e6],['M','M, nm',120,.1,1e5],
 ['t','t, s',45,.01,1e5],['v','v₀, nm/s',12,.001,1e4],['r','r',.08,0,2],['slope','s',.707,0,3],
 ['delivery','ARDE',.08,0,100],['S','S',90,.1,1e6],['load','L',.6,0,50],['f','f',.35,0,1],
 ['section','z / d',.5,0,1],['N','N',32,4,256],['sem','SEM · z, xL, xR (nm)','']],
 file:'sem',run:etchFront,view:etchFrontView,
 setup({id}){
  const pair=$(id('pair'));
  pair.onchange=()=>['v','r','slope','delivery','S'].forEach((k,i)=>$(id(k)).value=etchSystems[+pair.value][i+1]);
 }
});
