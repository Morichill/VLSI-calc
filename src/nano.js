'use strict';
strings.nano='Наноэлектроника|Nanoelectronics|纳米电子学';
const nanoSheets=Object.create(null);
function nanoLab(sheet){nanoSheets[sheet.name+'Lab']={...sheet,nano:true}}
function nanoMenu(target){labMenu(target,nanoSheets)}
$('nano').onclick=()=>labSheet(nanoSheets.squareWellLab);
const nqK=.03809982116; // ħ²/(2 m₀) in eV nm²
const nqG=7.748091729e-5; // 2 q²/h in S
const nqDot=(a,b)=>trSum(a.map((v,i)=>v*b[i]));
const nqCount=['count','N',4,1,8];
// Cell-centred BenDaniel–Duke Hamiltonian. Harmonic face averages of 1/m
// enforce continuity of flux, with Dirichlet walls half a step from end cells.
function nqModes(V,m,h,count,vectors=true,cap=Infinity){
 const n=V.length,k=nqK/h**2;
 labCheck(Number.isInteger(count)&&count>0&&count<n);
 const a=trGrid(n+1,i=>i===0?2*k/m[0]:i===n?2*k/m[n-1]:2*k/(m[i-1]+m[i]));
 const d=V.map((v,i)=>v+a[i]+a[i+1]);
 function below(E){
  let piv=1,number=0;
  for(let i=0;i<n;i++){
   piv=d[i]-E-(i?a[i]*a[i]/piv:0);
   if(Math.abs(piv)<1e-22)piv=-1e-22;
   if(piv<0)number++;
  }
  return number;
 }
 const lower=Math.min(...V),upper=Math.min(cap,Math.max(...d)+2*Math.max(...a));
 const modes=[],num=upper<=lower?0:Math.min(count,below(upper));
 for(let j=0;j<num;j++){
  let l=lower,u=upper;
  for(let q=0;q<53;q++){
   const mid=(l+u)/2;
   if(below(mid)<=j)l=mid;else u=mid;
  }
  const E=(l+u)/2;
  if(!vectors){modes.push({E});continue}
  const shift=E+1e-10*Math.max(1,Math.abs(E));
  let y=trGrid(n,i=>Math.sin((j+1)*Math.PI*(i+.5)/n)+.023*Math.cos(1.3*i));
  for(let it=0;it<4;it++){
   y=phTri(a.slice(0,n).map(v=>-v),d.map(v=>v-shift),a.slice(1).map(v=>-v),y);
   for(const prev of modes){
    const dot=nqDot(prev.psi,y)*h;
    y=y.map((v,i)=>v-dot*prev.psi[i]);
   }
   const norm=Math.sqrt(nqDot(y,y)*h);
   y=y.map(v=>v/norm);
  }
  const residual=Math.max(...d.map((v,i)=>Math.abs((v-E)*y[i]-a[i]*(y[i-1]||0)-a[i+1]*(y[i+1]||0))));
  labCheck(residual<1e-6,phConvergence);
  modes.push({E,psi:y,residual});
 }
 return modes;
}
const nqIntegral=(rows,x,key)=>trSum(rows.slice(1).map((v,i)=>(v[x]-rows[i][x])*(v[key]+rows[i][key])/2));
