'use strict';
strings.transport='Перенос|Transport|输运';
$('transport').onclick=()=>labSheet(fickSheet);
function transportMenu(target){
  labMenu(target,{fickLab:fickSheet,variableDLab:variableDSheet,mutualLab:mutualSheet,pairFlowLab:pairFlowSheet,ivBalanceLab:ivBalanceSheet,tedLab:tedSheet,clustersLab:clustersSheet,activateLab:activateSheet,segregationLab:segregationSheet,fastPathsLab:fastPathsSheet,furnaceLab:furnaceSheet,annealSeriesLab:annealSeriesSheet,ambientLab:ambientSheet,dealLab:dealSheet,massoudLab:massoudSheet,locosLab:locosSheet,rtaLab:rtaSheet,laserMeltLab:laserMeltSheet,homoLab:homoSheet,heteroLab:heteroSheet,regrowLab:regrowSheet,mbeLab:{...coatingSheets.mbeLab,coating:false,transport:true},epiCvdLab:{...coatingSheets.epiCvdLab,coating:false,transport:true},carbonizeLab:{...coatingSheets.carbonizeLab,coating:false,transport:true}});
}
const trKB=8.617333262e-5;
const trGrid=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
const trSum=a=>a.reduce((s,v)=>s+v,0);
const trProfile=(rows,keys,label='C, cm⁻³',mark)=>labPlot(rows,'x',keys.map(k=>Array.isArray(k)?k:[k,k]),'x, µm',label,mark);
const trDose=(a,h)=>trSum(a)*h*1e-4;
const trSpace=n=>trGrid(n,i=>(i+.5)/n);
const trAt=(base,E,T)=>base*Math.exp(-E/(trKB*T));
const trErfc=x=>2*tiltCDF(-x*Math.SQRT2);
const trGauss=(x,m,s)=>Math.exp(-.5*((x-m)/s)**2);
// Cell-centred finite volumes, x in µm. The face flux is u_i*C_i - v_i*C_(i+1).
// Directed conductances also cover an equilibrium concentration jump at one face.
function trAdvance(c,h,dt,u,v=u,left=null,right=null){
  const n=c.length,a=Array(n).fill(0),b=Array(n).fill(1),d=Array(n).fill(0),y=c.slice(),k=dt/h;
  for(let i=0;i<n-1;i++){
    const p=k*(typeof u==='number'?u:u[i]),q=k*(typeof v==='number'?v:v[i]);
    b[i]+=p;d[i]=-q;a[i+1]=-p;b[i+1]+=q;
  }
  for(const [i,bc] of [[0,left],[n-1,right]])if(bc){b[i]+=k*bc[0];y[i]+=k*bc[1]}
  for(let i=1;i<n;i++){
    const r=a[i]/b[i-1];b[i]-=r*d[i-1];y[i]-=r*y[i-1];
  }
  y[n-1]/=b[n-1];
  for(let i=n-2;i>=0;i--)y[i]=(y[i]-d[i]*y[i+1])/b[i];
  return y;
}
function trJunction(x,c,level){
  for(let i=c.length-1;i>0;i--)if(c[i]<level&&c[i-1]>=level)
    return x[i-1]+(x[i]-x[i-1])*(level-c[i-1])/(c[i]-c[i-1]);
  return null;
}
