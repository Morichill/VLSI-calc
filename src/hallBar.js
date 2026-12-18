'use strict';
deviceLab({name:'hallBar',title:'Резистор и Холл|Resistor and Hall|电阻与霍尔效应',
 hint:'Слои по строкам — толщина (мкм), N (+n, −p) в см⁻³, μ при 300 K, показатель m для μ ∝ T⁻ᵐ. В режиме ICECREM интегрируется проводимость последнего выбранного этапа при 300 K, m=2,3. Маска задаёт L вдоль x. Контакты шириной fW с линейным расширением под 45°. Метод Ван-дер-Пау использует измеренные RA, RB. Для смешанных слоёв Холл даёт эффективные значения.|Rows give thickness (µm), signed N (+n, −p) in cm⁻³, μ at 300 K and m for μ ∝ T⁻ᵐ. ICECREM integrates the last selected stage at 300 K with m=2.3. Mask length along x. Contacts fW widen at 45°. Van der Pauw uses measured RA and RB. Mixed layers give effective Hall values.|每行输入厚度 (µm)、N (+n, −p) cm⁻³、300 K 迁移率及 μ ∝ T⁻ᵐ 的指数。ICECREM 使用最后选中工步的 300 K 电导率，m=2.3。掩膜沿 x。接触宽 fW，按 45° 扩展。范德堡法使用实测 RA、RB。多层霍尔值为等效值。',
 fields:[dvRoute,phTemp,['shape','Размеры|Geometry|尺寸',[['bar','L/W'],['square','□'],['mask','Маска|Mask|掩膜']]],['index','№',1,1,100000],['L','L, µm',100,.01,1e5],['W','W, µm',10,.01,1e5],['sq','□',5,.01,1e5],['f','f',.5,.01,1],['I','I, mA',1,.0001,100],['B','B, T',.2,-10,10],['r','rH',1.15,.1,5],['RA','RA, Ω',22,.0001,1e8],['RB','RB, Ω',22,.0001,1e8],['data','µm, N, µ, m','0.5 1e17 800 2.3\n1 1e16 1200 2']],
 run({source,T,shape,index,L,W,sq,f,I,B,r,RA,RB,data}){
  if(shape==='mask'){const [a,b,c,d]=dvRect(index);L=c-a;W=d-b}
  if(shape==='square')L=sq*W;
  const profile=source==='route'?dvProfile():null;
  const slices=profile?profile.rows.map((v,i)=>[profile.dx*(i?1:.5),v.sigma,v.p*v.muP**2-v.n*v.muN**2,2.3]):
   labNumericLines(data,4).map(([t,n,mu,m])=>{
    labCheck(t>0&&n!==0&&mu>0&&Math.abs(m)<10);
    return [t,phQ*Math.abs(n)*mu,-n*mu**2,m];
   });
  labCheck(slices.length&&slices.length<=400);
  let G=0,dG=0,H=0,x=0;
  const rows=slices.map(([t,s,h,m])=>{
   const a=(300/T)**m,g=t*1e-4*s*a;
   x+=t;G+=g;dG-=g*m/T;H+=t*1e-4*h*a*a;
   return {x,sigma:s*a,g,Rs:g>0?1/g:null,G};
  });
  labCheck(G>0);
  const Rs=1/G,contact=W*f,end=Math.min(W,contact+L);
  const spreading=Rs*(Math.log(end/contact)-(end-contact)/W);
  const R=Rs*L/W+spreading,alpha=-dG/G;
  const vdp=phRoot(R=>Math.exp(-Math.PI*RA/R)+Math.exp(-Math.PI*RB/R)-1,1e-10,1e11);
  const Vh=I*1e-3*B*1e-4*r*phQ*H/G**2;
  const Ns=Vh?r*I*1e-3*Math.abs(B)/(phQ*Math.abs(Vh))*1e-4:null;
  return {rows,doses:profile?.doses??[],L,W,squares:L/W,spreading,Rs,R,alpha,vdp,Vh,Ns,mu:Ns?G/(phQ*Ns):null,V4:Rs*I*.001*Math.log(2)/Math.PI,stage:profile?.stage??null};
 },
 view(r){
  const four=[120,280,440,600].map((x,i)=>dvLine(x,48,x,84)+dvBox(x-5,78,10,12,'#125174')+dvLabel(x,36,['I+','V+','V−','I−'][i])).join('');
  return labMetrics({'№':r.stage,'L/W':r.squares,'R□, Ω':r.Rs,'ΔR, Ω':r.spreading,'R, Ω':r.R,'α, K⁻¹':r.alpha,'V₄∞, V':r.V4,'R vdP, Ω':r.vdp,'VH, V':r.Vh,'Ns, cm⁻²':r.Ns,'μ, cm²/Vs':r.mu})+
  (r.doses.length?'<h4>CHASUM · cm⁻² · +B, −P, −As</h4>'+r.doses.map(d=>labMetrics({[d.symbol+' · Σ']:d.total,'SiO₂':d.oxide,'Si':d.total-d.oxide,'Si act':d.active})).join(''):'')+
  dvSvg(dvBox(38,72,644,39,'#9ed8d9')+four+dvLabel(360,143,'L = '+labNumber(r.L)+' µm   ·   W = '+labNumber(r.W)+' µm'))+
  trProfile([{x:0,G:0},...r.rows],['G'],'S')+(r.stage?'':labMetrics(Object.fromEntries(r.rows.map((q,i)=>['R□ '+(i+1)+' Ω',q.Rs]))))
 }
});
