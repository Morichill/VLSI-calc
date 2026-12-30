'use strict';

const nonuniformDoseFormat='VLSI.nonuniform-dose/1';
const nonuniformDoseResultFormat='VLSI.nonuniform-dose-result/1';

function readNonuniformDose(raw){
 const schema=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const physics=typeof module==='undefined'?radiationDose:require('./radiationDose');
 const {check,id}=schema;
 const input=schema.read(raw,nonuniformDoseFormat,nonuniformDoseResultFormat);
 const source=schema.source(input.source);
 const map=input.map??{};
 const lengthScales={um:1,mm:1000,m:1e6};
 check(typeof map.coordinateUnit==='string'&&Object.hasOwn(lengthScales,map.coordinateUnit),'map.coordinateUnit');
 check(typeof map.doseUnit==='string'&&Object.hasOwn(physics.scaleToGy,map.doseUnit),'map.doseUnit');
 check(physics.absorbers.includes(map.absorber),'map.absorber');
 const coordinateScale=lengthScales[map.coordinateUnit],doseScale=physics.scaleToGy[map.doseUnit];
 function scalar(v,lo,hi,path){
  check(Number.isFinite(v)&&v>=lo&&v<=hi,path);
  return v;
 }
 const worldLimit=1e8/coordinateScale;
 function edges(axis){
  const values=map[axis],path='map.'+axis;
  check(Array.isArray(values)&&values.length>=2&&values.length<=65,path);
  return values.map((value,i)=>{
   const key=path+'['+i+']';
   scalar(value,-worldLimit,worldLimit,key);
   if(i)check((value-values[i-1])*coordinateScale>=1e-6,key);
   return value;
  });
 }
 const xEdges=edges('xEdges'),yEdges=edges('yEdges'),zEdges=edges('zEdges');
 const count=(xEdges.length-1)*(yEdges.length-1)*(zEdges.length-1);
 check(count<=4096,'map.shape');
 check(Array.isArray(map.doses)&&map.doses.length===count,'map.doses');
 const doses=map.doses.map((value,i)=>scalar(value,0,1e12/doseScale,'map.doses['+i+']'));
 const box=input.sensitive??{};
 const geometryId=id(box.id,'sensitive.id');
 function vector(value,lo,hi,path){
  check(Array.isArray(value)&&value.length===3,path);
  return value.map((v,i)=>scalar(v,lo,hi,path+'['+i+']'));
 }
 const center=vector(box.center,-worldLimit,worldLimit,'sensitive.center');
 const size=vector(box.size,1e-4/coordinateScale,worldLimit,'sensitive.size');
 check(Math.max(...size)/Math.min(...size)<=1e5,'sensitive.size aspect ratio');
 const anglesDeg=vector(box.anglesDeg,-360,360,'sensitive.anglesDeg');
 const model=input.response??{};
 const {law,unit}=model;
 check(law==='linear'||law==='saturating','response.law');
 check(['V','mV','A','mA','uA','nA','%','1'].includes(unit),'response.unit');
 const response={id:id(model.id,'response.id'),law,unit,baseline:scalar(model.baseline,-1e12,1e12,'response.baseline')};
 if(law==='linear')response.slopePerGy=scalar(model.slopePerGy,-1e12,1e12,'response.slopePerGy');
 else{
  response.saturationShift=scalar(model.saturationShift,-1e12,1e12,'response.saturationShift');
  response.characteristicDoseGy=scalar(model.characteristicDoseGy,1e-12,1e12,'response.characteristicDoseGy');
 }
 return {format:nonuniformDoseFormat,source,
  map:{coordinateUnit:map.coordinateUnit,doseUnit:map.doseUnit,absorber:map.absorber,xEdges,yEdges,zEdges,doses},
  sensitive:{id:geometryId,center,size,anglesDeg},response};
}

