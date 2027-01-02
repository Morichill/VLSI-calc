'use strict';
function phMobility({T,N,tag,comp,injection,normal,E,ratio,angle}){
 const h=tag==='B',t=T/300,d=N,a=N*comp;
 const [max,min,theta,alpha,ref,m,other]=h?[470.5,44.9,2.247,.719,2.23e17,1.258,1]:[1417,52.2,2.285,.68,9.68e16,1,1.258];
 const lattice=max/t**theta,ni=phSi(T).ni;
 const minor=ni**2/(Math.hypot((d-a)/2,ni)+(d-a)/2)+injection,total=d-a+2*minor;
 // Majority carrier reduction with screened ionized centers.
 const Z=1+1/((h?.5:.21)+((h?7.2e20:4e20)/d)**2);
 const cw=3.97e13*(t**3/(Z**3*d))**(2/3),bh=1.36e20*m*t*t/total;
 const P=1/(2.459/cw+3.828/bh),f=P**.6478;
 const F=(.7643*f+2.2999+6.5502*m/other)/(f+2.367-.8552*m/other);
 const g=x=>1-.89233/(.41372+x*(t/m)**.28227)**.19778+.005978/(x/(m*t)**.72169)**1.80618;
 let lo=.001,hi=10;
 for(let i=0;i<48;i++){
   const a=(2*lo+hi)/3,b=(lo+2*hi)/3;
   if(g(a)<g(b))hi=b;else lo=a;
 }
 const G=g(Math.max(P,lo)),sc=d+a+minor,eff=d+G*a+minor/F;
 const ion=max**2/(max-min)*t**(3*alpha-1.5)*sc/eff*(ref/sc)**alpha;
 const carrier=min*max/(max-min)/Math.sqrt(t)*total/eff;
 const klaassen=1/(1/lattice+1/(ion+carrier));
 const [mu0,mu2,mu1,Pc,Cr,Cs,ex,beta]=h?[44.9,0,29,9.23e16,2.23e17,6.1e20,.719,2]:[52.2,52.2,43.4,0,9.68e16,3.43e20,.68,2];
 const masetti=mu0*Math.exp(-Pc/(d+a))+(lattice-mu2)/(1+((d+a)/Cr)**ex)-mu1/(1+(Cs/(d+a))**beta);
 const [B,C,delta,vs,b]=h?[9.925e6,8.842e5,2.05e14,8.37e6/t**.52,1.213*t**.17]:[4.75e7,1.74e5,5.82e14,1.07e7/t**.87,1.109*t**.66];
 const acoustic=normal?B/normal+C*(d+a)**.125/(T*Math.cbrt(normal)):null;
 const rough=normal?delta/normal**2:null;
 const lombardi=mu=>1/(1/mu+(normal?1/acoustic+1/rough:0));
 const canali=(mu,e)=>mu/(1+(mu*e/vs)**b)**(1/b);
 const surface=lombardi(klaassen),mu=canali(surface,E),c=Math.cos(angle*Math.PI/180),s=Math.sin(angle*Math.PI/180);
 const tensor={xx:mu*(c*c+ratio*s*s),yy:mu*(s*s+ratio*c*c),xy:mu*(1-ratio)*s*c,zz:mu*ratio};
 const rows=trGrid(101,i=>{
   const field=Math.max(1e5,E)*i/100;
   return {field,K:field*canali(surface,field),M:field*canali(lombardi(masetti),field)};
 });
 return {rows,lattice,ion,carrier,P,F,G,klaassen,masetti,parameters:{mu0,mu2,mu1,Pc,Cr,Cs,alpha:ex,beta},surface,rough,acoustic,vs,mu,tensor};
}
physicsLab({name:'unifiedMu',title:'Подвижность Si|Si mobility|硅迁移率',
 hint:'UMOD — исходные точки Win386 при штатных условиях. K и M — приближения Клаассена для основных носителей и Масетти с одинаковыми поправками Ломбарди и Канали. c — компенсация, Δ — инжекция, r — отношение поперечной подвижности к продольной до поворота.|UMOD shows original Win386 samples at native settings. K and M are majority Klaassen and Masetti approximations with common Lombardi and Canali corrections. c compensation, Δ injection, r transverse to longitudinal ratio before rotation.|UMOD 为原始 Win386 数据。K 和 M 分别为多数载流子 Klaassen 和 Masetti 近似，均使用 Lombardi 和 Canali 修正。c 补偿比，Δ 注入量，r 旋转前横向与纵向迁移率之比。',
 fields:[phTemp,['tag','Si',[['P','P'],['A','As'],['B','B']]],['N','N, cm⁻³',1e16,1e12,1e21],['comp','c',.1,0,.99],['injection','Δ, cm⁻³',0,0,1e20],['normal','E⊥, V/cm',1e4,0,1e7],['E','E∥, V/cm',1000,0,1e6],['ratio','r',1,.01,10],['angle','θ, °',0,-180,180]],
 run(v){
  const samples=legacyReference('umodSamples').filter(([a])=>a===v.tag);
  const ids=[...new Set(samples.map(x=>x[1]))];
  const umod=trGrid(10,i=>Object.fromEntries([['lgN',i+12],...ids.map(id=>['U'+id,samples.find(x=>x[1]===id&&x[2]===i+12)[3]])]));
  return {...phMobility(v),umod,ids};
 },
 view(r){return labMetrics({Masetti:r.masetti,Klaassen:r.klaassen,'μ ph':r.lattice,'μ ion':r.ion,'μ SR':r.rough,'μ ac':r.acoustic,Lombardi:r.surface,Canali:r.mu,...r.tensor})+
 '<h4>Masetti</h4>'+labMetrics(r.parameters)+depCurve(r.rows,'field',['K','M'],'V/cm','cm/s')+'<h4>UMOD</h4>'+depCurve(r.umod,'lgN',r.ids.map(i=>['U'+i,modelNames[i]]),'lg N','cm²/Vs')}
});
