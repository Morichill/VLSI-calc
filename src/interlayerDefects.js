'use strict';

const interlayerFormat='VLSI.interlayer-defects/1';
const interlayerResultFormat='VLSI.interlayer-defects-result/1';
const interlayerIndicators={'surface-displacement':'nm','surface-strain-x':'ue'};

function interlayerRect([x,y],[width,height]){
 return {left:x-width/2,right:x+width/2,bottom:y-height/2,top:y+height/2};
}

function readInterlayerDefects(raw){
 const schema=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const {check,id}=schema;
 const spec=schema.read(raw,interlayerFormat,interlayerResultFormat);
 const source=schema.source(spec.source);
 function number(value,min,max,key){
  check(Number.isFinite(value)&&value>=min&&value<=max,key);
  return value;
 }
 function pair(value,min,max,key){
  check(Array.isArray(value)&&value.length===2,key);
  return value.map((v,i)=>number(v,min[i],max[i],key+'['+i+']'));
 }
 const sizeUm=pair(spec.domain?.sizeUm,[.01,.01],[1e5,1e5],'domain.sizeUm');
 const interfaceZUm=number(spec.domain.interfaceZUm,-1e5,1e5,'domain.interfaceZUm');
 const grid=pair(spec.domain.grid,[5,5],[41,41],'domain.grid');
 check(grid.every(Number.isInteger),'domain.grid');
 const domain={sizeUm,interfaceZUm,grid};
 function layer(value,path){
  return {
   material:id(value?.material,path+'.material'),
   thicknessUm:number(value.thicknessUm,.001,1e4,path+'.thicknessUm'),
   youngGPa:number(value.youngGPa,.1,2000,path+'.youngGPa')
  };
 }
 const upper=layer(spec.upper,'upper'),lower=layer(spec.lower,'lower');
 const largerThickness=Math.max(upper.thicknessUm,lower.thicknessUm);
 const load={pressureMPa:number(spec.load?.pressureMPa,0,1000,'load.pressureMPa')};
 const defect={
  id:id(spec.defect?.id,'defect.id'),
  centerUm:pair(spec.defect.centerUm,[0,0],sizeUm,'defect.centerUm'),
  spanUm:number(spec.defect.spanUm,8*largerThickness,sizeUm[0],'defect.spanUm'),
  frontLengthUm:number(spec.defect.frontLengthUm,4*spec.defect.spanUm,sizeUm[1],'defect.frontLengthUm')
 };
 check(interlayerAdmissible(defect.centerUm,domain,defect,largerThickness),'defect.centerUm boundary');
 check(Array.isArray(spec.indicators)&&spec.indicators.length>=1&&spec.indicators.length<=32,'indicators');
 const ids=new Set();
 const indicators=spec.indicators.map((item,i)=>{
  const path='indicators['+i+']',key=id(item?.id,path+'.id');
  check(!ids.has(key),path+'.id');ids.add(key);
  const {kind,observed}=item;
  check(typeof kind==='string'&&Object.hasOwn(interlayerIndicators,kind),path+'.kind');
  const centerUm=pair(item.centerUm,[0,0],sizeUm,path+'.centerUm');
  const footprintUm=pair(item.footprintUm,[.001,.001],sizeUm,path+'.footprintUm');
  const {left,right,bottom,top}=interlayerRect(centerUm,footprintUm);
  check(left>=0&&right<=sizeUm[0]&&bottom>=0&&top<=sizeUm[1],path+'.footprintUm');
  if(observed!==null)number(observed,-1e8,1e8,path+'.observed');
  const sigma=number(item.sigma,1e-9,1e8,path+'.sigma');
  return {id:key,kind,centerUm,footprintUm,observed,sigma};
 });
 return {format:interlayerFormat,source,domain,upper,lower,load,defect,indicators};
}

function interlayerAdmissible([x,y],{sizeUm:[width,height]},defect,ligament){
 const halfSpan=defect.spanUm/2+ligament,halfFront=defect.frontLengthUm/2;
 return x>=halfSpan&&x<=width-halfSpan&&y>=halfFront&&y<=height-halfFront;
}

function interlayerArm({thicknessUm:h,youngGPa},span,pressure){
 const youngMPa=youngGPa*1000;
 const rigidity=youngMPa*h**3/12;
 const centerUm=pressure*span**4/(384*rigidity);
 const edgeStrain=pressure*span**2*h/(24*rigidity);
 if(centerUm>.1*h||edgeStrain>.01)throw new RangeError('load.pressureMPa small-deflection limit');
 return {centerNm:1000*centerUm,edgeMicrostrain:1e6*edgeStrain,edgeStressMPa:youngMPa*edgeStrain};
}

function interlayerSurface(arm,u){
 const shape=4*u*(1-u),bending=(6*u*(1-u)-1)||0;
 return {
  displacementNm:arm.centerNm*shape**2,
  microstrain:arm.edgeMicrostrain*bending||0,
  stressMPa:arm.edgeStressMPa*bending||0
 };
}

