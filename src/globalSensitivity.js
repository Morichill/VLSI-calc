'use strict';

function readGlobalSensitivity(raw){
 if(typeof raw!=='string'||raw.length>48000)throw Error('size');
 const p=JSON.parse(raw);
 if(p?.format!=='VLSI.global-sensitivity/1')throw Error('format');
 function field(value,min,max,key,integer=false){
  if(!Number.isFinite(value)||value<min||value>max||(integer&&!Number.isInteger(value)))throw Error(key);
  return value;
 }
 function id(value,key){
  if(typeof value!=='string'||!/^[a-zA-Z][a-zA-Z0-9_-]{0,24}$/.test(value))throw Error(key);
  return value;
 }
 function unit(value,key){
  if(typeof value!=='string'||!/^[\p{L}\p{N}][\p{L}\p{N} .·/^_-]{0,19}$/u.test(value))throw Error(key);
  return value;
 }
 const seed=field(p.seed,0,4294967295,'seed',true);
 const budget=field(p.budget,1,100000,'budget',true);
 const bootstrap=field(p.bootstrap,64,256,'bootstrap',true);
 if(!Array.isArray(p.inputs)||p.inputs.length<2||p.inputs.length>6)throw Error('inputs');
 const inputs=p.inputs.map((v,i)=>{
  const key='inputs.'+i,min=field(v?.min,-1e4,1e4,key+'.min');
  const max=field(v?.max,min,1e4,key+'.max');
  if(max-min<1e-8)throw Error(key+'.max');
  return {id:id(v.id,key+'.id'),unit:unit(v.unit,key+'.unit'),min,max};
 });
 if(new Set(inputs.map(v=>v.id)).size!==inputs.length)throw Error('inputs.id');
 const d=inputs.length,perRow=2+d+d*(d-1)/2;
 if(Math.floor(budget/perRow)<128)throw Error('budget');
 const modelId=id(p.model?.id,'model.id'),outputUnit=unit(p.model?.outputUnit,'model.outputUnit');
 const offset=field(p.model?.offset,-1e30,1e30,'model.offset');
 if(!Array.isArray(p.model?.terms)||!p.model.terms.length||p.model.terms.length>24)throw Error('model.terms');
 const terms=p.model.terms.map((v,i)=>{
  const key='model.terms.'+i;
  const coefficient=field(v?.coefficient,-1e9,1e9,key+'.coefficient');
  if(!Array.isArray(v.powers)||v.powers.length!==d)throw Error(key+'.powers');
  const powers=v.powers.map((x,j)=>field(x,0,4,key+'.powers.'+j,true));
  const degree=powers.reduce((a,b)=>a+b,0);
  if(degree<1||degree>6)throw Error(key+'.powers');
  return {coefficient,powers};
 });
 return {format:p.format,seed,budget,bootstrap,inputs,model:{id:modelId,outputUnit,offset,terms}};
}

function compilePolynomialResponse(formula){
 const terms=formula.map(term=>({coefficient:term.coefficient,
  active:term.powers.flatMap((power,i)=>power?[[i,power]]:[])}));
 return function response(x){
  let sum=0;
  for(const term of terms){
   let value=term.coefficient;
   for(const [i,power] of term.active)value*=x[i]**power;
   sum+=value;
  }
  return sum;
 };
}

