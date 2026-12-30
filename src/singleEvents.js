'use strict';

const singleEventFormat='VLSI.single-events/1';
const singleEventResultFormat='VLSI.single-events-result/1';
const singleEventLetUnit='MeV.cm2/mg';
const singleEventFluxUnit='cm^-2.s^-1.perLET';

function singleEventProjection({sizeUm,anglesDeg,beam}){
 const rotation=typeof module==='undefined'?voxelRotation:require('./voxelOverlap').voxelRotation;
 const matrix=rotation(anglesDeg);
 const length=Math.hypot(...beam),direction=beam.map(v=>v/length);
 const localDirection=direction.map((_,axis)=>matrix.reduce((sum,row,i)=>sum+row[axis]*direction[i],0));
 const [x,y,z]=sizeUm;
 const projectedUm2=Math.abs(localDirection[0])*y*z+Math.abs(localDirection[1])*x*z+Math.abs(localDirection[2])*x*y;
 const volumeUm3=x*y*z;
 return {matrix,direction,localDirection,projectedCm2:projectedUm2*1e-8,volumeUm3,meanChordUm:volumeUm3/projectedUm2};
}

function readSingleEvents(raw){
 const schema=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const {check,id,source}=schema;
 const input=schema.read(raw,singleEventFormat,singleEventResultFormat);
 function scalar(value,lo,hi,path){
  check(Number.isFinite(value)&&value>=lo&&value<=hi,path);
  return value;
 }
 function vector(value,lo,hi,path){
  check(Array.isArray(value)&&value.length===3,path);
  return value.map((v,i)=>scalar(v,lo,hi,path+'['+i+']'));
 }
 const g=input.geometry??{};
 const geometry={id:id(g.id,'geometry.id'),sizeUm:vector(g.sizeUm,1e-4,1e6,'geometry.sizeUm'),
  anglesDeg:vector(g.anglesDeg,-360,360,'geometry.anglesDeg'),beam:vector(g.beam,-1e6,1e6,'geometry.beam')};
 check(Math.hypot(...geometry.beam)>=1e-12,'geometry.beam');
 const projection=singleEventProjection(geometry);
 const field=input.spectrum??{},table=input.crossSection??{};
 const spectrumSource=source(field.source,'spectrum.source'),crossSectionSource=source(table.source,'crossSection.source');
 check(field.letUnit===singleEventLetUnit,'spectrum.letUnit');
 check(field.fluxUnit===singleEventFluxUnit,'spectrum.fluxUnit');
 check(table.letUnit===singleEventLetUnit,'crossSection.letUnit');
 check(table.areaUnit==='cm2','crossSection.areaUnit');
 check(table.geometryId===geometry.id,'crossSection.geometryId');
 check(['SEU','SET','SEL'].includes(table.event),'crossSection.event');
 check(Array.isArray(field.bands)&&field.bands.length>=1&&field.bands.length<=160,'spectrum.bands');
 const bands=field.bands.map((v,i)=>{
  const path='spectrum.bands['+i+']';
  const lowLET=scalar(v?.lowLET,0,1e6,path+'.lowLET'),highLET=scalar(v.highLET,lowLET,1e6,path+'.highLET');
  check(highLET-lowLET>=1e-9,path+'.highLET');
  if(i)check(lowLET>=field.bands[i-1].highLET,path+'.lowLET');
  return {lowLET,highLET,fluxDensity:scalar(v.fluxDensity,0,1e18,path+'.fluxDensity'),
   fluxStd:scalar(v.fluxStd,0,1e18,path+'.fluxStd')};
 });
 check(Array.isArray(table.points)&&table.points.length>=2&&table.points.length<=160,'crossSection.points');
 const points=table.points.map((v,i)=>{
  const path='crossSection.points['+i+']',letValue=scalar(v?.let,0,1e6,path+'.let');
  if(i)check(letValue-table.points[i-1].let>=1e-9,path+'.let');
  return {let:letValue,areaCm2:scalar(v.areaCm2,0,projection.projectedCm2*(1+1e-10),path+'.areaCm2'),
   areaStdCm2:scalar(v.areaStdCm2,0,1e6,path+'.areaStdCm2')};
 });
 const range=table.verifiedLET;
 check(Array.isArray(range)&&range.length===2,'crossSection.verifiedLET');
 const start=scalar(range[0],points[0].let,points.at(-1).let,'crossSection.verifiedLET[0]');
 const end=scalar(range[1],start,points.at(-1).let,'crossSection.verifiedLET[1]');
 check(end-start>=1e-9,'crossSection.verifiedLET');
 return {
  conditions:{format:singleEventFormat,source:source(input.source),geometry,
   spectrum:{source:spectrumSource,letUnit:singleEventLetUnit,fluxUnit:singleEventFluxUnit,bands},
   crossSection:{source:crossSectionSource,geometryId:geometry.id,event:table.event,letUnit:singleEventLetUnit,
    areaUnit:'cm2',verifiedLET:[start,end],points}},
  projection
 };
}

