'use strict';
// Right endpoints for the empirical plot. Parametric likelihood uses both endpoints.
const qualStats=(()=>{
 const ok=labCheck,k=8.617333262e-5,grid=(n,f)=>Array.from({length:n},(_,i)=>f(i));
 const sum=a=>a.reduce((s,v)=>s+v,0),mean=a=>sum(a)/a.length;
 const H10=-Math.log(.9);
 function empirical(samples){
  const events=samples.slice().sort((a,b)=>a.time-b.time);
  let S=1,primary=0,other=0;
  const rows=[{time:0,S,primary,other,risk:events.length,censored:0}];
  for(let i=0;i<events.length;){
   const time=events[i].time,risk=events.length-i;
   let d=0,b=0,censored=0;
   while(i<events.length&&events[i].time===time){
    const type=events[i++].type;
    if(type==='primary')d++;else if(type==='other')b++;else censored++;
   }
   primary+=S*d/risk;other+=S*b/risk;S*=1-(d+b)/risk;
   rows.push({time,S,primary,other,risk,censored});
  }
  return rows;
 }
 function minimum(f,lo,hi){
  for(let i=0;i<31;i++){
   const a=lo+(hi-lo)/3,b=hi-(hi-lo)/3;
   if(f(a)<=f(b))hi=b;else lo=a;
  }
  return (lo+hi)/2;
 }
 // Weibull B10 or lognormal median. A competing event censors the primary lifetime.
 function estimate(samples,lognormal=false){
  const obs=samples.map(s=>({l:s.lower?Math.log(s.lower):-Infinity,u:s.time?Math.log(s.time):-Infinity,event:s.type==='primary'}));
  const failures=obs.filter(a=>a.event),n=failures.length;
  const through=Math.min(...samples.map(a=>a.time));
  const noEvent=n===0?{through,lowerSurvival:.05**(1/samples.length)}:null;
  if(n<2||new Set(failures.map(a=>a.u)).size<2)return {n,noEvent,point:null,low:null,high:null};
  const center=mean(failures.map(a=>a.u));
  const ll=(a,b)=>{
   const shape=Math.exp(b);
   const logS=t=>t===-Infinity?0:lognormal?lifeLogQ((t-a)/shape):-H10*Math.exp(shape*(t-a));
   let result=0;
   for(const o of obs){
    const upper=logS(o.u);
    if(!o.event){result-=upper;continue}
    if(o.l===o.u){
     const x=o.u-a;
     result-=lognormal?-.5*(x/shape)**2-b-o.u-.5*Math.log(2*Math.PI):
      b+Math.log(H10)+shape*x-o.u+upper;
    }else{
     const lower=logS(o.l);
     result-=lower+Math.log(-Math.expm1(upper-lower));
    }
   }
   return Number.isFinite(result)?result:Infinity;
  };
  const bAt=a=>minimum(b=>ll(a,b),-3.5,4),cost=a=>ll(a,bAt(a));
  const a=minimum(cost,center-16,center+8),b=bAt(a),best=ll(a,b);
  if(!Number.isFinite(best)||b< -3.49||b>3.99)return {n,point:null,low:null,high:null};
  function bound(dir){
   let far=a+dir*16,near=a;
   if(cost(far)-best<1.920729)return null;
   for(let j=0;j<28;j++){
    const mid=(near+far)/2;
    if(cost(mid)-best>1.920729)far=mid;else near=mid;
   }
   return Math.exp(near);
  }
  const shape=Math.exp(b);
  return {n,point:Math.exp(a),shape,eta:Math.exp(lognormal?a:a-Math.log(H10)/shape),
    low:bound(-1),high:bound(1),distribution:lognormal?'lognormal':'weibull'};
 }
 function fitStress(series){
  ok(series.length>=2&&series.every(a=>a.T>0&&a.time>0&&Number.isFinite(a.T+a.time)));
  const x=series.map(a=>1/(k*a.T)),y=series.map(a=>Math.log(a.time));
  const u=mean(x),v=mean(y),den=sum(x.map(a=>(a-u)**2));ok(den>0);
  const Ea=sum(x.map((a,j)=>(a-u)*(y[j]-v)))/den;
  return {Ea,intercept:v-Ea*u,residual:Math.max(...x.map((a,j)=>Math.abs(y[j]-v-Ea*(a-u))))};
 }
 const acceleration=(T,ref,Ea)=>Math.exp(Ea/k*(1/ref-1/T));
 function planning(p){
  const n=Math.ceil(Math.log(.05)/Math.log1p(-p.precision));
  const duration=p.mission/acceleration(p.T,p.useT,p.Ea);
  const shifts=Math.ceil(n/p.slots),hours=shifts*duration;
  return {n,duration,shifts,hours,feasible:hours<=p.budget&&p.T<=p.maxT&&p.useT<=p.maxT};
 }
 function project(fit,p,elapsed){
  const arrhenius=acceleration(p.T,p.useT,p.Ea);
  const power=(p.T/p.useT)**p.exponent;
  const outside=Math.max(p.T,p.useT,elapsed.peak,elapsed.calibrationPeak||0)>p.maxT;
  const equivalent=elapsed.equivalent;
  const exposure=equivalent?p.mission*elapsed.service/equivalent:0;
  let risk=null;
  if(!outside&&fit.point!==null&&equivalent>0){
   risk=fit.distribution==='lognormal'?-Math.expm1(lifeLogQ(Math.log(exposure/fit.eta)/fit.shape)):
    -Math.expm1(-((exposure/fit.eta)**fit.shape));
  }
  return {arrhenius,power,equivalent,exposure,risk,outside};
 }
 function observations(text){
  const lines=text.trim().split(/\r?\n/);ok(lines.shift()==='id,lot,lower,upper,type'&&lines.length>0&&lines.length<=1000);
  const seen=new Set();
  return lines.map(line=>{
   const [id,lot,l,h,type,...rest]=line.trim().split(',');
   ok(!rest.length&&[id,lot].every(v=>/^[\p{L}\p{N}_][\p{L}\p{N}_./-]{0,80}$/u.test(v))&&
      !seen.has(id)&&l?.trim()&&h?.trim()&&+l>=0&&+h>0&&+h>=+l&&+h<=1e15&&
      ['primary','other','censored'].includes(type)&&(!['other','censored'].includes(type)||+l===+h));
   seen.add(id);return {id,lot,lower:+l,time:+h,type};
  });
 }
 return {grid,sum,mean,empirical,estimate,fitStress,acceleration,planning,project,observations};
})();