function solveGlobalSensitivity(raw){
 const conditions=readGlobalSensitivity(raw),{seed,budget,bootstrap,inputs,model}=conditions;
 const d=inputs.length,pairs=[];
 for(let i=0;i<d;i++)for(let j=i+1;j<d;j++)pairs.push([i,j]);
 const perRow=2+d+pairs.length,n=Math.floor(budget/perRow),rng=rsRandom(seed);
 // The constant offset is stored separately so small variations survive export.
 const response=compilePolynomialResponse(model.terms);
 let anchor=0;
 const draw=()=>inputs.map(p=>p.min+(p.max-p.min)*rng());
 const aa=new Float64Array(n),bb=new Float64Array(n);
 const differential=Array.from({length:d+pairs.length},()=>new Float64Array(n));
 const total=Array.from({length:d},()=>new Float64Array(n));
 const rows=Array.from({length:n},(_,k)=>{
  const a=draw(),b=draw(),hybrid=a.slice(),base=response(a),other=response(b);
  if(!k)anchor=base;
  aa[k]=base-anchor;bb[k]=other-anchor;
  const row={sample:k+1,yA:aa[k],yB:bb[k]};
  const single=a.map((_,i)=>{
   row['a_'+inputs[i].id]=a[i];row['b_'+inputs[i].id]=b[i];
   hybrid[i]=b[i];
   const y=response(hybrid);
   hybrid[i]=a[i];
   differential[i][k]=y-base;
   total[i][k]=(y-base)**2;
   row['y_single_'+(i+1)]=y-anchor;
   return y;
  });
  pairs.forEach(([i,j],p)=>{
   hybrid[i]=b[i];hybrid[j]=b[j];
   const y=response(hybrid);
   hybrid[i]=a[i];hybrid[j]=a[j];
   differential[d+p][k]=(y-single[i])-(single[j]-base);
   row['y_pair_'+(p+1)]=y-anchor;
  });
  return row;
 });
 function estimate(indices){
  let pooledMean=0,pooledM2=0,meanB=0,size=0;
  const dv=new Float64Array(differential.length),cov=new Float64Array(differential.length),st=new Float64Array(d);
  const update=value=>{
   size++;
   const dx=value-pooledMean;pooledMean+=dx/size;pooledM2+=dx*(value-pooledMean);
  };
  for(let k=0;k<n;k++){
   const i=indices?indices[k]:k;
   update(aa[i]);update(bb[i]);
   const db=bb[i]-meanB;
   meanB+=db/(k+1);
   for(let j=0;j<differential.length;j++){
    const value=differential[j][i];
    dv[j]+=(value-dv[j])/(k+1);
    cov[j]+=db*(value-dv[j]);
   }
   for(let j=0;j<d;j++)st[j]+=total[j][i];
  }
  if(!(pooledM2>0))return null;
  const variance=pooledM2/(2*n-1);
  return {variance,indices:[...cov].map(v=>v/((n-1)*variance)).concat([...st].map(v=>v/(2*n*variance)))};
 }
 const fit=estimate();
 if(!fit)throw Error('constant response');
 const values=fit.indices.map(()=>[]),bootRng=rsRandom((seed^0x9e3779b9)>>>0),indices=new Int32Array(n);
 for(let b=0;b<bootstrap;b++){
  for(let i=0;i<n;i++)indices[i]=Math.floor(bootRng()*n);
  const r=estimate(indices);
  if(r)r.indices.forEach((v,i)=>values[i].push(v));
 }
 const accepted=values[0].length;
 if(accepted<bootstrap*.8)throw Error('insufficient bootstrap variation');
 const results=values.map((v,i)=>{
  v.sort((a,b)=>a-b);
  return {estimate:fit.indices[i],low:rsQuantile(v,.025),high:rsQuantile(v,.975)};
 });
 return {format:'VLSI.global-sensitivity-result/1',conditions,
  method:{id:'VLSI-Sobol-hybrid-covariance-Jansen/1',bootstrap:'paired-row-percentile',confidence:.95,accepted},
  units:{output:model.outputUnit,indices:'1',variance:model.outputUnit+'^2'},
  sampleLayout:{baseRows:n,evaluations:n*perRow,responseAnchor:anchor,outputOffset:model.offset,
   single:inputs.map(p=>p.id),pairs:pairs.map(pair=>pair.map(i=>inputs[i].id))},
  variance:fit.variance,main:inputs.map((p,i)=>({id:p.id,first:results[i],total:results[d+pairs.length+i]})),
  interactions:pairs.map(([i,j],p)=>({first:inputs[i].id,second:inputs[j].id,...results[d+p]})),rows};
}
