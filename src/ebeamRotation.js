'use strict';

function readEbeamRotation(raw){
 if(typeof raw!=='string'||raw.length>48000)throw Error('size');
 const p=JSON.parse(raw);
 if(p?.format!=='VLSI.ebeam-rotation/1')throw Error('format');
 function fields(object,prefix,bounds){
  return Object.fromEntries(bounds.map(([key,lo,hi,integer])=>{
   const v=object?.[key];
   if(!Number.isFinite(v)||v<lo||v>hi||(integer&&!Number.isInteger(v)))throw Error(prefix+key);
   return [key,v];
  }));
 }
 const offsets=[['xMm',-1000,1000],['yMm',-1000,1000]];
 const source=fields(p.source,'source.',[...offsets,['heightMm',.1,1000],['exponent',0,12],['rateNmMm2S',0,1e9]]);
 const holder=fields(p.holder,'holder.',[['radiusMm',.1,500],['initialDeg',-360,360],['rpm',-600,600]]);
 const {durationS,samples}=fields(p,'',[['durationS',.001,86400],['samples',3,201,true]]);
 if(Math.abs(holder.rpm)*durationS/60>60)throw Error('holder.turns');
 const shape=p.mask?.shape;
 if(!['open','circle','rectangle'].includes(shape))throw Error('mask.shape');
 const mask=shape==='open'?{shape}:{shape,...fields(p.mask,'mask.',[
  ...offsets,['heightMm',.0001,source.heightMm-.0001],
  ...(shape==='circle'?[['radiusMm',.01,1000]]:[['widthMm',.01,2000],['lengthMm',.01,2000]])
 ])};
 return {format:p.format,source,holder,mask,durationS,samples};
}

function solveEbeamRotation(raw){
 const conditions=readEbeamRotation(raw),{source,holder,mask,durationS,samples}=conditions;
 const {xMm:sx,yMm:sy,heightMm:h,exponent,rateNmMm2S}=source;
 const scale=(exponent+1)*rateNmMm2S/(2*Math.PI),phase=holder.initialDeg*Math.PI/180;
 const turns=holder.rpm*durationS/60,intervals=Math.max(1,Math.ceil(Math.abs(turns)*128));
 function rate(x,y){
  if(mask.shape!=='open'){
   const q=mask.heightMm/h,mx=x+(sx-x)*q-mask.xMm,my=y+(sy-y)*q-mask.yMm;
   if(mask.shape==='circle'?mx*mx+my*my>mask.radiusMm**2:
      Math.abs(mx)>mask.widthMm/2||Math.abs(my)>mask.lengthMm/2)return 0;
  }
  const d2=(sx-x)**2+(sy-y)**2+h*h;
  return scale*(h/Math.sqrt(d2))**(exponent+1)/d2;
 }
 const history=Array.from({length:intervals},(_,i)=>{
  const fromS=durationS*i/intervals,toS=durationS*(i+1)/intervals;
  return {fromS,toS,angleDeg:holder.initialDeg+360*turns*(i+.5)/intervals,turns:turns*(i+1)/intervals};
 });
 const directions=history.map(({angleDeg,fromS,toS})=>{
  const angle=angleDeg*Math.PI/180;
  return [Math.cos(angle),Math.sin(angle),toS-fromS];
 });
 const rows=Array.from({length:samples},(_,i)=>{
  const xMm=holder.radiusMm*(2*i/(samples-1)-1);
  const stationaryNm=rate(xMm*Math.cos(phase),xMm*Math.sin(phase))*durationS;
  let rotatingNm=stationaryNm;
  if(turns)rotatingNm=directions.reduce((sum,[c,s,dt])=>sum+rate(xMm*c,xMm*s)*dt,0);
  return {xMm,radiusMm:Math.abs(xMm),stationaryNm,rotatingNm,differenceNm:rotatingNm-stationaryNm};
 });
 return {format:'VLSI.ebeam-rotation-result/1',conditions,
  units:{xMm:'mm',radiusMm:'mm',stationaryNm:'nm',rotatingNm:'nm',fromS:'s',toS:'s',angleDeg:'deg',turns:'1'},
  turns,rows,history};
}

if(typeof module!=='undefined')module.exports={readEbeamRotation,solveEbeamRotation};
