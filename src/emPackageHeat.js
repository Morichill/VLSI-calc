'use strict';

function emHeatGrid(grid){
 const unit=grid?.coordinateUnit,scales={m:1,mm:1e-3,um:1e-6};
 if(typeof unit!=='string'||!Object.hasOwn(scales,unit))throw new RangeError('grid.coordinateUnit');
 const axes=['x','y','z'].map(axis=>{
  const key=axis+'Edges',values=grid[key];
  if(!Array.isArray(values)||values.length<2||values.length>61||
     values.some((v,i)=>!Number.isFinite(v)||Math.abs(v)>1e6||i&&v<=values[i-1]))throw new RangeError('grid.'+key);
  const edges=values.map(v=>v*scales[unit]);
  if(edges.some((v,i)=>i&&v-edges[i-1]<1e-12))throw new RangeError('grid.'+key);
  return edges;
 });
 const [dx,dy,dz]=axes.map(edges=>edges.slice(1).map((right,i)=>right-edges[i]));
 const shape=[dx.length,dy.length,dz.length];
 if(dx.length*dy.length*dz.length>4096)throw new RangeError('grid.shape');
 const volumes=dz.flatMap(h=>dy.flatMap(w=>dx.map(l=>l*w*h)));
 const [xEdgesM,yEdgesM,zEdgesM]=axes;
 return {xEdgesM,yEdgesM,zEdgesM,shape,volumes};
}

function solveEmPackageHeat(raw){
 let input;
 if(typeof raw!=='string'||raw.length>48000)throw new RangeError('size');
 try{input=JSON.parse(raw)}catch{throw new RangeError('JSON')}
 if(input?.format==='VLSI.em-package-heat-result/1')input=input.conditions;
 if(input?.format!=='VLSI.em-package-heat/1')throw new RangeError('format');
 const {volumes,...grid}=emHeatGrid(input.grid),count=volumes.length;
 const sum=values=>values.reduce((total,value)=>total+value,0);
 const number=(v,min,max,key)=>{
  if(!Number.isFinite(v)||v<min||v>max)throw new RangeError(key);
  return v;
 };
 const field=(values,max,key)=>{
  if(!Array.isArray(values)||values.length!==count||
     values.some(v=>!Number.isFinite(v)||v<0||v>max))throw new RangeError(key);
  return values;
 };
 const label=(value,key)=>{
  if(typeof value!=='string'||!value.trim()||value.length>80)throw new RangeError(key);
  return value.trim();
 };
 const cal=input.calibration;
 const ambientK=number(cal?.ambientK,1,1e5,'calibration.ambientK');
 const sensor=label(cal.sensor,'calibration.sensor');
 const minAbsorbedW=number(cal.minAbsorbedW,0,8e9,'calibration.minAbsorbedW');
 const maxAbsorbedW=number(cal.maxAbsorbedW,minAbsorbedW,8e9,'calibration.maxAbsorbedW');
 const minFrequencyHz=number(cal.minFrequencyHz,1,1e15,'calibration.minFrequencyHz');
 const maxFrequencyHz=number(cal.maxFrequencyHz,minFrequencyHz,1e15,'calibration.maxFrequencyHz');
 const response=field(cal.responseKPerW,1e9,'calibration.responseKPerW');
 if(!Array.isArray(input.ports)||input.ports.length<1||input.ports.length>8)throw new RangeError('ports');

 const ids=new Set(),power=Array(count).fill(0);
 const ports=input.ports.map((p,i)=>{
  const key='ports['+i+'].';
  const id=label(p?.id,key+'id');
  if(ids.has(id))throw new RangeError(key+'id');
  ids.add(id);
  const incidentW=number(p.incidentW,0,1e9,key+'incidentW');
  const frequencyHz=number(p.frequencyHz,1,1e15,key+'frequencyHz');
  const absorption=number(p.absorbedFraction,0,1,key+'absorbedFraction');
  const weights=field(p.relativeDensity,1e100,key+'relativeDensity');
  const peak=Math.max(...weights),absorbedW=incidentW*absorption;
  if(absorbedW>0&&peak===0)throw new RangeError(key+'relativeDensity integral');
  let deltaK=0;
  if(absorbedW>0){
   // Normalize a relative density by its volume integral to obtain cell powers.
   const weightedVolumes=weights.map((value,j)=>(value/peak)*volumes[j]);
   const integral=sum(weightedVolumes);
   for(const [j,weight] of weightedVolumes.entries()){
    const watts=absorbedW*(weight/integral);
    power[j]+=watts;
    deltaK+=watts*response[j];
   }
  }
  return {id,frequencyHz,incidentW,absorbedW,deltaK};
 });
 const sourceWm3=power.map((watts,i)=>watts/volumes[i]);
 const absorbedW=sum(ports.map(p=>p.absorbedW)),incidentW=sum(ports.map(p=>p.incidentW));
 const integratedW=sum(sourceWm3.map((q,i)=>q*volumes[i]));
 const withinRoundoff=(a,b)=>a-b<=8*Number.EPSILON*Math.max(a,b);
 const powerInRange=withinRoundoff(minAbsorbedW,absorbedW)&&withinRoundoff(absorbedW,maxAbsorbedW);
 const frequencyInRange=ports.every(p=>p.absorbedW===0||p.frequencyHz>=minFrequencyHz&&p.frequencyHz<=maxFrequencyHz);
 const temperatureK=powerInRange&&frequencyInRange?ambientK+sum(ports.map(p=>p.deltaK)):null;
 if(temperatureK===null)for(const p of ports)p.deltaK=null;
 return {format:'VLSI.em-package-heat-result/1',conditions:input,grid,sourceWm3,cellPowerW:power,ports,
  calibration:{sensor,ambientK,minAbsorbedW,maxAbsorbedW,minFrequencyHz,maxFrequencyHz,powerInRange,frequencyInRange,temperatureK},
  incidentW,absorbedW,integratedW,residualW:integratedW-absorbedW,
  rows:sourceWm3.map((q,i)=>({cell:i,volumeM3:volumes[i],powerW:power[i],sourceWm3:q}))};
}

