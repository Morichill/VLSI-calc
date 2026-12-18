'use strict';
function dvJunctions(points){
 const out=[],p=points.filter(v=>v.N!==0);
 for(let i=1;i<p.length;i++){
  const a=p[i-1],b=p[i];
  if(a.N*b.N>=0)continue;
  const slope=(b.N-a.N)/(b.x-a.x);
  let left=i-1,right=i;
  while(left>0&&p[left-1].N*a.N>0)left--;
  while(right+1<p.length&&p[right+1].N*b.N>0)right++;
  const region=p.slice(left,right+1).map(v=>v.N);
  out.push({x:a.x-a.N/slope,gradient:Math.abs(slope)*1e4,Na:-Math.min(...region),Nd:Math.max(...region),before:Math.sign(a.N)});
 }
 return out;
}
function dvShockleyFit(samples,vt){
 labCheck(samples.length>=2&&samples.every(([v,i])=>v>0&&v<=2&&i>0)&&new Set(samples.map(a=>a[0])).size>1);
 function fit(n){
  const logs=samples.map(([v,i])=>Math.log(i)-Math.log(Math.expm1(v/(n*vt))));
  const mean=depMean(logs);
  return {n,Is:Math.exp(mean),rms:Math.sqrt(depMean(logs.map(x=>(x-mean)**2)))};
 }
 let lo=.5,hi=5;
 for(let i=0;i<74;i++){
  const a=(2*lo+hi)/3,b=(lo+2*hi)/3;
  if(fit(a).rms<fit(b).rms)hi=b;else lo=a;
 }
 return fit((lo+hi)/2);
}
deviceLab({name:'pnCurve',title:'p–n-диод|p–n diode|p–n 二极管',
 hint:'Для профиля берутся смена знака активного N, локальный градиент и максимумы соседних областей. VR положительно при обратном смещении. Сравнение резкого (A) и линейного (G) переходов при одном Vbi. Необязательная ВАХ — строки V, I (А) прямой ветви. Поиск n в пределах 0,5…5.|Profiles use active N sign crossings, local slope and adjacent peaks. Positive VR means reverse bias. Abrupt (A) and graded (G) junctions share Vbi. Optional forward I–V rows in V and A. Fit range for n is 0.5…5.|按有效浓度变号、局部斜率和两侧峰值提取结。VR 为反偏正值。同一 Vbi 下比较突变结 A 和线性缓变结 G。可输入正向 V、I (A) 数据。n 拟合范围 0.5…5。',
 fields:[['source',dvRoute[1],[...dvRoute[2],['text','Таблица|Table|表格']]],['index','№',1,1,100],phTemp,['Na','Na, cm⁻³',1e17,1e14,1e20],['Nd','Nd, cm⁻³',1e16,1e14,1e20],['gradient','a, cm⁻⁴',1e21,1e15,1e27],['area','S, µm²',1000,1,1e8],['V','VR, V',5,.01,100],['Is','Is, A',1e-13,1e-30,1],['n','n',1.3,.5,5],['profile','x (µm), N (cm⁻³)','0 -1e17\n0.25 -1e16\n0.45 1e16\n1 1e16'],['data','V, I','']],file:'data',
 run({source,index,T,Na,Nd,gradient,area,V,Is,n,profile,data}){
  const stage=source==='route'?dvProfile():null;
  let xj=null,legacy=null,trace=[];
  if(source!=='manual'){
   const points=stage?.rows??labNumericLines(profile,2).map(([x,N])=>({x,N}));
   labCheck(points.length<=1000&&points.every((p,i)=>!i||p.x>points[i-1].x));
   const junctions=dvJunctions(points),junction=junctions[index-1];
   labCheck(junction,'Нет такой смены типа. Проверьте номер перехода и профиль.|No such polarity change. Check index and profile.|无此导电类型变化，请检查编号和剖面。');
   ({Na,Nd,gradient,x:xj}=junction);
   if(stage&&stage.junctions.length===junctions.length){
    legacy=stage.junctions[index-1];
    const nodes=[...new Set((stage.trace||[]).map(q=>q.node))];
    trace=(stage.trace||[]).filter(q=>q.node===nodes[index-1]);
   }
  }
  const vt=trKB*T,eps=phEps*11.7,A=area*1e-8,Ne=Na*Nd/(Na+Nd),Vbi=vt*Math.log(Na*Nd/phSi(T).ni**2);
  labCheck(Vbi>0);
  const rows=trGrid(101,i=>{
   const VR=V*i/100,u=Vbi+VR,W=Math.sqrt(2*eps*u/(phQ*Ne)),Wg=Math.cbrt(12*eps*u/(phQ*gradient));
   const A=eps*area*1e-8/W,G=eps*area*1e-8/Wg;
   return {VR,W:W*1e4,Wp:W*Nd/(Na+Nd)*1e4,Wn:W*Na/(Na+Nd)*1e4,Wg:Wg*1e4,E:2*u/W,Eg:1.5*u/Wg,A,G,invA:1/A**2,invG:1/G**2};
  });
  rows.forEach((r,i)=>{
   const a=rows[Math.max(0,i-1)],b=rows[Math.min(100,i+1)];
   for(const k of ['A','G'])r['N'+k]=2*(b.VR-a.VR)/(phQ*eps*A*A*(b['inv'+k]-a['inv'+k]));
  });
  const iv=trGrid(121,i=>{const v=i*.005;return {v,ideal:Is*Math.expm1(v/vt),I:Is*Math.expm1(v/(n*vt))}});
  const samples=data?labNumericLines(data,2):iv.slice(1).map(q=>[q.v,q.I]);
  const fit=dvShockleyFit(samples,vt);
  const compare=samples.map(([v,I])=>({v,logI:phLog(I),fit:phLog(fit.Is*Math.expm1(v/(fit.n*vt)))})).sort((a,b)=>a.v-b.v);
  return {rows,iv,fit,compare,Na,Nd,gradient,xj,legacy,trace,Ne,Vbi,stage:stage?.stage??null};
 },
 view(r){const a=r.rows.at(-1);return labMetrics({'№':r.stage,'xj, µm':r.xj,...(r.legacy==null?{}:{'RESDEP, µm':r.legacy,'Δx, nm':1000*(r.xj-r.legacy),'N iter':r.trace.length}),Na:r.Na,Nd:r.Nd,'Vbi, V':r.Vbi,'Wp, µm':a.Wp,'Wn, µm':a.Wn,'Emax, V/cm':a.E,'Ncv, cm⁻³':a.NA,n:r.fit.n,'Is, A':r.fit.Is,'RMS ln I':r.fit.rms})+
 depCurve(r.rows,'VR',['A','G'],'VR, V','C, F')+depCurve(r.rows,'VR',['invA','invG'],'VR, V','1/C²')+depCurve(r.rows,'VR',['NA','NG'],'VR, V','N, cm⁻³')+
 depCurve(r.iv,'v',['ideal','I'],'V','A')+depCurve(r.compare,'v',['logI','fit'],'V','lg I')}
});
