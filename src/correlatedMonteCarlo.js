'use strict';

function readCorrelatedMonteCarlo(raw){
 if(typeof raw!=='string'||raw.length>48000)throw Error('size');
 const p=JSON.parse(raw);
 if(p?.format!=='VLSI.correlated-monte-carlo/1')throw Error('format');
 function field(value,min,max,key,integer=false){
  if(!Number.isFinite(value)||value<min||value>max||(integer&&!Number.isInteger(value)))throw Error(key);
  return value;
 }
 const seed=field(p.seed,0,4294967295,'seed',true),samples=field(p.samples,32,12000,'samples',true);
 if(!Array.isArray(p.parameters)||p.parameters.length<2||p.parameters.length>8)throw Error('parameters');
 const parameters=p.parameters.map((row,i)=>{
  const key='parameters.'+i;
  if(typeof row?.id!=='string'||!/^[a-zA-Z][a-zA-Z0-9_-]{0,20}$/.test(row.id))throw Error(key+'.id');
  if(typeof row.unit!=='string'||!/^[\p{L}\p{N}][\p{L}\p{N} .·/^_-]{0,19}$/u.test(row.unit))throw Error(key+'.unit');
  if(!['normal','lognormal'].includes(row.distribution))throw Error(key+'.distribution');
  const mean=field(row.mean,row.distribution==='normal'?-1e50:1e-50,1e50,key+'.mean');
  return {id:row.id,unit:row.unit,distribution:row.distribution,mean};
 });
 if(new Set(parameters.map(row=>row.id)).size!==parameters.length)throw Error('parameters.id');
 const n=parameters.length;
 if(!Array.isArray(p.covariance)||p.covariance.length!==n)throw Error('covariance');
 const covariance=p.covariance.map((row,i)=>{
  if(!Array.isArray(row)||row.length!==n)throw Error('covariance.'+i);
  return row.map((v,j)=>field(v,i===j?0:-1e100,1e100,'covariance.'+i+'.'+j));
 });
 if(covariance.some((row,i)=>row.some((v,j)=>v!==covariance[j][i])))throw Error('covariance.symmetry');
 return {format:p.format,seed,samples,parameters,covariance};
}

function solveCorrelatedMonteCarlo(raw){
 const conditions=readCorrelatedMonteCarlo(raw),{seed,samples,parameters,covariance}=conditions;
 const n=parameters.length,sd=parameters.map((_,i)=>Math.sqrt(covariance[i][i]));
 const isLog=parameters.map(p=>p.distribution==='lognormal');
 const latentSd=parameters.map(({mean,id},i)=>{
  if(!isLog[i])return sd[i];
  const cv=sd[i]/mean;
  if(cv>10||(sd[i]>0&&cv<1e-12))throw Error('parameters.'+id+'.lognormal-spread');
  return Math.sqrt(Math.log1p(cv*cv));
 });
 function correlation(a,b,value,diagonal,error){
  if(diagonal)return 1;
  if(!a||!b){
   if(value!==0)throw Error(error);
   return 0;
  }
  const r=value/a/b;
  if(!Number.isFinite(r)||Math.abs(r)>1+1e-12)throw Error(error);
  return Math.max(-1,Math.min(1,r));
 }
 function symmetric(entry){
  const matrix=Array.from({length:n},()=>Array(n));
  for(let i=0;i<n;i++)for(let j=0;j<=i;j++)matrix[i][j]=matrix[j][i]=entry(i,j);
  return matrix;
 }
 const physical=symmetric((i,j)=>correlation(sd[i],sd[j],covariance[i][j],i===j,'covariance.psd'));
 correlationCholesky(physical,'covariance.psd');
 const latent=symmetric((i,j)=>{
  if(i===j)return 1;
  let c=covariance[i][j];
  if(isLog[i])c/=parameters[i].mean;
  if(isLog[j])c/=parameters[j].mean;
  if(isLog[i]&&isLog[j]){
   if(c<=-1)throw Error('covariance.latent');
   c=Math.log1p(c);
  }
  return correlation(latentSd[i],latentSd[j],c,false,'covariance.latent');
 });
 const L=correlationCholesky(latent,'covariance.latent');
 const random=rsRandom(seed),means=Array(n).fill(0),sums=Array.from({length:n},()=>Array(n).fill(0));
 const rows=Array.from({length:samples},(_,k)=>{
  const z=parameters.map(()=>rsNormal(random));
  const values=parameters.map(({mean},i)=>{
   const g=L[i].reduce((sum,v,j)=>sum+v*z[j],0),s=latentSd[i];
   return isLog[i]?mean*Math.exp(s*g-.5*s*s):mean+s*g;
  });
  const deltas=values.map((v,i)=>v-means[i]),factor=k/(k+1);
  for(let i=0;i<n;i++){
   means[i]+=deltas[i]/(k+1);
   for(let j=0;j<=i;j++)sums[i][j]+=factor*deltas[i]*deltas[j];
  }
  return {sample:k+1,...Object.fromEntries(parameters.map((p,i)=>['value_'+p.id,values[i]]))};
 });
 const achievedCovariance=symmetric((i,j)=>sums[i][j]/(samples-1));
 const achievedCorrelation=symmetric((i,j)=>{
  if(i===j)return sums[i][i]>0?1:null;
  const norm=Math.sqrt(sums[i][i])*Math.sqrt(sums[j][j]);
  return norm?Math.max(-1,Math.min(1,sums[i][j]/norm)):null;
 });
 const targetCorrelation=symmetric((i,j)=>sd[i]&&sd[j]?physical[i][j]:null);
 return {format:'VLSI.correlated-monte-carlo-result/1',conditions,
  generator:{id:'VLSI-LCG32-BoxMuller-normal-lognormal/1',seed,samples},
  axes:parameters.map(({id,unit})=>({id,unit,column:'value_'+id})),
  targetCorrelation,latentCorrelation:latent,achievedCorrelation,achievedCovariance,
  achievedMeans:means,rows};
}