function singleEventWeights(points,lo,hi){
 const weights=new Float64Array(points.length);
 for(let i=0;i<points.length-1;i++){
  const left=points[i].let,right=points[i+1].let;
  const a=Math.max(left,lo),b=Math.min(right,hi);
  if(b<=a)continue;
  const rightWeight=(b-a)*((a-left)+(b-left))/(2*(right-left));
  weights[i]+=b-a-rightWeight;
  weights[i+1]+=rightWeight;
 }
 return weights;
}

function solveSingleEvents(raw){
 const {conditions,projection}=readSingleEvents(raw);
 const {source,spectrum,crossSection}=conditions;
 const {event,points,verifiedLET:[start,end]}=crossSection;
 const weightedFlux=new Float64Array(points.length);
 let ratePerS=0,beamFlux=0,coveredFlux=0,excludedFlux=0,fluxVariance=0,productVariance=0;
 let hasCovered=false,hasExcluded=false;
 const rows=spectrum.bands.map(({lowLET,highLET,fluxDensity,fluxStd},i)=>{
  const a=Math.max(lowLET,start),b=Math.min(highLET,end),coveredLET=Math.max(0,b-a);
  const excludedLET=highLET-lowLET-coveredLET;
  const weights=singleEventWeights(points,a,b);
  let areaIntegral=0,nodeVariance=0;
  for(let j=0;j<points.length;j++){
   const k=weights[j],point=points[j];
   areaIntegral+=k*point.areaCm2;
   nodeVariance+=(k*point.areaStdCm2)**2;
   weightedFlux[j]+=k*fluxDensity;
  }
  const fluxVar=(areaIntegral*fluxStd)**2,mixedVar=nodeVariance*fluxStd**2;
  const bandRate=areaIntegral*fluxDensity;
  const width=highLET-lowLET;
  beamFlux+=width*fluxDensity;coveredFlux+=coveredLET*fluxDensity;excludedFlux+=excludedLET*fluxDensity;
  ratePerS+=bandRate;fluxVariance+=fluxVar;productVariance+=mixedVar;
  if(fluxDensity>0||fluxStd>0){
   if(coveredLET>0)hasCovered=true;
   if(excludedLET>0)hasExcluded=true;
  }
  return {band:i+1,sourceId:source.id,sourceRevision:source.revision,event,
   spectrumId:spectrum.source.id,spectrumRevision:spectrum.source.revision,
   crossSectionId:crossSection.source.id,crossSectionRevision:crossSection.source.revision,
   lowLET,highLET,verifiedLowLET:coveredLET? a:null,verifiedHighLET:coveredLET?b:null,
   fluxDensity,fluxStd,coveredFlux:coveredLET*fluxDensity,excludedFlux:excludedLET*fluxDensity,
   meanAreaCm2:coveredLET?areaIntegral/coveredLET:null,
   ratePerS:bandRate,stdPerS:Math.sqrt(fluxVar+mixedVar+nodeVariance*fluxDensity**2)};
 });
 // A cross-section node influences every neighboring band. Accumulate its
 // gradient before squaring, and include the independent flux × area term.
 const crossSectionVariance=points.reduce((sum,p,j)=>sum+(p.areaStdCm2*weightedFlux[j])**2,0);
 const stdPerS=Math.sqrt(crossSectionVariance+fluxVariance+productVariance);
 const status=hasExcluded?(hasCovered?'partial':'outside'):'ok';
 const estimate=status==='outside'?null:{ratePerS,stdPerS,lowPerS:Math.max(0,ratePerS-1.959963984540054*stdPerS),
  highPerS:ratePerS+1.959963984540054*stdPerS,
  variance:{crossSection:crossSectionVariance,flux:fluxVariance,product:productVariance}};
 return {format:singleEventResultFormat,method:'linear-cross-section-by-let',status,conditions,projection,
  units:{length:'um',volume:'um3',let:singleEventLetUnit,fluxDensity:singleEventFluxUnit,
   flux:'cm^-2.s^-1',area:'cm2',rate:'s^-1',variance:'s^-2'},
  uncertainty:{method:'independent-inputs-bilinear-variance',display:'normal-95',level:.95},
  beamFlux,coveredFlux,excludedFlux,coverageFraction:beamFlux?coveredFlux/beamFlux:null,estimate,rows};
}

if(typeof module!=='undefined')module.exports={solveSingleEvents};
