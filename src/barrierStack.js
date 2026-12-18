'use strict';
const ncPlus=([a,b],[c,d])=>[a+c,b+d],ncMinus=([a,b],[c,d])=>[a-c,b-d];
const ncMul=([a,b],[c,d])=>[a*c-b*d,a*d+b*c],ncScale=([a,b],x)=>[a*x,b*x];
const ncAbs=([a,b])=>a*a+b*b;
const ncDiv=([a,b],[c,d])=>[(a*c+b*d)/(c*c+d*d),(b*c-a*d)/(c*c+d*d)];
const ncPhase=([a,b],x)=>ncScale([Math.cos(a*x),Math.sin(a*x)],Math.exp(-b*x));
const ncOne=[1,0],ncZero=[0,0];
// Compose a single interface with the loaded section to its right. No growing exponential.
function ncStep(left,right,p,r,t){
 const bare=ncDiv(ncMinus(left,right),ncPlus(left,right)),back=ncMul(r,ncMul(p,p));
 const den=ncPlus(ncOne,ncMul(bare,back));
 return {r:ncDiv(ncPlus(bare,back),den),t:ncDiv(ncMul(ncPlus(ncOne,bare),ncMul(p,t)),den)};
}
nanoLab({name:'barrierStack',title:'Туннелирование|Tunneling|隧穿',
 hint:'По строкам ширина (нм), потенциал (эВ), масса в m₀. Падение напряжения по центрам слоёв. Спектр при V, ток Ландауэра одного спин-вырожденного канала до Vmax. Ширина пика по половине максимума. Уточняйте сетку для узких резонансов.|Rows give width (nm), potential (eV), mass in m₀. Bias sampled at layer centers. Spectrum at V and spin-degenerate single-channel Landauer current up to Vmax. Peak widths at half maximum. Refine grid for narrow resonances.|每行给出宽度 (nm)、势能 (eV)、质量 (m₀)。电压按层中心取样。在 V 下计算透射谱，至 Vmax 计算自旋简并单通道电流。峰宽为半高全宽。窄共振需细化网格。',
 fields:[phTemp,['ml','mL',.067,.01,2],['mr','mR',.067,.01,2],['E','E, eV',.1,.0001,3],['top','Emax, eV',.5,.02,3],['EF','EF, eV',.09,.001,1],['V','V, V',0,0,2],['max','Vmax, V',.5,.001,2],['n','N',[['800','800'],['2400','2400'],['4800','4800']]],['data','nm, eV, m','2 .3 .092\n5 0 .067\n2 .3 .092']],file:'data',
 run({T,ml,mr,E,top,EF,V,max,n,data}){
  const layers=labNumericLines(data,3),L=trSum(layers.map(v=>v[0])),vt=trKB*T;
  labCheck(layers.length&&layers.length<=16&&layers.every(([d,v,m])=>d>0&&d<=1e3&&Math.abs(v)<=5&&m>=.005&&m<=5));
  function solve(e,v,details=false){
   let x=0,action=0,inside=false;
   const turns=[],Y=[[Math.sqrt(e/(nqK*ml)),0]],P=[];
   for(const [d,u,m] of layers){
    const z=e-u+v*(x+d/2)/L,q=Math.sqrt(Math.max(1e-16,Math.abs(z))*m/nqK),k=z<0?[0,q]:[q,0];
    if((z<0)!==inside){turns.push(x);inside=!inside}
    action+=k[1]*d;x+=d;
    Y.push(ncScale(k,1/m));P.push(ncPhase(k,d));
   }
   if(inside)turns.push(L);
   Y.push([Math.sqrt((e+v)/(nqK*mr)),0]);P.push(ncOne);
   function scatter(y,p){
    let s={r:ncZero,t:ncOne};
    for(let j=y.length-2;j>=0;j--)s=ncStep(y[j],y[j+1],p[j],s.r,s.t);
    return s;
   }
   const s=scatter(Y,P),ratio=Y.at(-1)[0]/Y[0][0],R=ncAbs(s.r),T=ncAbs(s.t)*ratio;
   const out={E:e,T,R,WKB:Math.exp(-2*action),balance:R+T-1};
   if(details){
    const back=scatter(Y.slice().reverse(),[...P.slice(0,-1).reverse(),ncOne]);
    out.turns=turns;out.ratio=ratio;
    out.S=[[s.r,ncScale(back.t,1/Math.sqrt(ratio))],[ncScale(s.t,Math.sqrt(ratio)),back.r]];
   }
   return out;
  }
  const rows=trGrid(+n,i=>solve(top*(i+.5)/n,V)),peaks=[];
  for(let i=1;i<rows.length-1;i++){
   const q=rows[i];
   if(q.T<.01||q.T<=rows[i-1].T||q.T<rows[i+1].T)continue;
   let a=i,b=i;
   while(a&&rows[a].T>q.T/2)a--;
   while(b<rows.length-1&&rows[b].T>q.T/2)b++;
   const mid=(p,t)=>p.E+(t.E-p.E)*(q.T/2-p.T)/(t.T-p.T);
   peaks.push({E:q.E,T:q.T,width:rows[a].T>q.T/2||rows[b].T>q.T/2?null:mid(rows[b],rows[b-1])-mid(rows[a],rows[a+1])});
  }
  const f=e=>1/(1+Math.exp((e-EF)/vt)),h=(EF+18*vt)/n;
  const iv=trGrid(51,i=>{
   const v=max*i/50;
   let I=0;
   for(let j=0;j<n;j++){const e=(j+.5)*h;I+=solve(e,v).T*(f(e)-f(e+v))}
   return {v,I:I*nqG*h};
  });
  iv.forEach((q,i)=>q.g=i?(q.I-iv[i-1].I)*50/max:null);
  return {rows,peaks,iv,point:solve(E,V,true),ndr:iv.filter(q=>q.g<0).map(q=>q.v)};
 },
 view(r){const q=r.point;return labMetrics({T:q.T,R:q.R,WKB:q.WKB,'R+T−1':q.balance,'x*, nm':q.turns.join(', ')||'—','NDR, V':r.ndr[0]??null})+
 r.peaks.slice(0,8).map(v=>labMetrics({'E, eV':v.E,T:v.T,'FWHM, eV':v.width})).join('')+
 depCurve(r.rows,'E',['T','R','WKB'],'eV','1',r.input.E)+depCurve(r.iv,'v',['I'],'V','A')+depCurve(r.iv.slice(1),'v',['g'],'V','S')}
});
