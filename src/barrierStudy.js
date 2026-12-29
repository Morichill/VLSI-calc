'use strict';

function barrierRequire(ok,key){
 if(!ok)throw new RangeError(key);
}
function barrierNumber(x,lo,hi,key){
 barrierRequire(Number.isFinite(x)&&x>=lo&&x<=hi,key);
 return x;
}
function barrierList(list,min,max,key){
 barrierRequire(Array.isArray(list)&&list.length>=min&&list.length<=max,key);
 return list;
}
function barrierLine(points){
 const mean=f=>trSum(points.map(([x,y])=>f(x,y)))/points.length;
 const x0=mean(x=>x),y0=mean((x,y)=>y);
 const slope=mean((x,y)=>(x-x0)*(y-y0))/mean(x=>(x-x0)**2);
 const intercept=y0-slope*x0;
 const rmse=Math.sqrt(mean((x,y)=>(y-intercept-slope*x)**2));
 barrierRequire(Number.isFinite(rmse),'regression');
 return {slope,intercept,rmse};
}
function barrierPrefactor(p){
 return barrierNumber(p.areaCm2,1e-12,100,'areaCm2')*
  barrierNumber(p.richardsonAcm2K2,.001,10000,'richardsonAcm2K2');
}
function cheungSeries(p){
 const prefactor=barrierPrefactor(p);
 const rows=barrierList(p.series,1,32,'series').map((s,i)=>{
  const path='series['+i+']';
  const temperatureK=barrierNumber(s?.temperatureK,20,1500,path+'.temperatureK');
  const vt=trKB*temperatureK,scale=prefactor*temperatureK**2;
  const points=barrierList(s.iv,5,256,path+'.iv');
  const derivatives=[];
  for(const [j,point] of points.entries()){
   const key=path+'.iv['+j+']';
   barrierList(point,2,2,key);
   const I=barrierNumber(point[0],1e-20,100,key+'.I'),V=barrierNumber(point[1],0,100,key+'.V');
   if(!j)continue;
   const [lastI,lastV]=points[j-1];
   barrierRequire(I>lastI&&V>lastV,key+' increasing I,V');
   // The logarithmic mean makes the secant exact for V = c + n Vt ln I + Rs I.
   const step=Math.log1p((I-lastI)/lastI);
   derivatives.push([(I-lastI)/step,(V-lastV)/step]);
  }
  const derivative=barrierLine(derivatives),ideality=derivative.intercept/vt;
  const H=barrierLine(points.map(([I,V])=>[I,V-ideality*vt*Math.log(I/scale)]));
  const barrierEv=H.intercept/ideality;
  barrierRequire(ideality>0&&derivative.slope>=-1e-7&&H.slope>=-1e-7&&barrierEv>0&&barrierEv<10,path+' Cheung');
  const saturationA=scale*Math.exp(-barrierEv/vt);
  barrierRequire(saturationA>0&&points[0][0]>=100*saturationA,path+' I < 100 Is');
  const publishedEv=p.reference==='Ni-SiC-Si'?({286:.67,448:.73}[temperatureK]??null):null;
  return {temperatureK,barrierEv,ideality,rsSlopeOhm:Math.max(0,derivative.slope),rsHOhm:Math.max(0,H.slope),
   saturationA,derivativeRmseV:derivative.rmse,hRmseV:H.rmse,publishedEv,
   deltaMeV:publishedEv==null?null:1000*(barrierEv-publishedEv)};
 }).sort((a,b)=>a.temperatureK-b.temperatureK);
 barrierRequire(new Set(rows.map(r=>r.temperatureK)).size===rows.length,'temperatureK duplicate');
 let gaussian=null;
 if(rows.length>=3){
  const fit=barrierLine(rows.map(r=>[.5/(trKB*r.temperatureK),r.barrierEv]));
  if(fit.slope<=0)gaussian={meanEv:fit.intercept,sigmaEv:Math.sqrt(-fit.slope),rmseEv:fit.rmse};
 }
 return {rows,gaussian};
}

function annealBarriers(p){
 const T=barrierNumber(p.temperatureK,20,1500,'temperatureK'),scale=barrierPrefactor(p)*T*T;
 const rows=barrierList(p.annealC_IsA,1,256,'annealC_IsA').map((point,i)=>{
  const key='annealC_IsA['+i+']';
  barrierList(point,2,2,key);
  const annealC=barrierNumber(point[0],0,1500,key+'.annealC');
  const saturationA=barrierNumber(point[1],1e-30,100,key+'.Is');
  const barrierEv=trKB*T*Math.log(scale/saturationA);
  barrierRequire(barrierEv>0,key+'.Is');
  // Ni/n-Si (111), 7 s. No interpolation between published process windows.
  let low=null,high=null;
  if(p.reference==='Ni-Si-111-7s'){
   low=high=({200:.66,250:.60,300:.59})[annealC]??null;
   if(annealC>=350&&annealC<=550){low=.62;high=.64}
  }
  const deltaMeV=low===null?null:1000*(barrierEv-Math.min(high,Math.max(low,barrierEv)));
  return {annealC,saturationA,barrierEv,low,high,deltaMeV};
 });
 return {rows};
}

