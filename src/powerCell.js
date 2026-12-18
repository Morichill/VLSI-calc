'use strict';
deviceLab({name:'powerCell',title:'Силовой MOSFET|Power MOSFET|功率 MOSFET',
 hint:'Вертикальный Si. Пробой по плотности тока J* с интегралом ионизации электронов. Для SJ используется средний остаточный заряд полностью обеднённых столбов. Кольца уменьшают заданное краевое усиление поля κ. Сужение задано открытой шириной b в шаге p. Заряд затвора при постоянных Ciss и Cgd с плато Vpl.|Vertical Si. Breakdown at current density J* using an electron ionization integral. SJ uses average residual charge of depleted pillars. Guard rings reduce the specified edge enhancement κ. Neck opening b within pitch p. Constant Ciss and Cgd with plateau Vpl.|垂直硅器件。由电子电离积分与电流密度 J* 判断击穿。SJ 采用完全耗尽柱的平均剩余电荷。保护环削弱边缘增强系数 κ。节距 p 内开口 b。采用固定 Ciss、Cgd 以及平台电压 Vpl。',
 fields:[['type','Ячейка|Cell|单元',[['D','DMOS'],['T','Trench'],['SJ','SJ']]],['N','ND, cm⁻³',5e14,1e13,1e17],['Na','NA, cm⁻³',5e14,1e13,1e17],['W','Wdrift, µm',40,2,300],['wn','Wn, µm',3,.1,50],['wp','Wp, µm',3,.1,50],['pitch','p, µm',8,1,100],['neck','b, µm',2,.1,50],['depth','h, µm',2,.01,10],['rings','Кольца|Rings|保护环',3,0,10],['edge','κ',1.35,1,3],['J','J*, A/cm²',.001,1e-7,1],['J0','J₀, A/cm²',1e-8,1e-12,1e-4],['Ciss','Ciss, nF',1,.01,100],['Cgd','Cgd, nF',.05,.001,10],['Vpl','Vpl, V',5,1,14],['bus','Vbus, V',100,1,2000]],
 run({type,N,Na,W,wn,wp,pitch,neck,depth,rings,edge,J,J0,Ciss,Cgd,Vpl,bus}){
  labCheck(neck<=pitch&&J>J0&&Cgd<Ciss&&Number.isInteger(rings));
  const sj=type==='SJ',trench=type==='T',eps=phEps*11.7,w=W*1e-4,k=1+(edge-1)/(rings+1);
  function cell(n){
   const imbalance=(n*wn-Na*wp)/(n*wn+Na*wp);
   const net=sj?Math.abs(n*wn-Na*wp)/(wn+wp):n,slope=phQ*net/eps;
   const rho=1/(phQ*n*(52+1365/(1+(n/9.68e16)**.68)));
   const drift=rho*w*(sj?1+wp/wn:1),jfet=trench?0:rho*depth*1e-4*(pitch/neck-1);
   const channel=pitch*1e-4*1e-4/(2*320*6.9e-8*8);
   const RonA=drift+jfet+channel;
   function integral(V){
    const width=slope?Math.min(w,Math.sqrt(2*V/slope)):w;
    if(!width)return 0;
    const max=V/width+slope*width/2;
    let sum=0;
    for(let i=0;i<100;i++){
     const field=(max-slope*(i+.5)*width/100)*k;
     sum+=7.03e5*Math.exp(-1.231e6/field);
    }
    return sum*width/100;
   }
   const bv=phRoot(v=>integral(v)-(1-J0/J),0,1e5);
   return {n,net,imbalance,drift,jfet,channel,RonA,bv,current:J0/(1-integral(bv))};
  }
  const point=cell(N),rows=trGrid(51,i=>cell(N*10**(i/25-1)));
  const Q1=Ciss*Vpl,Qgd=Cgd*bus,Qg=Ciss*15+Qgd;
  const gate=trGrid(151,i=>{
   const Q=Qg*i/150,v=Q<Q1?Q/Ciss:Q<Q1+Qgd?Vpl:(Q-Qgd)/Ciss;
   return {Q,Vg:v,Vd:bus*Math.min(1,Math.max(0,1-(Q-Q1)/Qgd))};
  });
  gate.push({Q:Q1,Vg:Vpl,Vd:bus},{Q:Q1+Qgd,Vg:Vpl,Vd:0});gate.sort((a,b)=>a.Q-b.Q);
  return {point,rows,k,gate,Qgd,Qg,over:bus>=point.bv};
 },
 view(r){
  const p=r.point,a=r.input,x=210*a.wn/(a.wp+a.wn);
  const structure=dvBox(40,70,630,117,'#b1def6')+(a.type==='SJ'?trGrid(3,i=>dvBox(40+210*i+x,70,210-x,117,'#f6aeb1')).join(''):'')+
   dvBox(52,48,185,43,'#f2a3ab')+dvBox(283,48,185,43,'#f2a3ab')+
   (a.type==='T'?dvBox(228,31,64,102,'#5a958b'):dvBox(168,24,184,22,'#5a958b'))+
   dvLabel(260,40,'G')+dvBox(63,48,65,20,'#69b3ef')+dvLabel(96,63,'S')+dvBox(394,48,65,20,'#69b3ef')+dvLabel(426,63,'S')+
   trGrid(a.rings,i=>dvBox(490+i*17,60,10,26,'#db7474')).join('')+dvBox(40,187,630,20,'#9daebb')+dvLabel(355,202,'D');
  return dvSvg(structure,220)+labMetrics({'BV, V':p.bv,'J*, A/cm²':p.current,'Ron·A, Ω cm²':p.RonA,'R drift':p.drift,'R JFET':p.jfet,'R ch':p.channel,'ΔQ/ΣQ':a.type==='SJ'?p.imbalance:null,'κ*':r.k,'Qg, nC':r.Qg,'Qgd, nC':r.Qgd,'Vbus ≥ BV':r.over?'✓':'—'})+
  depCurve(r.rows,'bv',['RonA'],'BV, V','Ω cm²',p.bv)+depCurve(r.gate,'Q',['Vg'],'nC','Vg, V')+depCurve(r.gate,'Q',['Vd'],'nC','Vd, V');
 }
});
