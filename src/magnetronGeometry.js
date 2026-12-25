'use strict';

function readMagnetronGeometry(raw){
 if(typeof raw!=='string'||raw.length>48000)throw Error('size');
 const p=JSON.parse(raw);
 if(p?.format!=='VLSI.magnetron-geometry/1')throw Error('format');
 function fields(object,prefix,bounds){
  return Object.fromEntries(bounds.map(([key,lo,hi,integer])=>{
   const v=object?.[key];
   if(!Number.isFinite(v)||v<lo||v>hi||(integer&&!Number.isInteger(v)))throw Error(prefix+key);
   return [key,v];
  }));
 }
 const target=fields(p.target,'target.',[['radiusMm',.1,500],['xMm',-1000,1000],['yMm',-1000,1000],
  ['heightMm',.1,1000],['exponent',0,12],['rateNmMm2S',0,1e9]]);
 const substrate=fields(p.substrate,'substrate.',[['spanMm',.1,500],['trenchWidthMm',.01,499],['trenchDepthMm',0,100]]);
 if(substrate.trenchWidthMm>=substrate.spanMm)throw Error('substrate.trenchWidthMm');
 const control=fields(p,'',[['durationS',0,86400],['grid',5,31,true],['radialBins',2,16,true],['azimuthBins',8,64,true]]);
 if(control.azimuthBins%4)throw Error('azimuthBins');
 return {format:p.format,target,substrate,...control};
}

function solveMagnetronGeometry(raw){
 const conditions=readMagnetronGeometry(raw),{target,substrate,durationS,grid,radialBins,azimuthBins}=conditions;
 const {radiusMm,xMm,yMm,heightMm,exponent,rateNmMm2S}=target;
 const {spanMm,trenchWidthMm,trenchDepthMm}=substrate,half=trenchWidthMm/2,nodes=[];
 const scale=(exponent+1)*durationS*rateNmMm2S/(2*Math.PI*radialBins*azimuthBins);
 for(let i=0;i<radialBins;i++){
  const radius=radiusMm*Math.sqrt((i+.5)/radialBins);
  for(let j=0;j<azimuthBins;j++){
   const angle=2*Math.PI*(j+.5)/azimuthBins;
   nodes.push([xMm+radius*Math.cos(angle),yMm+radius*Math.sin(angle)]);
  }
 }
 function receive(x,y,z,normal,shadow){
  let total=0;
  const dz=heightMm-z;
  for(const [sx,sy] of nodes){
   const dx=sx-x,dy=sy-y;
   if(shadow&&Math.abs(x-z*dx/dz)>half)continue;
   const projection=normal?normal*dx:dz;
   if(projection<=0)continue;
   const distance2=dx*dx+dy*dy+dz*dz,distance=Math.sqrt(distance2);
   total+=(dz/distance)**exponent*(projection/distance)/distance2;
  }
  return total*scale;
 }
 const referenceNm=receive(0,0,0,0,false);
 const row=(xMm,yMm,zMm,surface,normal,shadow)=>{
  const thicknessNm=receive(xMm,yMm,zMm,normal,shadow);
  return {xMm,yMm,zMm,surface,thicknessNm,coverage:referenceNm?thicknessNm/referenceNm:null};
 };
 const coordinates=Array.from({length:grid},(_,i)=>spanMm*(i/(grid-1)-.5));
 const surfaces={horizontal:[],left:[],right:[]};
 for(const y of coordinates)for(const x of coordinates){
  const inside=trenchDepthMm>0&&Math.abs(x)<half;
  surfaces.horizontal.push(row(x,y,inside?-trenchDepthMm:0,inside?'bottom':'top',0,inside));
 }
 if(trenchDepthMm)for(const y of coordinates)for(let i=0;i<grid;i++){
  const z=-trenchDepthMm*(i+.5)/grid;
  surfaces.left.push(row(-half,y,z,'left',1,true));
  surfaces.right.push(row(half,y,z,'right',-1,true));
 }
 return {format:'VLSI.magnetron-result/1',conditions,
  units:{xMm:'mm',yMm:'mm',zMm:'mm',thicknessNm:'nm',referenceNm:'nm',coverage:'1'},referenceNm,surfaces};
}

if(typeof module!=='undefined')module.exports={readMagnetronGeometry,solveMagnetronGeometry};