function solveNonuniformDose(raw){
 const conditions=readNonuniformDose(raw);
 const {source,map,sensitive,response}=conditions;
 const physics=typeof module==='undefined'?radiationDose:require('./radiationDose');
 const geometry=typeof module==='undefined'?{orientedVoxelBox,clipVoxelInterval,voxelPolyhedronVolume}:require('./voxelOverlap');
 const lengthScale={um:1,mm:1000,m:1e6}[map.coordinateUnit],doseScale=physics.scaleToGy[map.doseUnit];
 const sizeUm=sensitive.size.map(v=>v*lengthScale),centerUm=sensitive.center.map(v=>v*lengthScale);
 const volumeUm3=sizeUm.reduce((product,v)=>product*v,1);
 const box=geometry.orientedVoxelBox(sizeUm,sensitive.anglesDeg);
 const rawEdges=[map.xEdges,map.yEdges,map.zEdges];
 const relative=rawEdges.map((values,i)=>values.map(v=>(v-sensitive.center[i])*lengthScale));
 const world=rawEdges.map(values=>values.map(v=>v*lengthScale));
 const [nx,ny,nz]=relative.map(axis=>axis.length-1);
 for(const [axis,edges] of relative.entries()){
  const [lo,hi]=box.limits[axis],tolerance=16*Number.EPSILON*Math.max(1,Math.abs(lo),Math.abs(hi));
  if(lo<edges[0]-tolerance||hi>edges.at(-1)+tolerance)throw new RangeError('sensitive coverage outside map');
 }
 const intervals=relative.map(edges=>edges.slice(1).map((right,i)=>[edges[i],right]));
 const shiftAtDose=response.law==='linear'?dose=>response.slopePerGy*dose:
  dose=>response.saturationShift*physics.saturation(dose,response.characteristicDoseGy);
 const partial=[];
 let coveredUm3=0,doseIntegral=0,shiftIntegral=0;
 for(let iz=0;iz<nz;iz++){
  const slab=geometry.clipVoxelInterval(box.faces,2,intervals[2][iz],box.limits[2]);
  for(let iy=0;iy<ny;iy++){
   const strip=geometry.clipVoxelInterval(slab,1,intervals[1][iy],box.limits[1]);
   for(let ix=0;ix<nx;ix++){
    const index=(iz*ny+iy)*nx+ix;
    const doseGy=map.doses[index]*doseScale;
    const shift=shiftAtDose(doseGy)||0;
    const cell=geometry.clipVoxelInterval(strip,0,intervals[0][ix],box.limits[0]);
    const volume=geometry.voxelPolyhedronVolume(cell);
    coveredUm3+=volume;doseIntegral+=volume*doseGy;shiftIntegral+=volume*shift;
    const [xUm,yUm,zUm]=[ix,iy,iz].map((j,axis)=>(world[axis][j]+world[axis][j+1])/2);
    partial.push({sourceId:source.id,sourceRevision:source.revision,ix,iy,iz,xUm,yUm,zUm,
     doseGy,absorber:map.absorber,overlapUm3:volume,localShift:shift,responseUnit:response.unit});
   }
  }
 }
 const volumeResidualUm3=coveredUm3-volumeUm3;
 if(Math.abs(volumeResidualUm3)>1e-8*volumeUm3||coveredUm3<=0)throw new RangeError('sensitive volume balance');
 const rows=partial.map(row=>({...row,volumeFraction:row.overlapUm3/coveredUm3,
  responseContribution:row.overlapUm3*row.localShift/coveredUm3||0}));
 const layers=world[2].slice(1).map((zMaxUm,iz)=>{
  let overlapUm3=0,layerIntegral=0,responseContribution=0;
  for(let i=iz*nx*ny;i<(iz+1)*nx*ny;i++){
   const row=rows[i];
   overlapUm3+=row.overlapUm3;
   layerIntegral+=row.overlapUm3*row.doseGy;
   responseContribution+=row.responseContribution;
  }
  return {iz,zMinUm:world[2][iz],zMaxUm,overlapUm3,meanDoseGy:overlapUm3?layerIntegral/overlapUm3:null,responseContribution};
 });
 const meanDoseGy=doseIntegral/coveredUm3,meanShift=shiftIntegral/coveredUm3||0;
 return {format:nonuniformDoseResultFormat,method:'piecewise-constant-voxel-overlap',conditions,
  units:{length:'um',volume:'um3',dose:'Gy',absorber:map.absorber,response:response.unit},
  shape:[nx,ny,nz],edgesUm:{x:world[0],y:world[1],z:world[2]},
  sensitive:{centerUm,sizeUm,matrix:box.matrix,volumeUm3,coveredUm3,volumeResidualUm3},
  summary:{meanDoseGy,meanShift,meanResponse:response.baseline+meanShift,responseAtMeanDose:response.baseline+shiftAtDose(meanDoseGy),
   doseIntegralGyUm3:doseIntegral,intersectingVoxels:rows.filter(r=>r.overlapUm3>0).length},
  layers,rows};
}

if(typeof module!=='undefined')module.exports={solveNonuniformDose};