function emHeatVtr(result){
 const {grid,sourceWm3,cellPowerW,absorbedW,calibration}=result;
 const extent=grid.shape.map(n=>'0 '+n).join(' ');
 const array=(name,data,attrs='')=>'<DataArray type="Float64" Name="'+name+'" format="ascii"'+attrs+'>'+
  data.join(' ')+'</DataArray>';
 const field=(name,data)=>array(name,data,' NumberOfTuples="'+data.length+'"');
 return [
  '<?xml version="1.0"?>',
  '<VTKFile type="RectilinearGrid" version="0.1" byte_order="LittleEndian">',
  '<RectilinearGrid WholeExtent="'+extent+'">',
  '<FieldData>',
  field('absorbed_power_W',[absorbedW]),
  field('port_incident_power_W',result.ports.map(p=>p.incidentW)),
  field('port_absorbed_power_W',result.ports.map(p=>p.absorbedW)),
  field('port_frequency_Hz',result.ports.map(p=>p.frequencyHz)),
  field('ambient_temperature_K',[calibration.ambientK]),
  field('calibration_absorbed_power_range_W',[calibration.minAbsorbedW,calibration.maxAbsorbedW]),
  field('calibration_frequency_range_Hz',[calibration.minFrequencyHz,calibration.maxFrequencyHz]),
  '</FieldData>',
  '<Piece Extent="'+extent+'">',
  '<CellData Scalars="heat_source_W_m3">',
  array('heat_source_W_m3',sourceWm3),
  array('cell_power_W',cellPowerW),
  '</CellData>',
  '<Coordinates>',
  array('x_edges_m',grid.xEdgesM),
  array('y_edges_m',grid.yEdgesM),
  array('z_edges_m',grid.zEdgesM),
  '</Coordinates>',
  '</Piece>',
  '</RectilinearGrid>',
  '</VTKFile>',
  ''
 ].join('\n');
}

if(typeof module!=='undefined'&&module.exports)module.exports={solveEmPackageHeat,emHeatVtr};
