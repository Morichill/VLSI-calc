'use strict';
// See docs/sic-barriers.md for parameter provenance and limits of the TE model.
const sicRefs=[
 ['Ni / SiC / Si',.82,.086,43.21,.0027],
 ['Pt₂Si / SiC / Si',.685,0,37.92,.0027],
 ['Ti / 4H-SiC',1.27,0,146,.0027],
 ['Ni₂Si / 4H-SiC',1.60,0,146,.0027]
];
function sicThermionicSaturation(area,richardson,T,barrier,thermalVoltage){
 return area*richardson*T*T*Math.exp(-barrier/thermalVoltage);
}
function sicBarrier(p){
 const k=8.617333262145e-5,I=p.uA*1e-6,G=p.G*1e-6,C=p.C*1e-9;
 const lo=p.T-10,hi=p.T+10;
 function diode(T,current=I){
  const u=k*T,phi=p.phi-p.sigma**2/(2*u);
  labCheck(phi>0,'Нефизический барьер|Nonphysical barrier|无效势垒');
  const Is=sicThermionicSaturation(p.area,p.A,T,phi,u);
  const ratio=current/Is,ln=Math.log1p(ratio);
  const slope=2/T+phi/(u*T)-p.sigma**2/(2*u*u*T);
  const V=p.n*u*ln+current*p.R;
  return {T,phi,Is,V,beta:p.n*k*(ln-T*ratio/(1+ratio)*slope)};
 }
 // Current bias. Find a local equilibrium within a local temperature window.
 const balance=T=>G*(T-p.T)-I*diode(T).V-p.eta*p.P*1e-9;
 let a=p.T,b=p.T+50;
 labCheck(balance(b)>=0,'Перегрев > 50 K. Снизьте ток или мощность.|Heating exceeds 50 K. Reduce bias or power.|温升超过 50 K，请降低电流或功率。');
 for(let i=0;i<60;i++){
  const m=(a+b)/2;
  if(balance(m)>0)b=m;else a=m;
 }
 const op=diode((a+b)/2),Geff=G-I*op.beta;
 labCheck(Geff>0,'Неустойчивый режим|Unstable bias|工作点不稳定');
 const tau=C/Geff,fc=1/(2*Math.PI*tau),dc=op.beta*p.eta/Geff;
 const response=f=>dc/Math.hypot(1,f/fc);
 const rows=Array.from({length:61},(_,i)=>{
  const T=lo+(hi-lo)*i/60,uA=p.uA*10**(i/15-2),f=fc*10**(i/15-2);
  return {...diode(T),uA,Vbias:diode(op.T,uA*1e-6).V,f,absRv:Math.abs(response(f))};
 });
 const data=labNumericLines(p.data,2);
 let fit=null;
 if(data.length){
  labCheck(new Set(data.map(v=>v[0])).size>=3&&data.every(([T,S])=>T>0&&S>0),
   'Нужны ≥3 разные T и положительные Is|Need ≥3 distinct T and positive Is|需要至少三个不同温度和正饱和电流');
  const xy=data.map(([T,S])=>[1/(k*T),Math.log(S/(T*T))-.5*(p.sigma/(k*T))**2]);
  const avg=fn=>xy.reduce((sum,v)=>sum+fn(...v),0)/xy.length;
  const x0=avg(x=>x),y0=avg((x,y)=>y);
  const phi=-avg((x,y)=>(x-x0)*(y-y0))/avg(x=>(x-x0)**2);
  const intercept=y0+phi*x0;
  fit={phi,A:Math.exp(intercept)/p.area,rmse:Math.sqrt(avg((x,y)=>(y-intercept+phi*x)**2))};
  labCheck(phi>0&&fit.A>0);
 }
 return {op,rows,Geff,tau,fc,dc,Rv:response(p.f),fit,extrapolated:p.mode==='0'&&(lo<286||hi>448||op.T>448)};
}
function sicBarrierView(r){
 const t=labText;
 const note=[
 'Полонский и Гайдук · Ni 45 нм, 286–448 K. Сравните с σ = 0.|Palonski & Gaiduk · Ni 45 nm, 286–448 K. Compare with σ = 0.|Ni 45 nm，286–448 K。与 σ = 0 比较。',
 'Полонский, Лобанок и Гайдук · 0,685 эВ. У SiC/n-Si без силицида 0,35 эВ для другой границы. A* и площадь условны.|Palonski, Lobanok & Gaiduk · 0.685 eV. Bare SiC/n-Si has 0.35 eV at a different interface. A* and area assumed.|硅化物势垒 0.685 eV，SiC/n-Si 异质结为 0.35 eV。A* 和面积为假设值。',
 'Vivona et al. · Ti / 4H-SiC, 1.27 eV', 'Vivona et al. · Ni₂Si / 4H-SiC, 1.60 eV'
 ];
 return '<p>'+t(note[r.input.mode])+'</p>'+
 (r.extrapolated?'<b>'+t('Экстраполяция вне 286–448 К|Extrapolation outside 286–448 K|超出 286–448 K')+'</b>':'')+
 labMetrics({'T, K':r.op.T,'Φeff, eV':r.op.phi,'Is, A':r.op.Is,'V, V':r.op.V,'dV/dT, mV/K':r.op.beta*1e3,'τ, ms':r.tau*1e3,'f₃dB, Hz':r.fc,'Rv(0), V/W':r.dc,'±|Rv(f)|, V/W':r.Rv})+
 (r.fit?labMetrics({'Φ fit, eV':r.fit.phi,'A* fit, A/cm²/K²':r.fit.A,'RMSE ln':r.fit.rmse}):'')+
 labPlot(r.rows,'T',[['phi','Φeff']],'T, K','eV',r.input.T)+
 labPlot(r.rows,'T',[['V','V(I)']],'T, K','V',r.input.T)+
 labPlot(r.rows,'Vbias',[['uA','I(V)']],'V','µA',r.op.V)+
 labPlot(r.rows.map(x=>({...x,logf:Math.log10(x.f)})),'logf',[['absRv','|Rv|']],'log₁₀(f / Hz)','V/W',Math.log10(r.fc));
}
physicsLab({name:'sicBarrier',title:'Шоттки и микроболометр · SiC|Schottky & microbolometer · SiC|肖特基与微测辐射热计 · SiC',
 hint:'Термоэмиссия при заданном токе. Параметры мембраны, n и Rs учебные. CSV без заголовка — T и ток насыщения, не полный обратный ток.|Thermionic emission at fixed current. Membrane, n and Rs are illustrative. CSV without header — T and saturation current, not total leakage.|恒流热发射。膜参数、n 和 Rs 为示例。无标题 CSV 输入温度和饱和电流，不是总漏电流。',
 fields:[['mode','Контакт|Contact|接触',sicRefs.map(([name],i)=>[String(i),name])],
 ['phi','Φ₀, eV',.82,.1,2.5],['sigma','σ, eV',.086,0,.2],['A','A*, A/(cm² K²)',43.21,.001,1000],['area','S, cm²',.0027,1e-12,10],
 ['T','T₀, K',300,150,700],['n','n',1.1,1,5],['R','Rs, Ω',20,0,1e6],['uA','I, µA',1,1e-6,1e5],
 ['G','G, µW/K',.5,.001,1e5],['C','C, nJ/K',5,.001,1e6],['eta','η',.8,0,1],['P','P DC, nW',10,0,1e6],['f','f, Hz',30,0,1e8],
 ['data','CSV · T (K), Is (A)','']],file:'data',run:sicBarrier,view:sicBarrierView,
 setup({id}){
  $(id('mode')).onchange=()=>{
   const ref=sicRefs[+$(id('mode')).value];
   ['phi','sigma','A','area'].forEach((k,i)=>$(id(k)).value=ref[i+1]);
   $(id('data')).value='';$('sheetFile').value='';
  };
 }});
