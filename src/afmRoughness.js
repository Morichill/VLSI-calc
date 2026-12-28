'use strict';

function solveAfmRoughness(raw){
 if(typeof raw!=='string'||raw.length>48000)throw new RangeError('size');
 let p;
 try{p=JSON.parse(raw)}catch{throw new RangeError('JSON')}
 if(p?.format!=='VLSI.afm-roughness/1')throw new RangeError('format');
 const number=(v,min,max,key,integer=false)=>{
  if(!Number.isFinite(v)||v<min||v>max||(integer&&!Number.isInteger(v)))throw new RangeError(key);
  return v;
 };
 const width=number(p.width,2,64,'width',true),height=number(p.height,2,64,'height',true);
 const pixelUm=number(p.pixelUm,1e-5,1000,'pixelUm'),length=width*height;
 if(!Array.isArray(p.heightsNm)||p.heightsNm.length!==length)throw new RangeError('heightsNm');
 const heightsNm=p.heightsNm.map((v,i)=>v===null?null:number(v,-1e9,1e9,'heightsNm.'+i));
 if(!Array.isArray(p.mask)||p.mask.length!==height||
  !p.mask.every(row=>typeof row==='string'&&row.length===width&&/^[01]+$/.test(row)))throw new RangeError('mask');
 const rows=heightsNm.map((heightNm,i)=>{
  const column=i%width,row=Math.floor(i/width),valid=p.mask[row][column]==='1'&&heightNm!==null;
  return {xUm:column*pixelUm,yUm:row*pixelUm,heightNm,valid,correctedNm:null};
 });
 const active=rows.filter(row=>row.valid),count=active.length;
 if(count<3)throw new RangeError('mask.geometry');
 const mean=key=>active.reduce((sum,row)=>sum+row[key],0)/count;
 const x0=mean('xUm'),y0=mean('yUm'),z0=mean('heightNm');
 let xx=0,xy=0,yy=0,xz=0,yz=0;
 for(const row of active){
  const x=row.xUm-x0,y=row.yUm-y0,z=row.heightNm-z0;
  xx+=x*x;xy+=x*y;yy+=y*y;xz+=x*z;yz+=y*z;
 }
 const determinant=xx*yy-xy*xy;
 if(determinant<=1e-12*xx*yy)throw new RangeError('mask.geometry');
 const slopeX=(yy*xz-xy*yz)/determinant,slopeY=(xx*yz-xy*xz)/determinant;
 let sq=0,absolute=0;
 for(const row of active){
  const residual=(row.heightNm-z0)-slopeX*(row.xUm-x0)-slopeY*(row.yUm-y0);
  const noise=32*Number.EPSILON*Math.max(Math.abs(row.heightNm),Math.abs(z0),1e-300);
  row.correctedNm=Math.abs(residual)<=noise?0:residual;
  sq+=row.correctedNm**2;absolute+=Math.abs(row.correctedNm);
 }
 const spectrum=sq?afmFrequency(rows,width,height,pixelUm,count):[];
 const peak=spectrum.reduce((best,mode)=>!best||mode.powerNm2>best.powerNm2?mode:best,null);
 return {format:'VLSI.afm-roughness-result/1',method:'least-squares-plane-masked-periodogram/1',
  conditions:{format:p.format,width,height,pixelUm,heightsNm,mask:p.mask},units:{height:'nm',position:'um',frequency:'um^-1',power:'nm^2'},
  validPixels:count,observedMask:Array.from({length:height},(_,y)=>rows.slice(y*width,(y+1)*width).map(v=>+v.valid).join('')),
  plane:{x0Um:x0,y0Um:y0,z0Nm:z0,slopeXNmPerUm:slopeX,slopeYNmPerUm:slopeY},
  rmsNm:Math.sqrt(sq/count),saNm:absolute/count,dominantPeriodUm:peak?1/peak.frequencyPerUm:null,spectrum,rows};
}

function afmFrequency(rows,width,height,pixelUm,count){
 const basis=size=>Array.from({length:size},(_,k)=>Array.from({length:size},(_,i)=>{
  const phase=-2*Math.PI*k*i/size;
  return [Math.cos(phase),Math.sin(phase)];
 }));
 const horizontal=basis(width),vertical=basis(height);
 const partial=Array.from({length:height},(_,y)=>horizontal.map(line=>{
  let real=0,imaginary=0;
  for(let x=0;x<width;x++){
   const z=rows[y*width+x].correctedNm??0;
   real+=z*line[x][0];imaginary+=z*line[x][1];
  }
  return [real,imaginary];
 }));
 const frequency=(k,size)=>(k<=size/2?k:k-size)/(size*pixelUm);
 const spectrum=[];
 for(let ky=0;ky<height;ky++)for(let kx=0;kx<width;kx++){
  if(!kx&&!ky)continue;
  let real=0,imaginary=0;
  for(let y=0;y<height;y++){
   const [a,b]=partial[y][kx],[c,d]=vertical[ky][y];
   real+=a*c-b*d;imaginary+=a*d+b*c;
  }
  const fxPerUm=frequency(kx,width),fyPerUm=frequency(ky,height);
  spectrum.push({fxPerUm,fyPerUm,frequencyPerUm:Math.hypot(fxPerUm,fyPerUm),
   powerNm2:(real*real+imaginary*imaginary)/(width*height*count)});
 }
 return spectrum;
}