function barrierWell(p){
 const step=barrierNumber(p.monolayerNm,.05,1,'monolayerNm');
 const field=barrierNumber(p.fieldKVcm,-100,100,'fieldKVcm');
 const layers=barrierList(p.layers,3,32,'layers');
 let count=0;
 layers.forEach((s,i)=>{
  const key='layers['+i+']';
  barrierRequire(Number.isInteger(s?.ml)&&s.ml>=1,key+'.ml');
  count+=s.ml;
  barrierNumber(s.mass,.005,3,key+'.mass');
  barrierNumber(s.edgeMeV,-3000,3000,key+'.edgeMeV');
 });
 barrierRequire(count>=6&&count<=512,'monolayers');
 function solve(sub){
  const h=step/sub,rows=[],mass=[];
  for(const s of layers)for(let j=0;j<s.ml*sub;j++){
   const zNm=(rows.length+.5)*h;
   rows.push({zNm,edgeMeV:s.edgeMeV-.1*field*zNm});
   mass.push(s.mass);
  }
  const ceiling=Math.min(layers[0].edgeMeV,layers.at(-1).edgeMeV-.1*field*step*count);
  const levels=nqModes(rows.map(r=>r.edgeMeV/1000),mass,h,4,false,ceiling/1000).map(m=>1000*m.E);
  return {rows,levels};
 }
 const coarse=solve(2),fine=solve(4);
 const levelsMeV=fine.levels;
 const shiftMeV=levelsMeV.map((e,i)=>coarse.levels[i]==null?null:e-coarse.levels[i]);
 return {rows:fine.rows,levelsMeV,shiftMeV,widthNm:step*count,
  gapMeV:levelsMeV.length<2?null:levelsMeV[1]-levelsMeV[0]};
}

function barrierScreening(p){
 const T=barrierNumber(p.temperatureK,.1,100,'temperatureK');
 const eps=8.8541878128e-14*barrierNumber(p.epsilonR,1,100,'epsilonR');
 const N=barrierNumber(p.acceptorsCm3,1e10,1e21,'acceptorsCm3');
 const K=barrierNumber(p.compensation,0,.1,'compensation');
 const potentials=barrierList(p.potentialV,1,256,'potentialV');
 const measured=p.measuredNfCm2;
 if(measured!==undefined)barrierList(measured,potentials.length,potentials.length,'measuredNfCm2');
 const rows=potentials.map((v,i)=>{
  const key='potentialV['+i+']';
  barrierNumber(v,-10,10,key);
  barrierRequire(Math.abs(v)>=10*trKB*T,key+' abs(qV) < 10 kT');
  const factor=1-Math.sign(v)*K,spaceChargeCm3=N*factor;
  const widthCm=Math.sqrt(2*eps*Math.abs(v)/(1.602176634e-19*spaceChargeCm3));
  const capacitanceNfCm2=1e9*eps/widthCm;
  const observed=measured===undefined?null:barrierNumber(measured[i],1e-12,1e9,'measuredNfCm2['+i+']');
  const inferredCm3=observed===null?null:N*(observed/capacitanceNfCm2)**2;
  return {potentialV:v,spaceChargeCm3,widthNm:widthCm*1e7,capacitanceNfCm2,observed,inferredCm3};
 }).sort((a,b)=>a.potentialV-b.potentialV);
 return {rows};
}

function barrierPatches(p){
 const vt=trKB*barrierNumber(p.temperatureK,50,1500,'temperatureK');
 const base=barrierNumber(p.baseEv,.001,5,'baseEv'),patch=barrierNumber(p.patchEv,.001,5,'patchEv');
 const rows=barrierList(p.damagedFraction,1,256,'damagedFraction').map((f,i)=>{
  barrierNumber(f,0,1,'damagedFraction['+i+']');
  // Log sum of the two parallel currents. Endpoints also work for deep barriers.
  const a=Math.log1p(-f)-base/vt,b=Math.log(f)-patch/vt,top=Math.max(a,b);
  const logCurrent=top+Math.log(Math.exp(a-top)+Math.exp(b-top));
  return {fraction:f,barrierEv:-vt*logCurrent,patchCurrentFraction:Math.exp(b-logCurrent),
   log10CurrentRatio:(logCurrent+base/vt)/Math.LN10};
 }).sort((a,b)=>a.fraction-b.fraction);
 return {rows};
}

function solveBarrierStudy(raw){
 barrierRequire(typeof raw==='string'&&raw.length<=48000,'size');
 let p;
 try{p=JSON.parse(raw)}catch{throw new RangeError('JSON')}
 if(p?.format==='VLSI.barrier-result/1')p=p.conditions;
 if(p?.format==='VLSI.barrier-examples/1')p=p.examples?.[0];
 barrierRequire(p?.format==='VLSI.barrier-study/1','format');
 const methods={cheung:cheungSeries,anneal:annealBarriers,well:barrierWell,screening:barrierScreening,patches:barrierPatches};
 barrierRequire(typeof p.method==='string'&&Object.hasOwn(methods,p.method),'method');
 barrierRequire(['synthetic','model','measured'].includes(p.source),'source');
 if(p.reference!==undefined)barrierRequire(p.reference===({cheung:'Ni-SiC-Si',anneal:'Ni-Si-111-7s'})[p.method],'reference');
 if(p.source==='measured')barrierRequire(p.method==='cheung'||p.method==='anneal'||
  (p.method==='screening'&&p.measuredNfCm2!==undefined),'source');
 return {format:'VLSI.barrier-result/1',conditions:p,...methods[p.method](p)};
}
