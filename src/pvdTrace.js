'use strict';
// Effective film density in g/cm³ and illustrative source exponents.
// The incoming mass is film-equivalent, including the reactive component.
const pvdMedia=[
 ['mag','Al',2.7,1],['mag','Cu',8.96,1.2],['mag','Ti',4.51,1.1],
 ['mag','W',19.25,1.4],['mag','Ta',16.65,1.3],['mag','Mo',10.28,1.2],
 ['mag','Ni',8.9,1.1],['mag','Cr',7.19,1],['mag','Si',2.329,1.3],['mag','ITO',7.1,1],
 ['react','TiN',5.22,1.1],['react','TaN',14.3,1.3],['react','AlN',3.26,1],['react','SiOx',2.2,1.2],
 ['beam','Al',2.7,2],['beam','Au',19.32,2.5],['beam','Ti',4.51,2],
 ['beam','Cr',7.19,2],['beam','Ni',8.9,2.2],['beam','Si',2.329,2.4]
];
const pvdFamilies={mag:'Магнетрон|Magnetron|磁控',react:'Реактивный|Reactive|反应磁控',beam:'Электронный луч|E-beam|电子束'};
const pvdKey=([type,mat])=>type+'_'+mat;
function pvdFit(text,prior){
 const arc=text?text.split(/\r?\n/).filter(s=>s.trim()).map(s=>{
  const pair=s.trim().split(/[,;\s]+/),[theta,h]=pair.map(Number);
  labCheck(pair.length===2&&pair.every(Boolean)&&theta>=0&&theta<=85&&h>0&&h<=1e8,
   'Ожидаются угол 0–85° и толщина > 0|Expected angle 0–85° and positive thickness|输入 0–85° 和正厚度');
  return {theta,h,x:Math.log(Math.cos(theta*Math.PI/180)),y:Math.log(h)};
 }):[];
 if(!arc.length)return {arc,n:prior,logRMSE:null};
 const x=depMean(arc.map(v=>v.x)),y=depMean(arc.map(v=>v.y));
 const variance=trSum(arc.map(v=>(v.x-x)**2));
 labCheck(arc.length<=128&&variance>1e-8,'Нужны 2–128 свидетелей при разных углах|Use 2–128 witnesses at distinct angles|需要 2–128 个不同角度的见证片');
 const slope=trSum(arc.map(v=>(v.x-x)*(v.y-y)))/variance;
 labCheck(slope>=-1e-9&&slope<=12+1e-9,'Показатель вне 0–12|Exponent outside 0–12|指数超出 0–12');
 const n=Math.max(0,Math.min(12,slope));
 for(const v of arc)v.fit=Math.exp(y+n*(v.x-x));
 return {arc,n,logRMSE:Math.sqrt(depMean(arc.map(v=>(Math.log(v.fit)-v.y)**2)))};
}
// Integrate a finite disk or erosion band using equal-area radial bins.
function pvdSource(p,beam){
 const nodes=[],inner=beam?0:p.ring,outer=inner+p.width;
 const nr=compactMode?3:5,na=compactMode?12:20;
 for(let i=0;i<nr;i++){
  const r=Math.sqrt(inner**2+(outer**2-inner**2)*(i+.5)/nr);
  const u=(r-inner)/p.width;
  for(let j=0;j<na;j++){
   const phi=2*Math.PI*(j+.5*(i%2))/na;
   const weight=Math.exp(-p.focus*(beam?u:u-.5)**2)*(1+p.skew*Math.cos(phi));
   nodes.push({x:p.offset+r*Math.cos(phi),y:r*Math.sin(phi),weight});
  }
 }
 const norm=trSum(nodes.map(v=>v.weight));
 for(const v of nodes)v.weight/=norm;
 return nodes;
}
// Integrate the solid angle between entry and exit of a circular aperture
// along each transverse azimuth. This includes rays missing the wafer.
function pvdBlocked(nodes,z,radius,n){
 if(!radius)return 0;
 let passed=0;
 for(const source of nodes){
  const r=Math.hypot(source.x,source.y);
  for(let i=0;i<128;i++){
   const a=2*Math.PI*(i+.5)/128,mid=r*Math.cos(a),disc=radius**2-(r*Math.sin(a))**2;
   if(disc<=0)continue;
   const lo=Math.max(0,mid-Math.sqrt(disc)),hi=mid+Math.sqrt(disc);
   if(hi>lo)passed+=source.weight/128*((z/Math.hypot(z,lo))**(n+1)-(z/Math.hypot(z,hi))**(n+1));
  }
 }
 return Math.max(0,1-passed);
}
function pvdTrace(p){
 const [family,material,density,prior]=pvdMedia.find(v=>pvdKey(v)===p.mode);
 const beam=family==='beam',rho=p.rho||density;
 labCheck(p.power===-1||p.power>=0);
 labCheck(p.rho===0||p.rho>=.1);
 labCheck(Math.abs(p.sensor)<=p.R&&Math.abs(p.witness)<=p.R&&Math.abs(p.probe)<=p.R,
  'Координаты X должны находиться на пластине|Keep X coordinates on wafer|X 必须在晶片内');
 const fit=pvdFit(p.arc,p.power<0?prior:p.power),n=fit.n;
 const nodes=pvdSource(p,beam),rad=Math.PI/180;
 const tilt=p.tilt*rad,ct=Math.cos(tilt),st=Math.sin(tilt);
 const zScreen=p.H*p.screen/100;
 labCheck(p.H-p.R*Math.abs(st)>Math.max(p.H*.35,p.aperture?zScreen:0),
  'Проверьте зазор между пластиной и экраном|Check wafer and screen clearance|请检查晶片与挡板间距');
 const turns=p.rpm*p.t/60;
 // Full turns are periodic. Integrate the remaining arc separately.
 const phases=[],count=compactMode?12:24;
 function phase(span,weight,steps){
  for(let j=0;j<steps;j++){
   const a=2*Math.PI*span*(j+.5)/steps;
   phases.push({c:Math.cos(a),s:Math.sin(a),w:weight/steps});
  }
 }
 const full=Math.floor(turns),rem=turns-full;
 if(full)phase(1,full/turns,count);
 if(rem)phase(rem,rem/turns,Math.ceil(count*rem));
 if(!turns)phase(0,1,1);
 const mass=p.rate*p.t*(family==='react'?1-p.poison*(1-p.yieldRatio):1);
 const norm=(n+1)/(2*Math.PI),aspect=p.depth/p.trench;
 // x and y are wafer coordinates. The trench extends along local y.
 function point(x,y,profile=null){
  let top=0,bottom=0,left=0,right=0,shadow=0;
  for(const {c,s,w} of phases){
   const u=x*c-y*s,v=x*s+y*c,z=p.H+u*st;
   for(const src of nodes){
    const dx=u*ct-src.x,dy=v-src.y,normal=z*ct-dx*st;
    if(normal<=0)continue;
    const d2=dx*dx+dy*dy+z*z,d=Math.sqrt(d2);
    const f=w*src.weight*norm*(z/d)**n*normal/(d2*d);
    if(p.aperture&&((src.x+dx*zScreen/z)**2+(src.y+dy*zScreen/z)**2>p.aperture**2)){
     shadow+=f;continue;
    }
    const slope=((dx*ct+z*st)*c+dy*s)/normal;
    const intercepted=Math.min(1,Math.abs(slope)*aspect);
    top+=f;bottom+=f*(1-intercepted);
    if(slope<0)left+=f*intercepted/aspect;else right+=f*intercepted/aspect;
    if(profile)for(const cell of profile){
     const origin=cell.u-slope*aspect;
     if(origin>=0&&origin<=1)cell.floor+=f;
     if(Math.abs(slope)*aspect*cell.u<1)cell[slope<0?'left':'right']+=f*Math.abs(slope);
    }
   }
  }
  return {top,bottom,left,right,shadow};
 }
 const qFlux=point(p.sensor,0).top*mass*1e5; // µg/cm²
 const capture=p.qcm?p.qcm/qFlux:p.stick;
 labCheck(capture>=0&&capture<=1,'QCM требует захват выше 1 или датчик закрыт|QCM requires capture above 1 or sensor is blocked|捕获率超过 1 或传感器被挡住');
 const scale=mass*1e6*capture/rho; // mg / (mg/mm³) times nm/mm
 const rows=[],size=compactMode?17:25;
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
  const x=(2*i+1-size)*p.R/size,y=(2*j+1-size)*p.R/size;
  if(x*x+y*y>p.R*p.R)continue;
  const a=point(x,y);
  rows.push({x_mm:x,y_mm:y,flux_ug_cm2_s:a.top*mass*1e5/p.t,top_nm:a.top*scale,
   bottom_nm:a.bottom*scale,left_nm:a.left*scale,right_nm:a.right*scale,blocked_nm:a.shadow*scale});
 }
 const avg=k=>depMean(rows.map(v=>v[k])),mean=avg('top_nm');
 const useful=mean*rho*1e-6*Math.PI*p.R*p.R/mass;
 labCheck(useful<=1.001,'Увеличьте зазор H для разрешения пучка|Increase H to resolve the beam|请增大 H 以解析束流');
 const profile=trGrid(41,i=>({u:(i+.5)/41,floor:0,left:0,right:0}));
 const local=point(p.probe,0,profile);
 for(const cell of profile)for(const key of ['floor','left','right'])cell[key]*=scale;
 const witness=point(p.witness,0).top*scale;

 labCheck(!p.observed||Math.abs(p.witness)!==Math.abs(p.sensor)||!p.qcm,
  'Выберите отдельный свидетель|Choose a separate witness|请选择独立见证片');
 return {family,material,rho,mass,nodes,...fit,rows,profile,mean,useful,capture,qFlux,witness,
  residual:p.observed?witness-p.observed:null,screenLoss:pvdBlocked(nodes,zScreen,p.aperture,n),
  bottom:local.top?local.bottom/local.top:null,left:local.top?local.left/local.top:null,
  right:local.top?local.right/local.top:null,layers:[{name:material,h:mean}]};
}
function pvdMaps(r){
 const R=r.input.R,w=200/(compactMode?17:25);
 return '<div style="display:flex;flex-wrap:wrap">'+
  [['flux_ug_cm2_s','µg/cm²/s'],['bottom_nm','Дно|Floor|底部'],['left_nm','Слева|Left|左壁'],['right_nm','Справа|Right|右壁']].map(([key,title])=>{
   const max=Math.max(...r.rows.map(v=>v[key]));
   return '<div style="flex:1;min-width:155px;text-align:center">'+labText(title)+
    '<svg class="pvdMap" viewBox="-102 -102 204 204" width="100%">'+r.rows.map(v=>{
     const frac=v[key]/(max||1);
     return '<rect x="'+(v.x_mm*100/R-w/2)+'" y="'+(-v.y_mm*100/R-w/2)+'" width="'+(w+.1)+'" height="'+(w+.1)+
      '" fill="hsl('+(230-205*frac)+' 76% '+(20+33*frac)+'%)"><title>'+
      [v.x_mm,v.y_mm,v[key]].map(x=>labNumber(x,4)).join(', ')+'</title></rect>';
    }).join('')+'</svg><small>0 … '+labNumber(max,4)+(key==='flux_ug_cm2_s'?'':' nm')+'</small></div>';
  }).join('')+'</div>';
}
growthLab({
 name:'pvdTrace',title:'PVD · трассировка потока|PVD · flux tracing|PVD · 通量追踪',
 hint:'На дуге равноудалённых свидетелей задайте угол (°) и h (нм) по одной паре на строку. QCM — поверхностная масса. Координаты X на пластине в мм. Нули отключают апертуру, QCM и контроль. ρ = 0 и n = −1 используют пример материала.|Enter angle (°) and h (nm) per line for equidistant arc witnesses. QCM is areal mass. X is in wafer mm. Zero disables aperture, QCM and validation. ρ = 0 and n = −1 use material examples.|等距弧形见证片每行输入角度 (°) 和厚度 (nm)。QCM 为面密度。X 为晶片坐标 (mm)。零值关闭光阑、QCM 和验证。ρ = 0 和 n = −1 使用材料示例。',
 fields:[['mode','Источник|Source|源',pvdMedia.map(v=>[pvdKey(v),pvdFamilies[v[0]].split('|').map(s=>s+' '+v[1]).join('|')])],
 growthTime,['rate','dm/dt, mg/s',.25,.0001,100],['rho','ρ, g/cm³',0,0,30],
 ['poison','θ target',.35,0,1],['yieldRatio','Yc / Ym',.4,.01,2],
 ['R','R, mm',75,5,200],['H','H, mm',180,30,1500],
 ['ring','r min, mm',30,0,150],['width','Δr, mm',12,.1,100],
 ['offset','X source, mm',12,-150,150],['focus','β exp(−βu²)',3,0,15],
 ['skew','a (1 + a cos φ)',.25,-1,1],['power','n · cosⁿ θ',-1,-1,12],
 ['aperture','R aperture, mm',48,0,300],['screen','Z / H, %',50,1,99],
 ['tilt','Наклон, °|Tilt, °|倾角, °',10,-60,60],['rpm','rpm',6,0,500],
 ['trench','Ширина, nm|Trench width, nm|槽宽, nm',500,1,1e5],
 ['depth','Глубина, nm|Depth, nm|槽深, nm',800,1,1e5],['probe','X trench, mm',0,-200,200],
 ['stick','s',.85,0,1],['sensor','X QCM, mm',0,-200,200],['qcm','QCM, µg/cm²',0,0,1e8],
 ['witness','X test, mm',45,-200,200],['observed','h test, nm',0,0,1e8],
 ['arc','Свидетели · θ, h|Witnesses · θ, h|见证片 · θ, h','']],
 file:'arc',
 setup({id}){
  const el=$(id('mode'));
  function refresh(){
   const [kind]=el.value.split('_');
   for(const key of ['ring','poison','yieldRatio']){
    const field=$(id(key)),show=key==='ring'?kind!=='beam':kind==='react';
    field.parentElement.style.display=show?'':'none';
    if(!show&&!field.validity.valid)field.value=field.defaultValue;
   }
  }
  el.onchange=refresh;refresh();
 },
 run:pvdTrace,
 view(r){
  const angular=trGrid(86,theta=>({theta,I:Math.cos(theta*Math.PI/180)**r.n}));
  return '<h3>'+labText(pvdFamilies[r.family])+' · '+r.material+'</h3>'+
   labMetrics({'ρ, g/cm³':r.rho,'m, mg':r.mass,n:r.n,'RMSE ln h':r.logRMSE,'s':r.capture,
    'QCM (s=1), µg/cm²':r.qFlux,'⟨h⟩, nm':r.mean,'η, %':100*r.useful,
    [labText('Экраны, %|Screen loss, %|挡板损失, %')]:100*r.screenLoss,
    'h test, nm':r.witness,'Δ test, nm':r.residual})+
   '<small>'+labText('η — захваченная доля всей эмиссии. Карты имеют отдельные шкалы. X →, Y ↑. Подсказки показывают x, y и значение.|η is captured fraction of total emission. Maps have individual scales. X →, Y ↑. Hover for x, y and value.|η 为总发射的捕获比例。各图独立色标。X →，Y ↑。悬停查看坐标和值。')+'</small>'+
   pvdMaps(r)+labMetrics({'h floor / top':r.bottom,'h left / top':r.left,'h right / top':r.right})+
   depCurve(r.profile,'u',['floor','left','right'],'x/W, z/D','nm')+
   depCurve(angular,'theta',['I'],'θ, °','I / I₀')+
   rsTable(r.arc.map(({theta,h,fit})=>({theta,h,fit})),128)+
   '<small>'+labText('Баллистическая модель неподвижного рельефа. Рассеяние в газе и изменение формы канавки не учитываются.|Ballistic model of fixed relief. Gas scattering and trench evolution are excluded.|固定形貌弹道模型，未计入气体散射和沟槽演化。')+'</small>';
 }
});
