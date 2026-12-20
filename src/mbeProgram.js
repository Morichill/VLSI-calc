'use strict';
// All inventories in substrate (001) planes. Trace species do not add volume.
const mbePrograms=[
 ['carbon','Si:C','C'],['boron','Si:B','B'],['phosphorus','Si:P','P'],['antimony','Ge:Sb','Sb'],
 ['halfGe','Si₀․₅Ge₀․₅'],['grade','SiGe · градиент|SiGe · graded|SiGe · 渐变'],
 ['delta','Si:B · δ','B'],['multi','Si/Ge · сверхрешётка|Si/Ge · superlattice|Si/Ge · 超晶格']
];
// Integrate a constant source and three competing first-order sinks.
// Do not subtract nearly equal populations to obtain the incorporated increment.
function mbeAdvance(pool,c,F,dt,capture=c.step+c.island){
 const rate=capture+c.escape,z=rate*dt,supplied=F*dt,ads=c.sticking*supplied;
 const drop=-Math.expm1(-z);
 const loss=z<1e-4?z*(.5-z/6+z*z/24):1-drop/z;
 const removed=pool.mobile*drop+ads*loss;
 pool.mobile=pool.mobile*Math.exp(-z)+ads*(z?drop/z:1);
 const film=rate?removed*capture/rate:0;
 pool.film+=film;
 pool.step+=film*c.step/(c.step+c.island);
 pool.des+=rate?removed*c.escape/rate:0;
 pool.rejected+=supplied-ads;
 pool.incident+=supplied;
 pool.error=pool.incident-pool.rejected-pool.mobile-pool.film-pool.des;
 return film;
}
function mbeSchedule(p,boundaries=[]){
 const open=p.stop-p.delay,mode=p.mode;
 labCheck(open>=.001&&open*p.flux<=160&&Number.isInteger(p.pairs),
  'Экспозиция ≥ 1 мс, F·Δt ≤ 160, целое число пар.|Exposure ≥ 1 ms, F·Δt ≤ 160, integer pair count.|曝光时间 ≥ 1 ms，F·Δt ≤ 160，周期数为整数。');
 const edges=[p.delay,p.stop,...boundaries];
 if(mode==='multi')for(let i=0;i<p.pairs;i++){
  if(i)edges.push(p.delay+open*i/p.pairs);
  edges.push(p.delay+open*(i+p.duty)/p.pairs);
 }
 if(mode==='delta'){
  labCheck(p.pulse+p.length<=open,'Импульс B за пределами экспозиции|B pulse outside exposure|硼脉冲超出曝光时间');
  edges.push(p.delay+p.pulse,Math.min(p.stop,p.delay+p.pulse+p.length));
 }
 const times=[0];
 if(p.delay)times.push(p.delay);
 const sorted=[...new Set(edges)].sort((a,b)=>a-b);
 for(const end of sorted.slice(1)){
  const start=times.at(-1),span=end-start;
  const n=Math.max(8,Math.ceil(span*Math.max(512/open,32*p.flux)));
  for(let j=1;j<=n;j++)times.push(j===n?end:start+span*j/n);
 }
 if(p.hold)for(let i=1;i<=64;i++)times.push(p.stop+p.hold*(i/64)**2);
 return times;
}
function mbeProgram(p,recipe=null){
 const preset=recipe?[p.mode,recipe.label]:mbePrograms.find(v=>v[0]===p.mode);
 labCheck(preset);
 const [mode,label,dopant]=preset;
 const times=mbeSchedule(p,recipe?.edges),open=p.stop-p.delay,base=recipe?.base??(mode==='antimony'?1:0);
 const sites=mbeGeometry(p,base,base).sites;
 const Si=mbeChannel(p,sites,'Si',p.flux),Ge=mbeChannel(p,sites,'Ge',p.flux);
 const stages=recipe?.stages.map(stage=>{
  const params={...p,T:stage.T,coherent:stage.coherent};
  return {...stage,params,Si:mbeChannel(params,sites,'Si',p.flux),Ge:mbeChannel(params,sites,'Ge',p.flux)};
 });
 let arrivals=0,migrationSum=0;
 let impurity=null;
 if(dopant){
  const table=labNumericLines(p.constants,6);
  labCheck(table.length===4&&table.every(([s,D,Em,k,Ed,q])=>
   s>0&&s<=1&&D>=.001&&D<=1e6&&Em>=0&&Em<=2&&k>=0&&k<=100&&Ed>=0&&Ed<=4&&q>=.001&&q<=100));
  const [sX,DX,EmX,kdX,EdX,q]=table[['C','B','P','Sb'].indexOf(dopant)];
  impurity={...mbeChannel({...p,sX,DX,EmX,kdX,EdX},sites,'X',p.trace*p.flux/1e6),q};
 }
 function composition(u){
  if(mode==='grade')return p.from+(p.to-p.from)*u;
  if(mode==='multi')return (u*p.pairs)%1<p.duty?0:1;
  return mode==='halfGe' ? .5 : base;
 }
 const pool=()=>({mobile:0,film:0,des:0,step:0,rejected:0,incident:0,error:0});
 const s=pool(),g=pool(),d=pool(),rows=[],bins=new Map();
 let h=0,units=0,maxMobile=0,residual=0;
 for(let i=0;i<times.length;i++){
  const t=times[i],dt=i?t-times[i-1]:0,mid=t-dt/2;
  const u=(mid-p.delay)/open,beam=u>=0&&u<1?p.flux:0;
  const phase=recipe?recipe.edges.filter(edge=>mid>=edge).length:0;
  const stage=stages?.[phase],si=stage?.Si??Si,ge=stage?.Ge??Ge;
  const x=beam?(stage?.x??composition(u)):0;
  const a=mbeAdvance(s,si,beam*(1-x),dt),b=mbeAdvance(g,ge,beam*x,dt);
  const atoms=a+b,geom=mbeGeometry(stage?.params??p,atoms?b/atoms:base,base);
  if(stage){
   const nSi=beam*(1-x)*dt*si.sticking,nGe=beam*x*dt*ge.sticking;
   arrivals+=nSi+nGe;migrationSum+=nSi*si.migration+nGe*ge.migration;
  }
  const du=atoms*sites/geom.sites,dh=du*geom.unit;
  h+=dh;units+=du;
  const pulse=mode!=='delta'||(mid>=p.delay+p.pulse&&mid<p.delay+p.pulse+p.length);
  const fluxX=impurity&&beam&&pulse?impurity.F:0;
  let dx=0;
  if(impurity){
   const bury=dt?du/dt*impurity.q:0,trap=impurity.step+impurity.island;
   dx=mbeAdvance(d,impurity,fluxX,dt,bury*trap/(bury+trap));
  }
  const step=s.step+g.step,film=s.film+g.film;
  const localShare=atoms?(a*si.step/(si.step+si.island)+b*ge.step/(ge.step+ge.island))/atoms:0;
  const slice=mode==='multi'?2*Math.floor(u*p.pairs)+x:Math.floor(48*u);
  if(dh>0){
   const key=recipe?phase:beam?slice:Infinity;
   if(!bins.has(key))bins.set(key,{h:0,Ge:0,host:0,X:0});
   const bin=bins.get(key);
   bin.h+=dh;bin.Ge+=b;bin.host+=atoms;bin.X+=dx;
  }
  maxMobile=Math.max(maxMobile,s.mobile+g.mobile);
  residual=Math.max(residual,Math.abs(s.error),Math.abs(g.error),Math.abs(d.error));
  rows.push({t,beam,xBeam:x,fluxX,units,h,theta:units%1,step,island:film-step,
   ...(stage?{phase:phase+1,localShare,T:stage.T,sSi:si.sticking,sGe:ge.sticking,normal:geom.normal}:{}),
   Si:s.film,Ge:g.film,mobile:s.mobile+g.mobile,rejected:s.rejected+g.rejected,
   des:s.des+g.des,incident:s.incident+g.incident,errorSi:s.error,errorGe:g.error,
   xGe:atoms?b/atoms:0,incidentX:d.incident,mobileX:d.mobile,desX:d.des,rejectedX:d.rejected,
   filmX:d.film,errorX:d.error,dose_cm2:d.film*sites*1e14,
   concentration_cm3:dh?dx*sites*1e21/dh:0,stepX:d.step,islandX:d.film-d.step});
 }
 const final=rows.at(-1),host=final.Si+final.Ge,xGe=final.Ge/host;
 const stepShare=final.step/host,unit=h/units;
 const migration=stages?migrationSum/arrivals:(s.incident*Si.sticking*Si.migration+g.incident*Ge.sticking*Ge.migration)/
  (s.incident*Si.sticking+g.incident*Ge.sticking);
 for(const r of rows){
  r.depth_nm=h-r.h;
  r.I=1-(1-stepShare)*Math.exp(-p.damping*r.units)*Math.sin(Math.PI*r.units)**2;
 }
 const peaks=[];
 for(let i=1;i<rows.length-1;i++){
  const r=rows[i],a=rows[i-1],b=rows[i+1];
  if(a.t<p.delay||b.t>p.stop||(1-stepShare)*Math.exp(-p.damping*r.units)<.01)continue;
  if(r.I>a.I&&r.I>=b.I){
   const l=r.t-a.t,k=b.t-r.t,L=(r.I-a.I)/l,R=(r.I-b.I)/k;
   peaks.push(r.t+(L*k-R*l)/(2*(L+R)));
  }
 }
 const period=peaks.length>1?(peaks.at(-1)-peaks[0])/(peaks.length-1):null;
 const used=p.observed||period,hPeriod=used?open*unit/used:null,xrr=p.xrr||null;
 const layers=mbeSliceStack([...bins.values()],dopant,base);
 return {label,Si,Ge,sites,unit,stepShare,migration,rows,final,maxMobile,residual,
  ...(stages?{stages:stages.map(({params,...stage},i)=>({...stage,h:bins.get(i)?.h??0}))}:{}),
  misfit:mbeGeometry(p,xGe,base).misfit,normal:mbeGeometry(p,xGe,base).normal,
  period,used,hPeriod,xrr,peaks,periodError:xrr&&used?hPeriod-xrr:null,modelError:xrr?h-xrr:null,
  layers,xGe,dopant,impurity,inventory:{Si:s,Ge:g,X:d},open};
}
function mbeSliceStack(bins,dopant,base){
 // Aggregate tiny tails before handing off to the 10⁻⁶ nm film editor.
 const merged=[];
 for(const bin of bins){
  const last=merged.at(-1);
  if(last&&(last.h<1e-6||bin.h<1e-6))for(const k of ['h','host','Ge','X'])last[k]+=bin[k];
  else merged.push({...bin});
 }
 return merged.map(v=>({name:dopant?(base?'Ge:':'Si:')+dopant:'SiGe',h:v.h,
  x:dopant?v.X/(v.X+v.host):v.Ge/v.host}));
}
function mbeProgramView(r){
 const text=labText;
 const plot=r.dopant?
  depCurve(r.rows,'depth_nm',['concentration_cm3'],'z, nm',r.dopant+', cm⁻³')+
  depCurve(r.rows,'t',['mobileX','filmX','desX'],'t, s',r.dopant+', ML'):
  depCurve(r.rows,'depth_nm',['xBeam','xGe'],'z, nm','Ge');
 const info=r.dopant?labMetrics({'s X':r.impurity.sticking,'L X, nm':r.impurity.migration,
  'X, cm⁻²':r.final.dose_cm2,'X step, ML':r.final.stepX,'X island, ML':r.final.islandX,
  'X mobile, ML':r.final.mobileX,'X des, ML':r.final.desX,'X rejected, ML':r.final.rejectedX,
  'X input, ML':r.final.incidentX}):'';
 return '<h3>'+text('От поверхности в глубину|Depth from final surface|距最终表面的深度')+'</h3>'+
  '<small>'+text('x в стеке — средняя атомная доля примеси в Si:X или Ge:X, для SiGe — доля Ge. Полный профиль в CSV.|Stack x is mean impurity fraction in Si:X or Ge:X and Ge fraction in SiGe. Full profile in CSV.|叠层 x 为 Si:X 或 Ge:X 的平均杂质原子分数，SiGe 中为 Ge 分数。完整剖面见 CSV。')+'</small>'+
  info+plot+mbeView({...r,label:text(r.label)});
}
const mbeBaseSheet=growthModels.get('mbeFront');
growthLab({
 name:'mbeProgram',title:'МЛЭ · примеси и профили|MBE · impurities and profiles|分子束外延 · 杂质与剖面',
 hint:'Разбавленная химическая примесь без расчёта активации. δ-B задаётся от открытия. Для Si/Ge задайте число пар и долю времени Si. Для градиента задайте начальную и конечную доли Ge в потоке. ML отсчитывается по подложке (001). 0 в полях измерений отключает ввод.|Dilute chemical impurity without activation. δ-B time starts at opening. For Si/Ge set pair count and Si time fraction. For grading enter initial and final Ge beam fractions. ML refers to the (001) substrate. Zero disables measured inputs.|稀释化学杂质，不计算激活。δ-B 从开束起计时。Si/Ge 设置周期数及 Si 时间占比，渐变设置起止 Ge 束流分数。ML 以 (001) 衬底为准。测量值为零表示未测量。',
 fields:[['mode','Система|System|体系',mbePrograms.map(([key,name])=>[key,name])],
  ...mbeBaseSheet.fields.filter(([k])=>['T','flux','delay','stop','hold','width','coherent'].includes(k)),
  ['trace','X / (Si + Ge), ppm',1000,0,20000],
  ['pulse','δ-B · начало, с|δ-B · start, s|δ-B · 开始, s',25,0,2000],
  ['length','δ-B · длительность, с|δ-B · duration, s|δ-B · 时长, s',2,.001,2000],
  ['from','Ge · x₀',.05,0,1],['to','Ge · x₁',.65,0,1],
  ['pairs','Пары Si/Ge|Si/Ge pairs|Si/Ge 周期',4,1,40],
  ['duty','Δt Si / Δt pair',.5,.01,.99],
  ['constants','C / B / P / Sb ↓     s₀   D₈₀₀ (nm²/s)   Eₘ (eV)   k des₈₀₀ (s⁻¹)   E des (eV)   q',
   '0.95 25 0.90 0.005 1.5 8\n0.98 65 0.75 0.01 1.6 5\n0.85 120 0.65 0.08 1.3 2\n0.8 160 0.55 0.12 1.2 1'],
  ...mbeBaseSheet.fields.filter(([k])=>!['face','T','flux','delay','stop','hold','width','coherent'].includes(k))],
 setup(ctx){
  mbeBaseSheet.setup(ctx);
  const mode=$(ctx.id('mode'));
  function showApplicable(){
   const dopant=!!mbePrograms.find(v=>v[0]===mode.value)?.[2];
   for(const [key,enabled] of Object.entries({trace:dopant,constants:dopant,
    pulse:mode.value==='delta',length:mode.value==='delta',pairs:mode.value==='multi',
    duty:mode.value==='multi',from:mode.value==='grade',to:mode.value==='grade'})){
    const field=$(ctx.id(key));
    field.parentElement.style.display=enabled?'':'none';
    if(!enabled&&field.type==='number'&&!field.validity.valid)field.value=field.defaultValue;
   }
  }
  mode.onchange=showApplicable;
  showApplicable();
 },
 run:mbeProgram,view:mbeProgramView
});
