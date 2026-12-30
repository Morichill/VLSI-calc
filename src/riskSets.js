'use strict';

// All observations at a tied time share the risk set immediately before it.
function forEachRiskTime(samples,visit){
 const ordered=samples.slice().sort((a,b)=>a.time-b.time);
 for(let start=0;start<ordered.length;){
  const time=ordered[start].time;
  let end=start+1;
  while(end<ordered.length&&ordered[end].time===time)end++;
  visit(time,ordered.length-start,ordered,start,end);
  start=end;
 }
}
if(typeof module!=='undefined')module.exports=forEachRiskTime;
