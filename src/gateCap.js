'use strict';
function gateCapModel({T,N,tox,gate,Nf,Dit}){
  const {ni,Eg,Nc,Nv}=phSi(T),vt=trKB*T,eps=11.7*phEps,M=Math.abs(N),s=-Math.sign(N);
  labCheck(M>ni&&tox>0,'Нужны оксид и легированный кремний.|Oxide and doped silicon required.|需要氧化层和掺杂硅。');
  const phi=vt*Math.log(M/ni),Cox=3.9*phEps/(tox*1e-7),Cit=phQ*Dit,shift=-phQ*Nf/Cox;
  const chi=4.05,work=chi+Eg/2+vt*Math.log(Nc/Nv)/2+s*phi;
  const scale=Math.sqrt(2*eps*phQ*M*vt);
  function charge(z,minor){
   const u=z/vt;
   return Math.sign(z)*scale*Math.sqrt(Math.max(0,Math.expm1(-u)+u+(minor?(ni/M)**2*(Math.expm1(u)-u):0)));
  }
  function diff(z,minor){
   const h=vt*1e-4;
   return (charge(z+h,minor)-charge(z-h,minor))/(2*h);
  }
  const gates={Al:4.12,n:chi,p:chi+Eg},thresholds={},flat={};
  for(const k in gates){
   flat[k]=gates[k]-work+shift;
   thresholds[k]=flat[k]+s*(2*phi+(charge(2*phi,true)+Cit*2*phi)/Cox);
  }
  const Vfb=flat[gate],Vth=thresholds[gate];
  const voltage=z=>Vfb+s*(z+(charge(z,true)+Cit*z)/Cox);
  const series=c=>c*Cox/(c+Cox);
  function point(z){
   const bulk=charge(z,false),full=charge(z,true),hf=diff(Math.min(z,2*phi),false);
   const LF=series(diff(z,true)+Cit),HF=series(hf);
   return {Vg:voltage(z),psi:s*z,mode:z<0?'A':z<2*phi?'D':'I',Qinv:-s*(full-bulk),LF,HF,
    highLow:Cox/phQ*(LF/(Cox-LF)-HF/(Cox-HF))};
  }
  const span=2*vt+Math.max(2,2*phi+1);
  const solve=v=>point(phRoot(z=>s*(voltage(z)-v),-span,span));
  return {Cox,shift,Vfb,Vth,phi,thresholds,solve,extracted:point(phi).highLow};
}
deviceLab({name:'gateCap',title:'МОП-конденсатор|MOS capacitor|MOS 电容',
 hint:'N положительно для n-Si. Из этапа берутся оксид, объёмное легирование последнего узла, пороги ICECREM. Однородный Si, статистика Больцмана. Высокая частота — замороженные ловушки и ограничение ширины обеднения при 2φF. Dit извлекается в середине обеднения. A, D, I — накопление, обеднение, инверсия.|Positive N for n-Si. Stage supplies oxide, last-node bulk doping and ICECREM thresholds. Uniform Boltzmann Si. High frequency freezes traps and caps depletion at 2φF. Dit extracted at mid-depletion. A, D, I denote accumulation, depletion and inversion.|正 N 表示 n 型硅。工步提供氧化层厚度、末节点掺杂和 ICECREM 阈值。均匀硅采用玻尔兹曼统计。高频下陷阱冻结，耗尽宽度限制在 2φF。耗尽中点提取 Dit。A、D、I 分别为积累、耗尽和反型。',
 fields:[dvRoute,phTemp,['N','N, cm⁻³',-1e16,-1e21,1e21],['tox','SiO₂, nm',10,.2,500],['gate','Затвор|Gate|栅极',[['Al','Al'],['n','n⁺'],['p','p⁺']]],['Nf','Qf/q, cm⁻²',1e11,-1e13,1e13],['Dit','Dit, cm⁻² eV⁻¹',1e11,0,1e14],['V','Vg, V',1,-20,20]],
 run({source,T,N,tox,gate,Nf,Dit,V}){
  const route=source==='route'?dvProfile():null;
  if(route){N=route.rows.at(-1).N;tox=route.ox*1000}
  const {solve,...model}=gateCapModel({T,N,tox,gate,Nf,Dit});
  const {Vfb,Vth}=model;
  const lo=Math.min(Vfb,Vth,V)-1,hi=Math.max(Vfb,Vth,V)+1;
  const rows=trGrid(241,i=>solve(lo+(hi-lo)*i/240));
  return {rows,...model,original:route?.vth??null,N,tox,stage:route?.stage??null,point:solve(V)};
 },
 view(r){return labMetrics({'№':r.stage,'SiO₂, nm':r.tox,'N, cm⁻³':r.N,'Cox, F/cm²':r.Cox,'Vfb, V':r.Vfb,'ΔVf, V':r.shift,'Vth, V':r.Vth,'ψs, V':r.point.psi,'Qinv, C/cm²':r.point.Qinv,'Dit H/L':r.extracted,'A/D/I':r.point.mode})+
 labMetrics({'Al, V':r.thresholds.Al,'n⁺':r.thresholds.n,'p⁺':r.thresholds.p,...(r.original?{'UTH Al':r.original[0],'UTH n⁺':r.original[1],'UTH p⁺':r.original[2]}:{})})+
 dvSection([[r.input.gate,.05,'#abbcc9'],['SiO₂',r.tox*.001,'#e6c581'],[r.N<0?'p-Si':'n-Si',1,'#9fd5e6']])+
 depCurve(r.rows,'Vg',['LF','HF'],'Vg, V','F/cm²',r.Vth)+depCurve(r.rows,'Vg',['psi'],'Vg, V','V',r.Vfb)+depCurve(r.rows,'Vg',['Qinv'],'Vg, V','C/cm²',r.Vth)}
});
