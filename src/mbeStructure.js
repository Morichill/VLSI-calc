'use strict';
const mbeStructures=[
 ['buffer','Ge/Si · буфер|Ge/Si · buffer|Ge/Si · 缓冲层'],
 ['well','Ge · квантовая яма|Ge · quantum well|Ge · 量子阱'],
 ['soi','Si / SOI'],['vicinal','Si · ступени|Si · vicinal|Si · 台阶'],
 ['si28','²⁸Si'],['si30','³⁰Si']
];
function mbeStructure(p){
 const label=mbeStructures.find(([id])=>id===p.mode)?.[1];
 labCheck(label&&p.stop-p.delay>=.001);
 const open=p.stop-p.delay,edges=[],stages=[];
 let base=0,mass=null,width=p.width,DScale=1;
 const stage=(x,T=p.T,coherent=p.coherent)=>stages.push({x,T,coherent});
 switch(p.mode){
  case 'buffer':
   labCheck(p.seedT<=p.T,'T₁ ≤ T₂');
   edges.push(p.delay+open*p.seedPart);
   stage(1,p.seedT,p.seedCoherence);
   stage(1);
   break;
  case 'well':
   base=p.barrier;
   edges.push(p.delay+open*(1-p.wellPart)/2,p.stop-open*(1-p.wellPart)/2);
   stage(base);stage(1);stage(base);
   break;
  case 'vicinal':
   width=.5431/4*Number(p.risers)/Math.tan(p.angle*Math.PI/180);
   stage(0);
   break;
  case 'si28':case 'si30':
   mass=p.mode==='si28'?27.97692653465:29.973770136;
   DScale=(27.97692653465/mass)**p.massPower;
   stage(0);
   break;
  default:stage(0);
 }
 const r=mbeProgram({...p,pairs:1,width,DSi:p.DSi*DScale},{label,base,edges,stages});
 const atoms=r.final.Si*r.sites*1e14;
 r.width=width;
 r.edges=edges;
 if(p.mode==='buffer'){
  r.normal=mbeGeometry(p,1,0).normal;
  for(const layer of r.layers)layer.name='Ge';
 }else if(p.mode==='well'){
  // The width is a growth interval, not an electronic confinement length.
  r.wellHeight=r.stages[1].h;
  r.peakGe=Math.max(...r.rows.map(row=>row.xGe));
 }else{
  for(const layer of r.layers)layer.name=mass?label:'Si';
 }
 if(p.mode==='soi'){
  r.boxDepth=p.cap+r.final.h;
  if(p.includeSOI==='yes')r.template=[{name:'SiO2',h:p.box},{name:'Si',h:p.cap}];
  for(const row of r.rows)row.toBOX_nm=p.cap+row.h;
 }
 if(mass){
  r.mass=mass;r.DScale=DScale;
  r.atoms_cm2=atoms;
  r.ng_cm2=atoms*mass/depNA*1e9;
  for(const row of r.rows){
   row.atoms_cm2=row.Si*r.sites*1e14;
   row.ng_cm2=row.atoms_cm2*mass/depNA*1e9;
  }
 }
 return r;
}
function mbeStructureView(r){
 const text=labText,p=r.input;
 const summary=r.stages.map((stage,i)=>({
  '#':i+1,'T, K':stage.T,'x Ge':stage.x,'Δt, s':(r.edges[i]??p.stop)-(r.edges[i-1]??p.delay),
  'h, nm':stage.h,'s Si':stage.Si.sticking,'s Ge':stage.Ge.sticking,
  'L Si, nm':stage.Si.migration,'L Ge, nm':stage.Ge.migration
 }));
 let info='';
 if(p.mode==='well'){
  info=labMetrics({'Ge, nm':r.wellHeight,'max x Ge':r.peakGe})+
   '<small>'+text('Ширина относится к интервалу подачи Ge. Энергетические уровни здесь не рассчитываются.|Width covers the Ge exposure interval. Energy levels are outside this model.|宽度指锗沉积区间。此处不计算能级。')+'</small>'+
   depCurve(r.rows,'depth_nm',['xBeam','xGe'],'z, nm','Ge');
 }else if(p.mode==='buffer'){
  info=depCurve(r.rows,'t',['T'],'t, s','K')+depCurve(r.rows,'t',['h'],'t, s','nm');
 }else if(p.mode==='soi'){
  info=labMetrics({'Si + epi, nm':r.boxDepth,'BOX, nm':p.box})+
   '<small>'+text('Для XRR укажите толщину прироста без шаблона. BOX не меняет заданную температуру поверхности.|Enter the added film alone for XRR. BOX does not change the specified surface temperature.|XRR 仅输入新增薄膜厚度。埋氧层不改变设定表面温度。')+'</small>'+
   depCurve(r.rows,'t',['toBOX_nm'],'t, s','nm');
 }else if(p.mode==='vicinal'){
  info=labMetrics({'W, nm':r.width,'L / W':r.migration/r.width,'Δz, nm':.5431/4*Number(p.risers)});
 }else{
  info=labMetrics({'m, u':r.mass,'D / D₂₈':r.DScale,'N, cm⁻²':r.atoms_cm2,'ng/cm²':r.ng_cm2})+
   depCurve(r.rows,'t',['ng_cm2'],'t, s','ng/cm²');
 }
 return '<h3>'+text(r.label)+'</h3>'+info+rsTable(summary)+
  '<small>'+text('Последняя стадия включает прирост за выдержку. Доли Ge в таблице относятся к потоку.|Last stage includes growth during hold. Table lists Ge beam fractions.|最后阶段含停留期间的生长量。表中为 Ge 束流比例。')+'</small>'+
  mbeView({...r,label:text(r.label)});
}
growthLab({
 name:'mbeStructure',title:'МЛЭ · структуры и изотопы|MBE · structures and isotopes|分子束外延 · 结构与同位素',
 hint:'Поток в слоях подложки (001) за секунду. T — температура основной стадии. Для ямы заданы равные времена барьеров. Для изотопов показатель α задаёт гипотезу D ∝ m⁻ᵅ. Ноль отключает поправку. Измерения XRR и RHEED необязательны.|Flux in (001) substrate layers per second. T is the main temperature. Equal barrier times for the well. Isotope hypothesis D ∝ m⁻ᵅ, zero disables scaling. XRR and RHEED measurements are optional.|通量单位为 (001) 衬底层/秒。T 为主阶段温度。量子阱两侧势垒时间相同。同位素假设 D ∝ m⁻ᵅ，零表示关闭。XRR 与 RHEED 测量可选。',
 fields:[['mode','Структура|Structure|结构',mbeStructures],
  ...mbeBaseSheet.fields.filter(([k])=>['T','flux','delay','stop','hold','width','coherent'].includes(k)),
  ['seedT','T₁, K',600,350,1200],['seedPart','Δt₁ / Δt',.2,.01,.99],
  ['seedCoherence','Когерентность 1|Coherency 1|相干比例 1',1,0,1],
  ['barrier','x Ge · барьер|x Ge · barrier|x Ge · 势垒',.8,0,.99],
  ['wellPart','Δt Ge / Δt',.4,.01,.99],
  ['cap','Si SOI, nm',20,.1,1e5],['box','SiO₂ BOX, nm',145,.1,1e5],
  ['includeSOI','В стек|To stack|加入叠层',[['no','Только прирост|Film only|仅新增薄膜'],['yes','С шаблоном SOI|Include SOI|含 SOI 模板']]],
  ['angle','Разориентация, °|Miscut, °|偏切角, °',.2,.005,5],
  ['risers','Ступень|Step|台阶',[['1','a/4'],['2','a/2']]],
  ['massPower','α · D(m)',0,0,1],
  ...mbeBaseSheet.fields.filter(([k])=>!['face','T','flux','delay','stop','hold','width','coherent'].includes(k))],
 setup(ctx){
  mbeBaseSheet.setup(ctx);
  const selector=$(ctx.id('mode'));
  function refresh(){
   const mode=selector.value;
   const groups={buffer:['seedT','seedPart','seedCoherence'],well:['barrier','wellPart'],
    soi:['cap','box','includeSOI'],vicinal:['angle','risers']};
   const allowed=new Set(groups[mode]||['massPower']);
   if(mode!=='vicinal')allowed.add('width');
   if(mode==='buffer'||mode==='well')allowed.add('coherent');
   for(const k of [...Object.values(groups).flat(),'massPower','width','coherent']){
    const el=$(ctx.id(k));
    el.parentElement.style.display=allowed.has(k)?'':'none';
    if(!allowed.has(k)&&el.type==='number'&&!el.validity.valid)el.value=el.defaultValue;
   }
  }
  selector.onchange=refresh;refresh();
 },
 run:mbeStructure,view:mbeStructureView
});
