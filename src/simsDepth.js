'use strict';

function readSimsDepth(raw){
 if(typeof raw!=='string'||raw.length>48000)throw new RangeError('size');
 let p;
 try{p=JSON.parse(raw)}catch{throw new RangeError('JSON')}
 if(p?.format!=='VLSI.sims-depth/1')throw new RangeError('format');
 const number=(v,min,max,key)=>{
  if(!Number.isFinite(v)||v<min||v>max)throw new RangeError(key);
  return v;
 };
 function series(rows,max,key,upper){
  if(!Array.isArray(rows)||rows.length<2||rows.length>max)throw new RangeError(key);
  return rows.map((row,i)=>{
   const path=key+'.'+i;
   if(!Array.isArray(row)||row.length!==2)throw new RangeError(path);
   const t=number(row[0],0,1e8,path+'.0'),v=number(row[1],0,upper,path+'.1');
   if(i&&t<=rows[i-1][0])throw new RangeError(path+'.0');
   if(key==='anchors'&&i&&v<=rows[i-1][1])throw new RangeError(path+'.1');
   return [t,v];
  });
 }
 const anchors=series(p.anchors,128,'anchors',1e7),profile=series(p.profile,512,'profile',1e30);
 if(profile[0][0]<anchors[0][0]||profile.at(-1)[0]>anchors.at(-1)[0])throw new RangeError('profile.coverage');
 const gridPoints=number(p.gridPoints,2,512,'gridPoints');
 if(!Number.isInteger(gridPoints))throw new RangeError('gridPoints');
 const sigmaNm=number(p.sigmaNm,0,1e7,'sigmaNm');
 return {format:p.format,anchors,profile,gridPoints,sigmaNm};
}

function solveSimsDepth(raw){
 const conditions=readSimsDepth(raw),{anchors,profile,gridPoints,sigmaNm}=conditions;
 const first=trInterpolate(anchors,profile[0][0],1),last=trInterpolate(anchors,profile.at(-1)[0],1);
 const span=last-first;
 if(span<1e-8)throw new RangeError('profile.depthSpan');
 if(sigmaNm>span)throw new RangeError('sigmaNm');
 const stepNm=span/(gridPoints-1),inverse=anchors.map(([t,z])=>[z,t]);
 const radius=sigmaNm?Math.floor(4*(sigmaNm/stepNm)):0;
 const weights=Array.from({length:radius+1},(_,i)=>i?Math.exp(-.5*(i*stepNm/sigmaNm)**2):1);
 const weightSum=1+2*weights.slice(1).reduce((a,b)=>a+b,0);
 const rows=Array.from({length:gridPoints},(_,i)=>{
  const depthNm=i===gridPoints-1?last:first+i*stepNm;
  const timeSeconds=i===0?profile[0][0]:i===gridPoints-1?profile.at(-1)[0]:trInterpolate(inverse,depthNm,1);
  return {depthNm,timeSeconds,truePerCm3:trInterpolate(profile,timeSeconds,1)};
 });
 for(const [i,row] of rows.entries()){
  let sum=row.truePerCm3;
  for(let j=Math.max(0,i-radius);j<=Math.min(gridPoints-1,i+radius);j++){
   if(j!==i)sum+=weights[Math.abs(j-i)]*rows[j].truePerCm3;
  }
  row.expectedPerCm3=sum/weightSum;
  row.edgeAffected=i<radius||gridPoints-1-i<radius;
 }
 return {format:'VLSI.sims-depth-result/1',method:'piecewise-depth-gaussian-zero-pad/1',conditions,
  units:{depth:'nm',time:'s',concentration:'cm^-3'},stepNm,fwhmNm:2*Math.sqrt(2*Math.log(2))*sigmaNm,
  kernel:{radius,weights:weights.map(v=>v/weightSum)},rows};
}
