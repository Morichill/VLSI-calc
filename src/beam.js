'use strict';
strings.implants='Имплантация|Implantation|离子注入';
$('implants').onclick=()=>{
  labSheet(beamSheet);
};
function implantMenu(target){
  labMenu(target,{beamLab:beamSheet,rangesLab:rangesSheet,pearsonLab:pearsonSheet,targetLab:targetSheet,tiltLab:tiltSheet,channelsLab:channelsSheet,bcaLab:bcaSheet,ionFlightLab:ionFlightSheet,damageLab:damageSheet,erosionLab:erosionSheet,pulsesLab:pulsesSheet});
}
function implantMap(grid,nx,ny,label){
  const max=Math.max(...grid),min=Math.min(...grid),span=max-min||1;
  let svg='<svg viewBox="0 0 760 308" width="100%" style="font-size:14px;fill:#28445d">';
  svg+='<text x="20" y="20">'+esc(label)+'</text>';
  for(let j=0;j<grid.length;j++){
    const t=(grid[j]-min)/span,x=j%nx,y=Math.floor(j/nx);
    svg+='<rect x="'+(40+570*x/nx)+'" y="'+(36+250*y/ny)+'" width="'+(570/nx+.2)+'" height="'+(250/ny+.2)+'" fill="hsl('+(211-187*t)+' 72% 43%)"><title>'+labNumber(grid[j],6)+'</title></rect>';
  }
  return svg+'<text x="625" y="55" fill="#b74410">max '+labNumber(max,5)+'</text><text x="625" y="282" fill="#10599b">min '+labNumber(min,5)+'</text></svg>';
}
const beamSheet={
 name:'beam',implant:true,title:'Пучок|Ion beam|离子束',
 hint:'Энергия qU распределяется по массовым числам при общей скорости. Для BF₂ используется ¹⁹F. Электрический ток до распада, площадь перпендикулярна пучку. Карта 40×20 с заданными градиентами и сохранением средней дозы. Спектр нормирован на максимум.|Energy qU is shared by mass number at equal velocity. BF₂ uses ¹⁹F. Current before breakup, area normal to beam. Map 40×20 with specified gradients and fixed mean dose. Spectrum normalized to peak.|按质量数以相同速度分配 qU 能量，BF₂ 中为 ¹⁹F。电流取解离前值，面积垂直于束流。40×20 剂量图含给定梯度，均值不变。能谱峰值归一。',
 fields:[['ion','Ion',[['BF2','BF₂'],['B','B'],['P','P'],['As','As'],['Sb','Sb'],['Ga','Ga'],['Al','Al']]],
 ['heavy','B · Sb · Ga',[['1','¹¹B · ¹²³Sb · ⁷¹Ga'],['0','¹⁰B · ¹²¹Sb · ⁶⁹Ga']]],['q','q / e',1,1,6],['U','U, kV',80,.01,10000],
 ['I','I, μA',100,.0001,1e6],['area','S, cm²',100,.0001,1e5],['time','t, s',60,1e-6,1e8],['spread','σE, %',1,0,25],
 ['gx','Δx, %',5,-90,90],['gy','Δy, %',-3,-90,90]],
 run({ion,heavy,q,U,I,area,time,spread,gx,gy}){
   labCheck(Number.isInteger(q)&&Math.abs(gx)+Math.abs(gy)<100);
   const mass={B:10+(+heavy),Sb:121+2*heavy,Ga:69+2*heavy,Al:27,As:75,P:31,F:19};
   const parts=ion==='BF2'?[['B',1],['F',2]]:[[ion,1]];
   const total=parts.reduce((s,[k,n])=>s+n*mass[k],0),E=U*q,flux=I*1e-6/(1.602176634e-19*q*area),dose=flux*time,sigma=E*spread/100;
   const fragments=parts.map(([symbol,count])=>({symbol,count,A:mass[symbol],energy:E*mass[symbol]/total,sigma:sigma*mass[symbol]/total,dose:dose*count}));
   const rows=Array.from({length:800},(_,i)=>{
     const x=(i%40+.5)/20-1,y=(Math.floor(i/40)+.5)/10-1;
     return {x,y,ions_cm2:dose*(1+(gx*x+gy*y)/100)};
   });
   const spectrum=Array.from({length:161},(_,i)=>({keV:E+(sigma||E*.001)*(i-80)/20,I:sigma?Math.exp(-.5*((i-80)/20)**2):+(i===80)}));
   return {E,flux,dose,sigma,charges:dose*q,atoms:fragments.reduce((s,r)=>s+r.dose,0),fragments,rows,spectrum};
 },
 view(r){
   return labMetrics({'E, keV':r.E,'σE, keV':r.sigma,'Φ, cm⁻²s⁻¹':r.flux,'Q/eS, cm⁻²':r.charges,'D (ion), cm⁻²':r.dose,'ΣD (atom), cm⁻²':r.atoms})+
    r.fragments.map(f=>labMetrics({[f.A+f.symbol+' ×']:f.count,'E, keV':f.energy,'σE, keV':f.sigma,'D, cm⁻²':f.dose})).join('')+
    implantMap(r.rows.map(x=>x.ions_cm2),40,20,'D (ion), cm⁻² · x,y ∈ [−1,1]')+
    labPlot(r.spectrum,'keV',[['I','I / Iₘₐₓ']],'E, keV','I');
 }
};
