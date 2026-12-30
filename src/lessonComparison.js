'use strict';

const lessonComparisonFormat='VLSI.lesson-model-comparison/1';
const lessonComparisonResult='VLSI.lesson-model-comparison-result/1';
const lessonComparisonBytes=256000;

// Quantity names distinguish axes with the same units but different meanings.
const lessonComparisonQuantities=[
 ['time','film-thickness'],['time','film-thickness'],['exposure-dose','pac-fraction'],['defocus','mtf'],
 ['selectivity','development-loss'],['anisotropy','critical-dimension-change'],['depth','implant-concentration'],
 ['time','active-fraction'],['time','diffusion-spread'],['dopant-density','sheet-resistance'],
 ['concentration-ratio','junction-depth'],['time','film-thickness'],['time','film-thickness'],
 ['power','film-thickness'],['radius','film-thickness'],['time','growth-per-cycle'],
 ['island-radius','coverage'],['film-thickness','relaxation'],['porosity','film-density'],['angle','relative-intensity']
];

const lessonComparisonScales=[
 {s:1,min:60,h:3600},{nm:1,'µm':1e3,mm:1e6,cm:1e7,m:1e9},
 {'%':.01,'1':1},{W:1,kW:1e3},{'mJ/cm²':1,'J/cm²':1e3},{'Å/cycle':.1,'nm/cycle':1}
];

function lessonComparisonUnitOptions(unit){
 const scales=lessonComparisonScales.find(group=>Object.hasOwn(group,unit));
 return scales?Object.keys(scales):[unit];
}

function lessonComparisonFactor(from,to){
 if(from===to)return 1;
 const scales=lessonComparisonScales.find(group=>Object.hasOwn(group,from)&&Object.hasOwn(group,to));
 if(!scales)throw new RangeError('unit');
 return scales[from]/scales[to];
}

function lessonComparisonDescriptor(mode){
 const models=typeof module==='undefined'?lessonModels:require('./lessonModels');
 const unit=typeof module==='undefined'?lessonAxisUnit:require('./lessonNumerics').lessonAxisUnit;
 const [title,xLabel,yLabel,min,max,fixed,formula,solve]=models[mode];
 const [axis,observable]=lessonComparisonQuantities[mode];
 return {mode,title,xLabel,yLabel,axis,observable,xUnit:unit(xLabel),yUnit:unit(yLabel),min,max,fixed,formula,solve};
}

function lessonComparisonMatch(a,b){
 return a.axis===b.axis&&a.observable===b.observable;
}

function readLessonComparison(raw){
 const schema=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const {check,number,readReport,source}=schema;
 const input=readReport(raw,lessonComparisonFormat,lessonComparisonResult,lessonComparisonBytes);
 const modes={};
 for(const side of ['a','b']){
  const mode=input.models?.[side];
  check(Number.isInteger(mode)&&mode>=0&&mode<lessonComparisonQuantities.length,'models.'+side);
  modes[side]=mode;
 }
 const a=lessonComparisonDescriptor(modes.a),b=lessonComparisonDescriptor(modes.b);
 check(lessonComparisonMatch(a,b),'models.compatibility');
 const axis=input.axis,observable=input.observable;
 check(axis?.quantity===a.axis,'axis.quantity');
 check(observable?.quantity===a.observable,'observable.quantity');
 for(const side of [a,b]){
  check(lessonComparisonUnitOptions(side.xUnit).includes(axis.unit),'axis.unit');
  check(lessonComparisonUnitOptions(side.yUnit).includes(observable.unit),'observable.unit');
 }
 const start=number(axis.start,-1e15,1e15,'axis.start'),end=number(axis.end,-1e15,1e15,'axis.end');
 check(end>start,'axis.end');
 const intervals=input.intervals;
 check(Number.isInteger(intervals)&&intervals>=8&&intervals<=256,'intervals');
 const tolerance=number(input.tolerance,0,1e15,'tolerance');
 return {format:lessonComparisonFormat,source:source(input.source),models:modes,
  axis:{quantity:axis.quantity,unit:axis.unit,start,end},
  observable:{quantity:observable.quantity,unit:observable.unit},intervals,tolerance};
}

function solveLessonComparison(raw){
 const conditions=readLessonComparison(raw),{models,axis,observable,intervals,tolerance}=conditions;
 const grid=typeof module==='undefined'?lessonGrid:require('./lessonNumerics').lessonGrid;
 const prepare=mode=>{
  const {solve,...info}=lessonComparisonDescriptor(mode);
  const xFactor=lessonComparisonFactor(info.xUnit,axis.unit),yFactor=lessonComparisonFactor(info.yUnit,observable.unit);
  // The range is intersected in common units. Clamp the reverse conversion at rounded endpoints.
  const evaluate=x=>solve(Math.max(info.min,Math.min(info.max,x/xFactor)))*yFactor;
  return {info:{...info,commonMin:info.min*xFactor,commonMax:info.max*xFactor},evaluate};
 };
 const a=prepare(models.a),b=prepare(models.b);
 const start=Math.max(axis.start,a.info.commonMin,b.info.commonMin);
 const end=Math.min(axis.end,a.info.commonMax,b.info.commonMax);
 if(!(start<end))throw new RangeError('axis.overlap');
 const rows=grid(start,end,intervals).map(x=>{
  const left=a.evaluate(x),right=b.evaluate(x),delta=right-left;
  const roundoff=8*Number.EPSILON*Math.max(tolerance,Math.abs(left),Math.abs(right));
  return {x,a:left,b:right,delta,within:Math.abs(delta)<=tolerance+roundoff,xUnit:axis.unit,yUnit:observable.unit};
 });
 const regions=[];
 let matching=0,maxAbsolute=0;
 for(const row of rows){
  if(row.within)matching++;
  maxAbsolute=Math.max(maxAbsolute,Math.abs(row.delta));
  const region=regions.at(-1);
  if(region?.within===row.within){region.to=row.x;region.points++}
  else regions.push({within:row.within,from:row.x,to:row.x,points:1});
 }
 return {format:lessonComparisonResult,conditions,models:{a:a.info,b:b.info},range:{start,end,clipped:start!==axis.start||end!==axis.end},
  summary:{matching,differing:rows.length-matching,maxAbsolute},regions,rows};
}

if(typeof module!=='undefined')module.exports={readLessonComparison,solveLessonComparison};
