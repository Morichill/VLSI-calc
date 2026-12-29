'use strict';

function cycleRequire(ok,field){
 if(!ok)throw new RangeError(field);
}
function cycleNumber(value,lo,hi,field){
 cycleRequire(Number.isFinite(value)&&value>=lo&&value<=hi,field);
 return value;
}
function cycleText(value,field){
 cycleRequire(typeof value==='string'&&value.trim()&&value.length<=200&&!/[\x00-\x1f\x7f]/.test(value),field);
 return value;
}
function readThermalCycleProfile(raw){
 cycleRequire(typeof raw==='string'&&new TextEncoder().encode(raw).length<=48000,'size');
 let profile;
 try{profile=JSON.parse(raw.replace(/^\uFEFF/,''))}catch{throw new RangeError('JSON')}
 if(profile?.format==='VLSI.thermal-cycle-result/1')profile=profile.profile;
 cycleRequire(profile?.format==='VLSI.thermal-cycling/1','format');
 const source=profile.source;
 cycleRequire(typeof source?.id==='string'&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(source.id),'source.id');
 cycleRequire(Number.isSafeInteger(source.revision)&&source.revision>0,'source.revision');
 cycleText(source.label,'source.label');
 const {dwell,units,maxGapSeconds,samples,amplitudeEdgesK}=profile;
 cycleRequire(['s','min','h'].includes(units?.time),'units.time');
 cycleRequire(['K','degC'].includes(units?.temperature),'units.temperature');
 cycleNumber(maxGapSeconds,1e-9,1e10,'maxGapSeconds');
 cycleRequire(['none','plateau'].includes(dwell?.mode),'dwell.mode');
 cycleNumber(dwell.toleranceK,0,50,'dwell.toleranceK');
 cycleNumber(dwell.minSeconds,0,1e10,'dwell.minSeconds');
 cycleRequire(Array.isArray(amplitudeEdgesK)&&amplitudeEdgesK.length>=2&&amplitudeEdgesK.length<=32,'amplitudeEdgesK');
 cycleRequire(amplitudeEdgesK[0]===0,'amplitudeEdgesK[0]');
 for(const [i,edge] of amplitudeEdgesK.entries()){
  cycleNumber(edge,0,5000,'amplitudeEdgesK['+i+']');
  if(i)cycleRequire(edge>amplitudeEdgesK[i-1],'amplitudeEdgesK['+i+']');
 }
 cycleRequire(Array.isArray(samples)&&samples.length>=2&&samples.length<=4096,'samples');
 return profile;
}

function thermalCycleSegments(profile){
 const scale={s:1,min:60,h:3600}[profile.units.time];
 const offset=typeof module==='undefined'?temperatureOffsetK:require('./profileUnits').temperatureOffsetK;
 const kelvin=offset(profile.units.temperature);
 const segments=[];
 let segment=null,previous=-Infinity,missingSamples=0,gapSplits=0,knownSamples=0;
 for(const [i,point] of profile.samples.entries()){
  const field='samples['+i+']';
  cycleRequire(Array.isArray(point)&&point.length===2,field);
  const timeS=cycleNumber(point[0],0,1e10/scale,field+'[0]')*scale;
  cycleRequire(timeS>previous,field+'[0]');
  previous=timeS;
  if(point[1]===null){missingSamples++;segment=null;continue}
  cycleRequire(Number.isFinite(point[1]),field+'[1]');
  const temperatureK=cycleNumber(point[1]+kelvin,0,5000,field+'[1]');
  if(segment&&timeS-segment.at(-1).timeS>profile.maxGapSeconds){
   gapSplits++;
   segment=null;
  }
  if(!segment){segment=[];segments.push(segment)}
  segment.push({timeS,temperature:point[1],temperatureK,index:i});
  knownSamples++;
 }
 cycleRequire(knownSamples>=2,'samples.observed');
 return {segments,missingSamples,gapSplits,knownSamples};
}

function thermalReversals(points){
 const turning=[];
 let previous=points[0],direction=0;
 for(const point of points.slice(1)){
  const nextDirection=Math.sign(point.temperature-previous.temperature);
  if(!nextDirection)continue;
  if(nextDirection!==direction)turning.push(previous);
  direction=nextDirection;
  previous=point;
 }
 if(direction)turning.push(points.at(-1));
 return turning;
}

// Three-point rainflow. Boundary ranges and the residue carry half weight.
function thermalRainflow(turning,emit){
 const stack=[];
 for(const point of turning){
  stack.push(point);
  while(stack.length>=3){
   const a=stack.at(-3),b=stack.at(-2),c=stack.at(-1);
   if(Math.abs(b.temperature-a.temperature)>Math.abs(c.temperature-b.temperature))break;
   if(stack.length===3){emit(a,b,.5);stack.shift()}
   else{emit(a,b,1);stack.splice(-3,2)}
  }
 }
 for(let i=1;i<stack.length;i++)emit(stack[i-1],stack[i],.5);
}

function thermalDwells(points,{toleranceK,minSeconds},segment){
 const rows=[];
 let start=0,low=points[0].temperature,high=low;
 function finish(end){
  const [a,b]=[points[start],points[end]];
  const durationS=b.timeS-a.timeS;
  if(durationS>0&&durationS>=minSeconds)rows.push({
   segment,startIndex:a.index,endIndex:b.index,startS:a.timeS,endS:b.timeS,durationS
  });
 }
 for(let i=1;i<points.length;i++){
  const t=points[i].temperature;
  const min=Math.min(t,low),max=Math.max(t,high);
  if(max-min<=toleranceK){low=min;high=max;continue}
  finish(i-1);start=i;low=high=t;
 }
 finish(points.length-1);
 return rows;
}

function solveThermalCycling(raw){
 const profile=readThermalCycleProfile(raw);
 const {segments,missingSamples,gapSplits,knownSamples}=thermalCycleSegments(profile);
 const histogram=profile.amplitudeEdgesK.map((lowK,i)=>({
  lowK,highK:profile.amplitudeEdgesK[i+1]??null,full:0,half:0,count:0,share:0
 }));
 const rows=[],dwells=[];
 let totalCycles=0;
 for(const [i,points] of segments.entries()){
  const segment=i+1;
  thermalRainflow(thermalReversals(points),(first,second,count)=>{
   const rangeK=Math.abs(first.temperature-second.temperature),amplitudeK=rangeK/2;
   const bin=histogram.find(row=>row.highK===null||amplitudeK<row.highK);
   if(count===1)bin.full++;else bin.half++;
   bin.count+=count;totalCycles+=count;
   rows.push({sourceId:profile.source.id,sourceRevision:profile.source.revision,segment,
    firstIndex:first.index,secondIndex:second.index,firstS:first.timeS,secondS:second.timeS,
    rangeK,amplitudeK,meanK:(first.temperatureK+second.temperatureK)/2,count});
  });
  if(profile.dwell.mode==='plateau')dwells.push(...thermalDwells(points,profile.dwell,segment));
 }
 if(totalCycles)for(const bin of histogram)bin.share=bin.count/totalCycles;
 return {format:'VLSI.thermal-cycle-result/1',method:'three-point-rainflow',profile,
  units:{time:'s',temperature:'K',amplitude:'K',range:'K',count:'1'},
  counts:{segments:segments.length,knownSamples,missingSamples,gapSplits,totalCycles},
  histogram,dwells,rows};
}
if(typeof module!=='undefined')module.exports={solveThermalCycling};
