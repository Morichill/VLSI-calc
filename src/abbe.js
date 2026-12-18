'use strict';
// Periodic 1D mask. Integrate complex Fourier coefficients over exact clear intervals.
function lithoImage({period,cuts,NA,sigma,source,leak,phase,focus,z4,z3,spectrum},n=241){
  const weight=trSum(spectrum.map(q=>q[1])),twopi=2*Math.PI;
  labCheck(weight>0&&spectrum.length<=12&&spectrum.every(([l,w])=>l>=100&&l<=1000&&w>=0));
  labCheck(period>=.01&&period<=30&&cuts.length<=500);
  const points=source==='axis'||!sigma?[[0,0]]:trGrid(source==='dipole'?2:24,i=>{
    const f=source==='dipole'?i*Math.PI:i*2.39996323,r=sigma*(source==='disk'?Math.sqrt((i+.5)/24):1);
    return [r*Math.cos(f),r*Math.sin(f)];
  });
  const rows=trGrid(n,i=>({x:i*period/(n-1),I:0})),pupil=new Map(),cache=new Map();
  function coefficient(m){
    if(cache.has(m))return cache.get(m);
    const k=twopi*m/period;
    let a=0,b=0;
    for(const [l,r] of cuts){
      a+=m?(Math.sin(k*r)-Math.sin(k*l))/k:r-l;
      if(m)b+=(Math.cos(k*r)-Math.cos(k*l))/k;
    }
    a/=period;b/=period;
    const u=leak*Math.cos(phase*Math.PI/180),v=leak*Math.sin(phase*Math.PI/180);
    const value=[a*(1-u)+b*v+(m?0:u),b*(1-u)-a*v+(m?0:v)];
    cache.set(m,value);return value;
  }
  let work=0;
  for(const [nm,w] of spectrum)for(const [sx,sy] of points){
    if(!w)continue;
    const l=nm*.001,step=l/(NA*period),span=Math.sqrt(1-sy*sy),share=w/weight/points.length;
    const real=new Float64Array(n),imag=new Float64Array(n);
    for(let m=Math.ceil((-span-sx)/step);m<=Math.floor((span-sx)/step);m++){
      labCheck((work+=n)<=1.2e7);
      const x=sx+m*step,R=x*x+sy*sy,[a,b]=coefficient(m);
      const aberr=twopi*(z4*(6*R*R-6*R+1)+z3*x*(3*R-2))-Math.PI*focus*NA**2*R/l;
      pupil.set(m,(pupil.get(m)||0)+share*(a*a+b*b));
      for(let i=0;i<n;i++){
        const phi=twopi*m*i/(n-1)+aberr,c=Math.cos(phi),s=Math.sin(phi);
        real[i]+=a*c-b*s;imag[i]+=a*s+b*c;
      }
    }
    rows.forEach((r,i)=>r.I+=share*(real[i]**2+imag[i]**2));
  }
  const orders=[...pupil].sort((a,b)=>a[0]-b[0]).map(([m,power])=>({m,power}));
  return {rows,orders,period,cuts};
}
let lastAbbe=null;
lithoLab({
 name:'abbe',title:'Оптика Аббе|Abbe optics|阿贝成像',
 hint:'Период P, две щели шириной w с расстоянием между центрами d или сечение A по жёлтой линии. Координата от левого края. b и φ — амплитуда и фаза фона. Сферическая аберрация и кома в волнах. Спектр по строкам, длина в нм и вес.|Pitch P, slit width w, centre spacing d or A at yellow section. X from left edge. Background amplitude b and phase φ. Spherical aberration and coma in waves. Spectrum rows in nm and weight.|周期 P，双缝宽 w，间距 d，或黄色截线上的 A 层。左端为原点。背景振幅 b、相位 φ。球差和彗差以波长为单位。每行输入波长 nm 和权重。',
 fields:[['mode','Маска|Mask|掩模',[['pair','Щели|Slits|双缝'],['layout','A · Y']]],['P','P, µm',2,.02,30],['w','w, µm',.25,.001,10],['d','d, µm',.55,.002,20],['NA','NA',.75,.05,1],['source','Источник|Source|光源',[['axis','Ось|Axis|轴上'],['disk','Диск|Disk|圆盘'],['ring','Кольцо|Ring|圆环'],['dipole','Диполь|Dipole|偶极']]],['sigma','σ',.5,0,1],['focus','Δz, µm',0,-10,10],['z4','Z₄⁰',0,-2,2],['z3','Z₃¹',0,-2,2],['leak','b',0,0,1],['phase','φ, °',180,-360,360],['data','λ · w','365 1']],file:'data',
 run(p){
   let {P,w,d}=p,cuts;
   if(p.mode==='layout'){
     const m=maskState,[a,,b]=m.box;P=b-a;
     cuts=maskCuts(maskBoolean(m.layers.get(m.layer),maskRect(m.box),0),m.y).map(q=>q.map(x=>x-a));
   }else{
     labCheck(w<=d&&d+w<=P);cuts=[-1,1].map(k=>[(P+k*d-w)/2,(P+k*d+w)/2]);
   }
   const result=lithoImage({...p,period:P,cuts,spectrum:labNumericLines(p.data,2)});
   lastAbbe={...result,input:{...p}};return result;
 },
 view(r){const a=r.rows.map(q=>q.I),lo=Math.min(...a),hi=Math.max(...a);
   return labMetrics({'P, µm':r.period,'Imax':hi,'Imin':lo,'C':hi?(hi-lo)/(hi+lo):0,'m':r.orders.map(q=>q.m).join(' ')})+
   trProfile(r.rows,['I'],'I/I₀')+(r.orders.length>1?depCurve(r.orders,'m',['power'],'m','|A|²'):labMetrics({'|A₀|²':r.orders[0]?.power}))}
});
