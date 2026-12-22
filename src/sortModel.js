'use strict';
// Forward models for the teaching instruments. Electrical signals in mV or scaled ADC units.
const sortModel=(()=>{
 const ok=labCheck,arr=(n,f)=>Array.from({length:n},(_,i)=>f(i));
 const sum=a=>a.reduce((s,x)=>s+x,0),mean=a=>a[0]+sum(a.map(x=>x-a[0]))/a.length;
 function vari(a){
  if(a.length<2)return 0;
  const u=mean(a);return sum(a.map(x=>(x-u)**2))/(a.length-1);
 }
 function random(seed){
  let x=seed>>>0;
  const u=()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return (x+.5)/4294967296};
  return ()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
 }
 // Fresnel amplitudes of air / transparent film / absorbing-free substrate.
 function psi(d,p){
  const n=[1,p.index,p.substrate],s=Math.sin(p.angle*Math.PI/180);
  const c=n.map(x=>Math.sqrt(1-(s/x)**2)),phase=4*Math.PI*n[1]*d*c[1]/p.lambda;
  function reflected(pol){
   const y=n.map((x,j)=>pol?x/c[j]:x*c[j]);
   const a=(y[0]-y[1])/(y[0]+y[1]),b=(y[1]-y[2])/(y[1]+y[2]),cross=2*a*b*Math.cos(phase);
   return (a*a+b*b+cross)/(1+(a*b)**2+cross);
  }
  return Math.atan(Math.sqrt(reflected(true)/reflected(false)))*180/Math.PI;
 }
 function transfer(g,i,p){
  const identity=x=>x;
  if(g===0)return [
   x=>psi(x,p),x=>100*((x-1)/(x+1))**2,x=>520.7+p.raman*x,
   x=>360/Math.PI*Math.asin(p.xray*Math.sqrt(8)/(2*x)),x=>x*p.magnification,
   x=>Math.hypot(x,p.floor),x=>Math.hypot(x*p.magnification,p.blur),
   x=>x/p.factor,x=>1000*(-Math.expm1(-x/p.factor)),x=>100*x/p.area
  ][i];
  if(g===1)return [
   x=>x*p.mA*Math.LN2/Math.PI,x=>p.mA*(2*x+p.sheet*p.spacing),identity,
   x=>p.cap/(1+Math.exp((p.sweep-x)/p.width)),x=>x*1.602176634e-19*p.area*1e12/2.5,
   x=>x*8.617333262e-2*p.T*Math.log(p.ratio),x=>x*1e-4*p.field*p.mA*p.sheet,
   x=>x*p.transimpedance*.001,x=>x*p.sweep*1000,x=>x*p.incident
  ][i];
  return identity;
 }
 function inverse(fn,lo,hi){
  let last=fn(lo);
  const right=fn(hi),dir=Math.sign(right-last);
  const message='Выберите монотонный интервал|Choose a monotone interval|请选择单调区间';
  ok(lo<hi&&dir&&Number.isFinite(last+right),message);
  for(let j=1;j<=128;j++){
   const y=fn(lo+(hi-lo)*j/128);ok((y-last)*dir>0,message);last=y;
  }
  return y=>{
   let a=lo,b=hi;
   if((y-fn(a))*dir< -1e-10||(y-fn(b))*dir>1e-10)return null;
   for(let j=0;j<52;j++){
    const m=(a+b)/2;
    if((fn(m)-y)*dir<0)a=m;else b=m;
   }
   return (a+b)/2;
  };
 }
 function ate(i,bad,p){
  const trace=[],n=16;
  const record=(drive,expected,response)=>trace.push({drive,expected,response,fail:expected!==response});
  const address=p.fault;
  let value;
  if(i===4||i===5){
   const mem=Array(n).fill(0);
   const write=(a,v)=>{
    mem[a]=bad&&i===4&&a===address?0:v;
    if(bad&&i===5&&a===address&&v===1)mem[(a+1)%n]^=1;
   };
   for(let j=0;j<n;j++)write(j,0);
   for(const [reverse,expect,bit] of [[false,0,1],[false,1,0],[true,0,1],[true,1,0],[false,0,null]]){
    for(let j=0;j<n;j++){
     const a=reverse?n-1-j:j;
     record(a,expect,mem[a]);if(bit!==null)write(a,bit);
    }
   }
   value=i===4?(trace.find(t=>t.fail)?.drive??-1):trace.filter(t=>t.fail).length;
  }else if(i===7||i===8){
   for(let j=0;j<256;j++){
    const expected=i===7?Math.floor(j/4):j;
    const raw=bad&&j>=address*8+32&&j<address*8+40?expected+3:expected;
    record(j,expected,raw);
   }
   value=i===7?Math.max(...trace.map(t=>Math.abs(t.response-t.expected))):
    +trace.every((t,j)=>!j||t.response>=trace[j-1].response);
  }else if(i===3){
   for(let j=0;j<n;j++)record(j,p.delay,p.delay+(bad&&j===address?p.extra:0));
   value=p.period-Math.max(...trace.map(t=>t.response));
  }else if(i===1){
   for(let j=0;j<n;j++)record(j,p.idle,p.idle+(bad&&j===address?p.leak:0));
   value=Math.max(...trace.map(t=>t.response));
  }else if(i===9){
   let reg=0x5a;
   for(let j=0;j<256;j++){
    reg=((reg<<1)&255)|(((reg>>7)^(reg>>5)^(reg>>4)^(reg>>3))&1);
    const bit=reg&1;record(j,bit,bit^(bad&&j%32===address?1:0));
   }
   value=trace.filter(t=>t.fail).length/trace.length;
  }else{
   for(let j=0;j<n;j++){
    const drive=1<<j,defect=bad&&j===address;
    record(drive,drive,defect?(i===6?drive|(1<<((j+1)%n)):0):drive);
   }
   value=trace.filter(t=>t.fail).length/(i===2?n:1);
  }
  return {value,trace};
 }
 const standards=[
  [[50,10],[1.6,.15],[100,25],[.543,.005],[150,15],[3,.4],[80,8],[1e14,1e13],[5e13,1e13],[3,.5]],
  [[100,10],[5,1],[2,.4],[.3,.05],[1e11,1e10],[1.5,.15],[800,100],[20,3],[.03,.005],[.35,.04]],
  [],arr(10,()=>[100,10]),
  [[50,5],[120,12],[.2,.05],[20,4],[12,3],[.5,.1],[1,.2],[3,.5],[12,2],[5,1]]
 ];
 function setup(g,p){
  const i=+p.mode,fn=transfer(g,i,p);
  const ateOK=g===2?ate(i,false,p):null,ateBad=g===2?ate(i,true,p):null;
  const [center,half]=g===2?[ateOK.value,Math.max(1e-6,Math.abs(ateOK.value-ateBad.value)*.25)]:standards[g][i];
  const target=p.custom==='yes'?p.target:center,tolerance=p.custom==='yes'?p.tolerance:half;
  const lo=target-4*tolerance,hi=target+4*tolerance;
  const span=Math.abs(fn(target+tolerance)-fn(target-tolerance))/2;
  ok(Number.isFinite(span)&&span>0);
  return {i,fn,lo,hi,target,tolerance,span,ateOK,ateBad,invert:g<2?inverse(fn,lo,hi):x=>x};
 }
 return {arr,sum,mean,vari,random,psi,transfer,inverse,ate,setup};
})();