// Three-point Gauss-Legendre quadrature is exact for both strip polynomials.
function interlayerFootprint(indicator,rectangle,upper){
 const spot=interlayerRect(indicator.centerUm,indicator.footprintUm);
 const left=Math.max(spot.left,rectangle.left),right=Math.min(spot.right,rectangle.right);
 const across=Math.min(spot.top,rectangle.top)-Math.max(spot.bottom,rectangle.bottom);
 if(right<=left||across<=0)return 0;
 const span=rectangle.right-rectangle.left;
 const midpoint=((left+right)/2-rectangle.left)/span;
 const delta=(right-left)*Math.sqrt(3/5)/(2*span);
 const key=indicator.kind==='surface-displacement'?'displacementNm':'microstrain';
 const a=interlayerSurface(upper,midpoint-delta)[key],b=interlayerSurface(upper,midpoint)[key];
 const c=interlayerSurface(upper,midpoint+delta)[key];
 const fraction=(right-left)*across/(indicator.footprintUm[0]*indicator.footprintUm[1]);
 return (5*a+8*b+5*c)/18*fraction;
}

function solveInterlayerDefects(raw){
 const conditions=readInterlayerDefects(raw);
 const {source,domain,upper,lower,load,defect,indicators}=conditions;
 const {sizeUm:[width,height],grid:[columns,lines],interfaceZUm}=domain;
 const dx=width/columns,dy=height/lines;
 const footprint=[defect.spanUm,defect.frontLengthUm];
 const rectangle=interlayerRect(defect.centerUm,footprint);
 const upperArm=interlayerArm(upper,defect.spanUm,load.pressureMPa);
 const lowerArm=interlayerArm(lower,defect.spanUm,load.pressureMPa);
 const ligament=Math.max(upper.thicknessUm,lower.thicknessUm);
 const sensorRows=indicators.map(indicator=>{
  const predicted=interlayerFootprint(indicator,rectangle,upperArm);
  const {id,kind,observed,sigma}=indicator;
  return {id,kind,unit:interlayerIndicators[kind],predicted,observed,sigma,
   residualSigma:observed===null?null:(observed-predicted)/sigma};
 });
 const rows=[],tiles=[];
 let maxSensitivity=null;
 for(let row=0;row<lines;row++){
  const y0=row*dy,y1=(row+1)*dy,yUm=(y0+y1)/2;
  for(let col=0;col<columns;col++){
   const x0=col*dx,x1=(col+1)*dx,xUm=(x0+x1)/2;
   const overlapX=Math.max(0,Math.min(x1,rectangle.right)-Math.max(x0,rectangle.left));
   const overlapY=Math.max(0,Math.min(y1,rectangle.top)-Math.max(y0,rectangle.bottom));
   const coverage=Math.min(1,overlapX*overlapY/(dx*dy));
   if(coverage>0)tiles.push({col,row,coverage});
   let upperStressMPa=0,lowerStressMPa=0,upperDeflectionNm=0,openingNm=0;
   if(xUm>=rectangle.left&&xUm<=rectangle.right&&yUm>=rectangle.bottom&&yUm<=rectangle.top){
    const u=(xUm-rectangle.left)/defect.spanUm;
    const top=interlayerSurface(upperArm,u),bottom=interlayerSurface(lowerArm,u);
    upperStressMPa=top.stressMPa;lowerStressMPa=bottom.stressMPa;
    upperDeflectionNm=top.displacementNm;openingNm=top.displacementNm+bottom.displacementNm;
   }
   let sensitivity=null;
   if(interlayerAdmissible([xUm,yUm],domain,defect,ligament)){
    const shifted=interlayerRect([xUm,yUm],footprint);
    sensitivity=Math.hypot(...indicators.map(s=>interlayerFootprint(s,shifted,upperArm)/s.sigma));
    maxSensitivity=Math.max(maxSensitivity??0,sensitivity);
   }
   rows.push({sourceId:source.id,sourceRevision:source.revision,col,row,xUm,yUm,coverage,
    upperStressMPa,lowerStressMPa,upperDeflectionNm,openingNm,sensitivity});
  }
 }
 const mask={format:'VLSI.interlayer-mask/1',source,defectId:defect.id,coordinateUnit:'um',
  interfaceZUm,originUm:[0,0],sizeUm:[width,height],grid:[columns,lines],cellSizeUm:[dx,dy],tiles};
 const residuals=sensorRows.map(r=>r.residualSigma).filter(Number.isFinite);
 return {format:interlayerResultFormat,method:'clamped-strip-opening',conditions,
  units:{length:'um',stress:'MPa',displacement:'nm',strain:'ue',score:'1'},
  boundaries:{lowerZUm:interfaceZUm-lower.thicknessUm,interfaceZUm,upperZUm:interfaceZUm+upper.thicknessUm},
  peaks:{upperDeflectionNm:upperArm.centerNm,openingNm:upperArm.centerNm+lowerArm.centerNm,
   upperStressMPa:upperArm.edgeStressMPa,lowerStressMPa:lowerArm.edgeStressMPa},
  maxSensitivity,residualRms:residuals.length?Math.hypot(...residuals)/Math.sqrt(residuals.length):null,
  sensors:sensorRows,rows,mask};
}

if(typeof module!=='undefined')module.exports={solveInterlayerDefects};
