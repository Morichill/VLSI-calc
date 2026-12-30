'use strict';

const largeMapFormat='VLSI.large-map/1';
const largeMapReport='VLSI.large-map-report/1';
const largeMapLimit=12*1024*1024;
const largeMapPointLimit=262144;

function readLargeMap(raw){
 const schema=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const {check,list,number,source,read}=schema;
 const p=read(raw,largeMapFormat,largeMapReport,'conditions',largeMapLimit);
 const axisUnit=(unit,key)=>{
  check(typeof unit==='string'&&unit.length>0&&unit.length<=20&&!/[\x00-\x1f]/.test(unit),key);
  return unit;
 };
 function range(v,path){
  const left=number(v?.left,-1e9,1e9,path+'.left'),right=number(v.right,-1e9,1e9,path+'.right');
  const bottom=number(v.bottom,-1e9,1e9,path+'.bottom'),top=number(v.top,-1e9,1e9,path+'.top');
  check(right>left&&top>bottom,path);
  return {left,right,bottom,top};
 }
 const units={position:axisUnit(p.units?.position,'units.position'),value:axisUnit(p.units?.value,'units.value')};
 const viewport=range(p.viewport,'viewport');
 for(const [key,min,max] of [['width',160,1920],['height',100,1080],['budget',16,6000]]){
  check(Number.isInteger(p.viewport[key])&&p.viewport[key]>=min&&p.viewport[key]<=max,'viewport.'+key);
  viewport[key]=p.viewport[key];
 }
 check(['mean','min','max'].includes(p.viewport.aggregate),'viewport.aggregate');
 viewport.aggregate=p.viewport.aggregate;
 const data=p.data;
 check(['grid','points'].includes(data?.kind),'data.kind');
 let field;
 if(data.kind==='grid'){
  const {nx,ny}=data;
  check(Number.isInteger(nx)&&nx>=1&&nx<=2048,'data.nx');
  check(Number.isInteger(ny)&&ny>=1&&ny<=2048&&nx*ny<=largeMapPointLimit,'data.ny');
  const bounds=range(data.bounds,'data.bounds'),lookup=new Set();
  const background=number(data.background,-1e9,1e9,'data.background');
  const defects=list(data.defects,0,1024,'data.defects').map((entry,i)=>{
   const path='data.defects['+i+']';
   check(Number.isInteger(entry?.ix)&&entry.ix>=0&&entry.ix<nx,path+'.ix');
   check(Number.isInteger(entry.iy)&&entry.iy>=0&&entry.iy<ny,path+'.iy');
   const index=entry.iy*nx+entry.ix;
   check(!lookup.has(index),path);
   lookup.add(index);
   return {ix:entry.ix,iy:entry.iy,value:number(entry.value,-1e9,1e9,path+'.value')};
  });
  field={kind:'grid',nx,ny,bounds,background,defects};
 }else{
  const points=list(data.points,1,largeMapPointLimit,'data.points').map((point,i)=>{
   const path='data.points['+i+']';
   list(point,3,3,path);
   return point.map((v,j)=>number(v,-1e9,1e9,path+'['+j+']'));
  });
  field={kind:'points',points};
 }
 return {format:largeMapFormat,source:source(p.source),units,viewport,data:field};
}

function* largeMapPoints(data,area){
 if(data.kind==='points'){
  for(const [x,y,value] of data.points)if(!area||
   (x>=area.left&&x<=area.right&&y>=area.bottom&&y<=area.top))yield [x,y,value];
  return;
 }
 const {bounds:{left,right,bottom,top},nx,ny,background,defects}=data;
 const dx=(right-left)/nx,dy=(top-bottom)/ny;
 const lookup=new Map(defects.map(entry=>[entry.iy*nx+entry.ix,entry.value]));
 const firstX=area?Math.max(0,Math.floor((area.left-left)/dx)-1):0;
 const firstY=area?Math.max(0,Math.floor((area.bottom-bottom)/dy)-1):0;
 const lastX=area?Math.min(nx-1,Math.ceil((area.right-left)/dx)+1):nx-1;
 const lastY=area?Math.min(ny-1,Math.ceil((area.top-bottom)/dy)+1):ny-1;
 for(let iy=firstY;iy<=lastY;iy++){
  const y=bottom+(iy+0.5)*dy;
  if(area&&(y<area.bottom||y>area.top))continue;
  for(let ix=firstX;ix<=lastX;ix++){
   const x=left+(ix+0.5)*dx;
   if(area&&(x<area.left||x>area.right))continue;
   yield [x,y,lookup.get(iy*nx+ix)??background];
  }
 }
}

function projectLargeMap(conditions){
 const {viewport:v,data,units}=conditions;
 // Bound the number of pixel bins and keep their aspect ratio close to the window's.
 const cols=Math.floor(Math.sqrt(v.budget*v.width/v.height));
 const nx=Math.min(v.budget,Math.max(1,cols)),ny=Math.floor(v.budget/nx);
 const length=nx*ny,bins=new Uint32Array(length),sum=new Float64Array(length);
 const lo=new Float64Array(length).fill(Infinity),hi=new Float64Array(length).fill(-Infinity);
 let count=0,min=Infinity,max=-Infinity,minimumAt=null;
 const points=[];
 for(const [x,y,value] of largeMapPoints(data,v)){
  count++;
  if(value<min){min=value;minimumAt={x,y}}
  max=Math.max(max,value);
  if(count<=v.budget)points.push({x,y,value,count:1});
  const ix=Math.min(nx-1,Math.max(0,Math.floor((x-v.left)/(v.right-v.left)*nx)));
  const iy=Math.min(ny-1,Math.max(0,Math.floor((y-v.bottom)/(v.top-v.bottom)*ny)));
  const i=iy*nx+ix;
  bins[i]++;sum[i]+=value;lo[i]=Math.min(lo[i],value);hi[i]=Math.max(hi[i],value);
 }
 if(!count)throw new RangeError('viewport.empty');
 const mode=count<=v.budget?'points':'aggregate',aggregates=[];
 if(mode==='aggregate'){
  for(let i=0;i<length;i++){
   if(!bins[i])continue;
   const ix=i%nx,iy=Math.floor(i/nx);
   aggregates.push({x:v.left+(ix+0.5)*(v.right-v.left)/nx,y:v.bottom+(iy+0.5)*(v.top-v.bottom)/ny,
    value:v.aggregate==='min'?lo[i]:v.aggregate==='max'?hi[i]:sum[i]/bins[i],count:bins[i],min:lo[i],max:hi[i]});
  }
 }
 const primitives=mode==='points'?points:aggregates;
 const rows=primitives.map(entry=>({...entry,positionUnit:units.position,valueUnit:units.value}));
 const total=data.kind==='grid'?data.nx*data.ny:data.points.length;
 return {format:largeMapReport,conditions,summary:{mode,total,visible:count,drawn:rows.length,min,max,minimumAt,nx,ny},rows};
}

if(typeof module!=='undefined')module.exports={readLargeMap,largeMapPoints,projectLargeMap};
