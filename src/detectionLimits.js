'use strict';

function solveDetectionLimits(raw){
 if(typeof raw!=='string'||raw.length>48000)throw new RangeError('size');
 let p;
 try{p=JSON.parse(raw)}catch{throw new RangeError('JSON')}
 if(p?.format==='VLSI.detection-limits-result/1')p=p.conditions;
 if(p?.format!=='VLSI.detection-limits/1')throw new RangeError('format');
 const number=(v,min,max,key)=>{
  if(!Number.isFinite(v)||v<min||v>max)throw new RangeError(key);
  return v===0?0:v;
 };
 if(!Array.isArray(p.channels)||!p.channels.length||p.channels.length>12)throw new RangeError('channels');
 const channels=p.channels.map((channel,i)=>{
  const key='channels.'+i;
  if(typeof channel?.id!=='string'||!/^[A-Za-z0-9_-]{1,32}$/.test(channel.id))throw new RangeError(key+'.id');
  if(typeof channel.unit!=='string'||!/^[\p{L}\p{N}][\p{L}\p{N} .·/^_-]{0,19}$/u.test(channel.unit))throw new RangeError(key+'.unit');
  const lower=number(channel.lower,-1e12,1e12,key+'.lower');
  const upper=number(channel.upper,lower,1e12,key+'.upper');
  if(upper===lower)throw new RangeError(key+'.upper');
  const sigma=number(channel.sigma,1e-12,1e12,key+'.sigma');
  if(!Array.isArray(channel.samples)||!channel.samples.length||channel.samples.length>256)throw new RangeError(key+'.samples');
  const samples=channel.samples.map((row,j)=>{
   const path=key+'.samples.'+j;
   if(!['exact','left','right'].includes(row?.censor))throw new RangeError(path+'.censor');
   return row.censor==='exact'?{censor:row.censor,value:number(row.value,lower,upper,path+'.value')}:{censor:row.censor};
  });
  return {id:channel.id,unit:channel.unit,lower,upper,sigma,samples};
 });
 if(new Set(channels.map(c=>c.id)).size!==channels.length)throw new RangeError('channels.id');
 const rows=[],summary=[];
 for(const {id,unit,lower,upper,sigma,samples} of channels){
  const counts={exact:0,left:0,right:0};
  for(const [i,row] of samples.entries()){
   counts[row.censor]++;
   rows.push({channel:id,unit,index:i+1,censor:row.censor,value:row.value??null,
    lower:row.censor==='left'?null:row.value??upper,upper:row.censor==='right'?null:row.value??lower});
  }
  // With a known scale the censored-normal log likelihood is concave in the mean.
  const score=mean=>samples.reduce((sum,row)=>{
   if(row.censor==='left')return sum-detectionMills((lower-mean)/sigma);
   if(row.censor==='right')return sum+detectionMills((mean-upper)/sigma);
   return sum+(row.value-mean)/sigma;
  },0);
  let mean=null;
  if(counts.exact||counts.left&&counts.right){
   // A conservative bracket also covers very imbalanced channels.
   let a=lower-64*sigma,b=upper+64*sigma;
   for(let i=0;i<100;i++){
    const midpoint=a+(b-a)/2;
    if(score(midpoint)>0)a=midpoint;
    else b=midpoint;
   }
   mean=a+(b-a)/2;
  }
  summary.push({id,unit,sigma,lower,upper,counts,mean});
 }
 return {format:'VLSI.detection-limits-result/1',method:'censored-normal-known-sigma/1',
  conditions:{format:p.format,channels},summary,rows};
}

function detectionMills(x){
 if(x<-3){
  const z=-x;
  let tail=0;
  for(let i=32;i>=1;i--)tail=i/(z+tail);
  return z+tail;
 }
 const density=Math.exp(-.5*x*x)/Math.sqrt(2*Math.PI);
 if(x>3)return density/(1-density/detectionMills(-x));
 let term=x,integral=x;
 for(let i=1;i<=38;i++){
  term*=(-.5*x*x/i)*(2*i-1)/(2*i+1);
  integral+=term;
 }
 return density/(.5+integral/Math.sqrt(2*Math.PI));
}
