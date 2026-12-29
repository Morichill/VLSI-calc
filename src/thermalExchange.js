'use strict';

function thermalGrid(spec,key,offset){
 const grid=spec[key];
 const scale=typeof grid?.coordinateUnit==='string'?{m:1,mm:1e-3,um:1e-6}[grid.coordinateUnit]:undefined;
 if(!Number.isFinite(scale))throw new RangeError(key+'.coordinateUnit');
 const edges=(axis,shift)=>{
  const raw=grid[axis];
  if(!Array.isArray(raw)||raw.length<2||raw.length>81)throw new RangeError(key+'.'+axis);
  const values=raw.map(v=>Number.isFinite(v)&&Math.abs(v)<=1e9?v*scale+shift:NaN);
  if(values.some((v,i)=>!Number.isFinite(v)||i>0&&v-values[i-1]<1e-15))throw new RangeError(key+'.'+axis);
  return values;
 };
 const x=edges('xEdges',offset[0]),y=edges('yEdges',offset[1]);
 const nx=x.length-1,ny=y.length-1;
 if(nx*ny>4096)throw new RangeError(key+'.shape');
 return {x,y,nx,ny};
}

function thermalOverlaps(source,target,key){
 const start=source[0],end=source.at(-1),tolerance=(end-start)*1e-10;
 if(Math.abs(target[0]-start)>tolerance||Math.abs(target.at(-1)-end)>tolerance||
    target.length>2&&(target[1]<=start||target.at(-2)>=end))throw new RangeError(key);
 target[0]=start;
 target[target.length-1]=end;
 let index=0;
 return target.slice(1).map((right,j)=>{
  const left=target[j],pieces=[];
  while(source[index+1]<=left)index++;
  for(let i=index;source[i]<right;i++){
   const length=Math.min(source[i+1],right)-Math.max(source[i],left);
   pieces.push({i,length,fraction:length/(source[i+1]-source[i])});
  }
  const center=pieces.find(({i})=>source[i+1]-left>(right-left)/2)??pieces.at(-1);
  return {pieces,center:center.i};
 });
}

function solveThermalExchange(raw){
 if(typeof raw!=='string'||raw.length>48000)throw new RangeError('size');
 let spec;
 try{spec=JSON.parse(raw)}catch{throw new RangeError('JSON')}
 if(spec?.format==='VLSI.thermal-exchange-result/1')spec=spec.conditions;
 if(spec?.format!=='VLSI.thermal-exchange/1')throw new RangeError('format');
 const offset=spec.transform?.translationM;
 if(!Array.isArray(offset)||offset.length!==2||offset.some(v=>!Number.isFinite(v)||Math.abs(v)>1e9))
  throw new RangeError('transform.translationM');
 const source=thermalGrid(spec,'source',offset),target=thermalGrid(spec,'target',[0,0]);
 const rawSource=spec.source;
 if(rawSource.temperatureUnit!=='K'&&rawSource.temperatureUnit!=='degC')throw new RangeError('source.temperatureUnit');
 const offsetK=typeof module==='undefined'?temperatureOffsetK:require('./profileUnits').temperatureOffsetK;
 const kelvin=offsetK(rawSource.temperatureUnit);
 function field(name,shift,min,max){
  const values=rawSource[name];
  if(!Array.isArray(values)||values.length!==source.nx*source.ny||
     values.some(v=>!Number.isFinite(v)||v+shift<min||v+shift>max))throw new RangeError('source.'+name);
  return values.map(v=>v+shift);
 }
 source.temperature=field('temperature',kelvin,0,1e9);
 source.power=field('powerW',0,-1e20,1e20);
 const xOverlaps=thermalOverlaps(source.x,target.x,'target.xEdges extent');
 const yOverlaps=thermalOverlaps(source.y,target.y,'target.yEdges extent');
 const midpoint=(edges,i)=>edges[i]+(edges[i+1]-edges[i])/2;
 const discrepancy=[],rows=[];
 target.temperature=[];
 target.power=[];
 for(const [iy,yOverlap] of yOverlaps.entries()){
  for(const [ix,xOverlap] of xOverlaps.entries()){
   let areaSum=0,thermalSum=0,power=0;
   for(const y of yOverlap.pieces){
    for(const x of xOverlap.pieces){
     const index=y.i*source.nx+x.i,area=x.length*y.length;
     areaSum+=area;
     thermalSum+=source.temperature[index]*area;
     power+=source.power[index]*x.fraction*y.fraction;
    }
   }
   const xM=midpoint(target.x,ix),yM=midpoint(target.y,iy);
   const center=source.temperature[yOverlap.center*source.nx+xOverlap.center];
   const temperature=thermalSum/areaSum,delta=temperature-center;
   target.temperature.push(temperature);
   target.power.push(power);
   discrepancy.push(delta);
   rows.push({ix,iy,xM,yM,temperatureK:temperature,powerW:power,deltaK:delta});
  }
 }
 const sum=values=>values.reduce((total,value)=>total+value,0);
 const sourcePowerW=sum(source.power),targetPowerW=sum(target.power);
 return {format:'VLSI.thermal-exchange-result/1',conditions:spec,source,target,translationM:offset,discrepancy,rows,
  sourcePowerW,targetPowerW,powerResidualW:targetPowerW-sourcePowerW};
}

if(typeof module!=='undefined'&&module.exports)module.exports={solveThermalExchange};
