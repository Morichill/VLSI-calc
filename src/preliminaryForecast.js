'use strict';

const preliminaryForecastFormat='VLSI.preliminary-forecast/1';
const preliminaryForecastResult='VLSI.preliminary-forecast-result/1';
const preliminaryForecastBytes=192000;
const preliminaryForecastTrends=['increasing','decreasing','flat','peak','valley','mixed'];

function readPreliminaryForecast(raw){
 const schema=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const models=typeof module==='undefined'?lessonModels:require('./lessonModels');
 const {check,number,readReport,source}=schema;
 const input=readReport(raw,preliminaryForecastFormat,preliminaryForecastResult,preliminaryForecastBytes);
 function text(value,field){
  check(typeof value==='string'&&value.trim()&&value.length<=1500&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value),field);
  return value;
 }
 function settings(value,field){
  const mode=value?.mode;
  check(Number.isInteger(mode)&&mode>=0&&mode<models.length,field+'.mode');
  const [,,,lo,hi]=models[mode];
  const start=number(value.start,lo,hi,field+'.start'),end=number(value.end,lo,hi,field+'.end');
  check(end>start,field+'.end');
  const intervals=value.intervals;
  check(Number.isInteger(intervals)&&intervals>=8&&intervals<=128,field+'.intervals');
  return {mode,start,end,intervals};
 }
 const question=text(input.question,'question');
 const experiment=settings(input.experiment,'experiment');
 let prediction=null;
 if(input.prediction!=null){
  const {hypothesis,trend}=input.prediction;
  text(hypothesis,'prediction.hypothesis');
  check(preliminaryForecastTrends.includes(trend),'prediction.trend');
  prediction={hypothesis,trend,experiment:settings(input.prediction.experiment,'prediction.experiment')};
 }
 return {format:preliminaryForecastFormat,source:source(input.source),question,experiment,prediction};
}

function preliminaryForecastTrend(rows){
 const tolerance=8*Number.EPSILON*Math.max(1,...rows.map(({y})=>Math.abs(y)));
 const directions=[];
 let anchor=rows[0].y;
 for(const {y} of rows.slice(1)){
  if(Math.abs(y-anchor)<=tolerance)continue;
  const sign=Math.sign(y-anchor);
  if(directions.at(-1)!==sign)directions.push(sign);
  anchor=y;
 }
 if(!directions.length)return 'flat';
 if(directions.length===1)return directions[0]===1?'increasing':'decreasing';
 if(directions.length===2)return directions[0]===1?'peak':'valley';
 return 'mixed';
}

function solvePreliminaryForecast(raw){
 const conditions=readPreliminaryForecast(raw),{experiment,prediction}=conditions;
 if(!prediction)throw new RangeError('prediction');
 const models=typeof module==='undefined'?lessonModels:require('./lessonModels');
 const {mode,start,end,intervals}=experiment;
 const [,xLabel,yLabel,lo,hi,fixed,formula,model]=models[mode];
 const axisUnit=label=>label.slice(label.lastIndexOf('(')+1,-1);
 const units={x:axisUnit(xLabel),y:axisUnit(yLabel)};
 const rows=Array.from({length:intervals+1},(_,i)=>{
  const x=i===intervals?end:start+(end-start)*(i/intervals);
  return {x,y:model(x),xUnit:units.x,yUnit:units.y};
 });
 const trend=preliminaryForecastTrend(rows);
 const changed=Object.keys(experiment).filter(key=>experiment[key]!==prediction.experiment[key]);
 return {format:preliminaryForecastResult,conditions,model:{xLabel,yLabel,lo,hi,fixed,formula,units},
  comparison:{observedTrend:trend,matches:prediction.trend===trend,changed},rows};
}

if(typeof module!=='undefined')module.exports={readPreliminaryForecast,solvePreliminaryForecast};
