'use strict';

function readCalibrationTransfer(raw){
 if(typeof raw!=='string'||raw.length>48000)throw new RangeError('size');
 let p;
 try{p=JSON.parse(raw)}catch{throw new RangeError('JSON')}
 if(p?.format!=='VLSI.calibration-transfer/1')throw new RangeError('format');
 const requireField=(ok,key)=>{if(!ok)throw new RangeError(key)};
 const number=(v,min,max,key)=>{
  requireField(Number.isFinite(v)&&v>=min&&v<=max,key);
  return v;
 };
 const token=(v,pattern,key)=>{
  requireField(typeof v==='string'&&pattern.test(v),key);
  return v;
 };
 const id=(v,key)=>token(v,/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,31}$/,key);
 const unit=(v,key)=>token(v,/^[\p{L}\p{N}][\p{L}\p{N} .·/^_-]{0,19}$/u,key);
 const groupBy=p.groupBy;
 requireField(groupBy==='batch'||groupBy==='source','groupBy');
 const units={x:unit(p.units?.x,'units.x'),y:unit(p.units?.y,'units.y')};
 const errorScale=number(p.errorScale,1e-12,1e12,'errorScale');
 const maxRmse=number(p.maxRmse,0,1e12,'maxRmse');
 const specimenPartition=new Map(),groupPartition=new Map();
 function readRows(rows,min,split){
  requireField(Array.isArray(rows)&&rows.length>=min&&rows.length<=240,split);
  return rows.map((row,i)=>{
   const key=split+'.'+i;
   const sample=id(row?.sample,key+'.sample'),batch=id(row.batch,key+'.batch');
   const source=id(row.source,key+'.source'),mode=id(row.mode,key+'.mode');
   const x=number(row.x,-1e12,1e12,key+'.x'),y=number(row.y,-1e12,1e12,key+'.y');
   const group=groupBy==='batch'?batch:source;
   const partition=split+'/'+group;
   requireField(!specimenPartition.has(sample)||specimenPartition.get(sample)===partition,key+'.sample');
   requireField(!groupPartition.has(group)||groupPartition.get(group)===split,key+'.'+groupBy);
   specimenPartition.set(sample,partition);
   groupPartition.set(group,split);
   return {sample,batch,source,mode,x,y};
  });
 }
 const training=readRows(p.training,3,'training'),external=readRows(p.external,1,'external');
 const groups=new Set(training.map(row=>row[groupBy]));
 requireField(groups.size>=3&&groups.size<=32,'training.'+groupBy);
 return {format:p.format,groupBy,units,errorScale,maxRmse,training,external};
}

function solveCalibrationTransfer(raw){
 const conditions=readCalibrationTransfer(raw),{groupBy,training,external,errorScale,maxRmse,units}=conditions;
 const ids=rows=>[...new Set(rows.map(row=>row.sample))].sort();
 function counts(rows){
  const result=new Map();
  for(const row of rows)result.set(row.sample,(result.get(row.sample)??0)+1);
  return result;
 }
 function fit(rows,key){
  const weights=counts(rows);
  const min=Math.min(...rows.map(row=>row.x)),max=Math.max(...rows.map(row=>row.x)),span=max-min;
  if(weights.size<2||span<=1e-12*Math.max(1,Math.abs(min),Math.abs(max)))throw new RangeError(key);
  const data=rows.map(row=>({x:(row.x-min)/span,y:row.y,w:1/weights.get(row.sample)}));
  const sum=fn=>data.reduce((s,row)=>s+fn(row)*row.w,0);
  const xMean=sum(row=>row.x)/weights.size,yMean=sum(row=>row.y)/weights.size;
  const slopeScaled=sum(row=>(row.x-xMean)*(row.y-yMean))/sum(row=>(row.x-xMean)**2);
  return {xMin:min,xMax:max,xSpan:span,xMean,yMean,slopeScaled};
 }
 function predict(rows,model,split,fold){
  return rows.map(({sample,batch,source,mode,x,y})=>{
   const predicted=model.yMean+model.slopeScaled*((x-model.xMin)/model.xSpan-model.xMean);
   return {split,fold,sample,batch,source,mode,x,observed:y,predicted,residual:y-predicted,
    outsideTrainingRange:x<model.xMin||x>model.xMax};
  });
 }
 function metrics(rows){
  const weight=counts(rows);
  const mse=rows.reduce((s,row)=>s+row.residual**2/weight.get(row.sample),0)/weight.size;
  const rmse=Math.sqrt(mse);
  return {measurements:rows.length,samples:weight.size,rmse,normalisedRmse:rmse/errorScale,
   outsideMeasurements:rows.filter(row=>row.outsideTrainingRange).length,passes:rmse<=maxRmse};
 }
 const model=fit(training,'training.fit');
 const rows=predict(training,model,'training',null);
 const folds=[...new Set(training.map(row=>row[groupBy]))].sort().map(group=>{
  const fitRows=training.filter(row=>row[groupBy]!==group);
  const held=training.filter(row=>row[groupBy]===group);
  const model=fit(fitRows,'fold.'+group+'.fit');
  const predictions=predict(held,model,'holdout',group);
  rows.push(...predictions);
  return {group,trainingSamples:ids(fitRows),holdoutSamples:ids(held),model,...metrics(predictions)};
 });
 rows.push(...predict(external,model,'external',null));
 const summaries=['training','holdout','external'].flatMap(split=>{
  const scope=rows.filter(row=>row.split===split);
  const strata=new Map();
  for(const row of scope){
   const key=row.source+'/'+row.mode;
   if(!strata.has(key))strata.set(key,[]);
   strata.get(key).push(row);
  }
  return [{split,source:null,mode:null,...metrics(scope)},...[...strata.values()].map(group=>({
   split,source:group[0].source,mode:group[0].mode,...metrics(group)
  }))];
 });
 return {format:'VLSI.calibration-transfer-result/1',method:'sample-weighted-affine-group-holdout/1',
  conditions,units:{x:units.x,y:units.y,rmse:units.y,normalisedRmse:'1'},model,
  trainingSamples:ids(training),externalSamples:ids(external),folds,summaries,rows};
}
