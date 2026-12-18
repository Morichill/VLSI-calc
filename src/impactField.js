'use strict';
physicsLab({name:'impactField',title:'Сильное поле|High field|强电场',
 hint:'Треугольное поле в Si, электронная инжекция. Проекция применяется только к ионизации. A и B задают приближение Кейна, Gₜ и Bₜ — эффективную модель туннелирования через ловушки. Эмиссия Пула — Френкеля с барьером Φₜ. Отдельно оценён ток через оксид. При I ≥ 1 умножение и полный ток не определены.|Triangular Si field, electron injection. Projection applies to ionization only. A and B for Kane, Gₜ and Bₜ for effective trap-assisted tunneling. Poole–Frenkel emission with barrier Φₜ. Oxide current is separate. Multiplication and total current undefined for I ≥ 1.|硅中三角形电场，电子注入。投影只用于电离。A、B 为 Kane 参数，Gₜ、Bₜ 为陷阱辅助隧穿参数。Φₜ 为普尔–弗伦克尔势垒。氧化层电流单独计算。I ≥ 1 时倍增与总电流无定义。',
 fields:[phTemp,['E','E, V/cm',3e5,0,3e6],['w','W, µm',.6,.01,10],['drive','Поле|Field|电场',[['norm','‖E‖'],['proj','|E·J|/J'.replaceAll('|','∣')]]],['angle','θ, °',45,0,90],['tau','τ, µs',1,.001,1e5],['A','A, cm⁻¹ V⁻² s⁻¹',4e14,0,1e25],['B','B, V/cm',1.9e7,1e3,1e9],['Gt','Gₜ, cm⁻³/s',1e19,0,1e29],['Bt','Bₜ, V/cm',2e6,1,1e9],['barrier','Φₜ, eV',.55,.05,1],['ox','Eox, MV/cm',8,0,20],['phi','Φox, eV',3.1,.2,5]],
 run({T,E,w,drive,angle,tau,A,B,Gt,Bt,barrier,ox,phi}){
  const vt=trKB*T,gamma=Math.tanh(.063/(2*trKB*300))/Math.tanh(.063/(2*vt));
  const dx=w*1e-4/400,SRH=phSi(T).ni/(2*tau*1e-6),ef=ox*1e6;
  const FN=ef?1.54e-6*ef**2/phi*Math.exp(-6.83e7*Math.sqrt(.5)*phi**1.5/ef):0;
  const current={SRH:0,Kane:0,TAT:0,PF:0};
  let I=0,attenuation=1;
  const rows=trGrid(400,i=>{
   const x=(i+.5)*w/400,field=E*(1-x/w),F=field*(drive==='norm'?1:Math.cos(angle*Math.PI/180));
   const alpha=(a,b)=>F?gamma*a*Math.exp(-gamma*b/F):0;
   const an=alpha(7.03e5,1.231e6),ap=F<4e5?alpha(1.582e6,2.036e6):alpha(6.71e5,1.693e6);
   const u=(ap-an)*dx;
   I+=attenuation*an*dx*(u?Math.expm1(u)/u:1);attenuation*=Math.exp(u);
   const lowering=Math.sqrt(phQ*field/(Math.PI*phEps*11.7));
   const Kane=field?A*field**2*Math.exp(-B/field):0,TAT=field?Gt*Math.exp(-Bt/field):0;
   const PF=Gt*Math.exp(-Math.max(0,barrier-lowering)/vt);
   const r={x,field,F,an,ap,I,lowering,SRH,Kane,TAT,PF};
   for(const k in current){current[k]+=phQ*dx*r[k];r['lg'+k]=phLog(Math.max(1,r[k]))}
   return r;
  });
  const seed=trSum(Object.values(current)),M=I<1?1/(1-I):null;
  return {rows,I,M,seed,FN,...current,avalanche:M?(M-1)*seed:null,total:M?M*seed:null};
 },
 view(r){return labMetrics({I:r.I,M:r.M??labText('Пробой|Breakdown|击穿'),'J, A/cm²':r.total,SRH:r.SRH,Kane:r.Kane,TAT:r.TAT,PF:r.PF,'J av':r.avalanche,'J FN':r.FN})+
 trProfile(r.rows,['an','ap'],'cm⁻¹')+trProfile(r.rows,['I'],'I')+trProfile(r.rows,['lgSRH','lgKane','lgTAT','lgPF'],'lg G ≥ 0')}
});
