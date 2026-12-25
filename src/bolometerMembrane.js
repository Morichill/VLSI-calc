'use strict';

function readBolometerMembrane(raw){
 if(typeof raw!=='string'||raw.length>48000)throw Error('size');
 const p=JSON.parse(raw);
 if(p?.format!=='VLSI.bolometer-membrane/1')throw Error('format');
 function field(value,min,max,key,integer=false){
  if(!Number.isFinite(value)||value<min||value>max||(integer&&!Number.isInteger(value)))throw Error(key);
  return value;
 }
 function node(value,key){
  if(value!=='absorber'&&value!=='sensor')throw Error(key);
  return value;
 }
 const widthUm=field(p.widthUm,.1,10000,'widthUm'),lengthUm=field(p.lengthUm,.1,10000,'lengthUm');
 const ambientK=field(p.ambientK,150,700,'ambientK');
 const couplingWK=field(p.couplingWK,1e-12,1,'couplingWK');
 const otherLossWK={
  absorber:field(p.otherLossWK?.absorber,0,1,'otherLossWK.absorber'),
  sensor:field(p.otherLossWK?.sensor,0,1,'otherLossWK.sensor')
 };
 if(!Array.isArray(p.layers)||p.layers.length<2||p.layers.length>16)throw Error('layers');
 const layers=p.layers.map((l,i)=>{
  const key='layers.'+i;
  return {node:node(l?.node,key+'.node'),thicknessNm:field(l?.thicknessNm,1,1e5,key+'.thicknessNm'),
   heatCapacityJm3K:field(l?.heatCapacityJm3K,1e4,1e8,key+'.heatCapacityJm3K'),
   n:field(l?.n,.1,20,key+'.n'),k:field(l?.k,0,20,key+'.k')};
 });
 if(new Set(layers.map(l=>l.node)).size!==2)throw Error('layers.node');
 if(!Array.isArray(p.supports)||p.supports.length<1||p.supports.length>16)throw Error('supports');
 const supports=p.supports.map((s,i)=>{
  const key='supports.'+i;
  return {node:node(s?.node,key+'.node'),count:field(s?.count,1,32,key+'.count',true),
   widthUm:field(s?.widthUm,.01,1000,key+'.widthUm'),thicknessUm:field(s?.thicknessUm,.01,1000,key+'.thicknessUm'),
   lengthUm:field(s?.lengthUm,.1,10000,key+'.lengthUm'),conductivityWmK:field(s?.conductivityWmK,.001,1000,key+'.conductivityWmK')};
 });
 if(!Array.isArray(p.spectrum)||p.spectrum.length<2||p.spectrum.length>500)throw Error('spectrum');
 const spectrum=p.spectrum.map((s,i)=>{
  const key='spectrum.'+i;
  const wavelengthUm=field(s?.wavelengthUm,.2,100,key+'.wavelengthUm');
  if(i&&wavelengthUm<=p.spectrum[i-1].wavelengthUm)throw Error(key+'.wavelengthUm');
  return {wavelengthUm,irradianceWm2Um:field(s?.irradianceWm2Um,0,1e8,key+'.irradianceWm2Um')};
 });
 const band=p.calibrationBand;
 const minHz=field(band?.minHz,.001,1e7,'calibrationBand.minHz');
 const maxHz=field(band?.maxHz,minHz,1e7,'calibrationBand.maxHz');
 if(maxHz<=minHz)throw Error('calibrationBand.maxHz');
 return {format:p.format,widthUm,lengthUm,ambientK,couplingWK,otherLossWK,layers,supports,spectrum,
  calibrationBand:{minHz,maxHz,points:field(band?.points,3,121,'calibrationBand.points',true)}};
}

function solveBolometerMembrane(raw){
 const conditions=readBolometerMembrane(raw);
 const {widthUm,lengthUm,ambientK,couplingWK:g,otherLossWK,layers,supports,spectrum,calibrationBand}=conditions;
 const areaM2=widthUm*lengthUm*1e-12;
 const thermalLayers=layers.map(l=>({node:l.node,heatCapacityJK:areaM2*l.thicknessNm*1e-9*l.heatCapacityJm3K}));
 const sumNode=(rows,node,key)=>rows.reduce((sum,row)=>sum+(row.node===node?row[key]:0),0);
 const Ca=sumNode(thermalLayers,'absorber','heatCapacityJK'),Cs=sumNode(thermalLayers,'sensor','heatCapacityJK');
 const legs=supports.map(s=>({node:s.node,conductanceWK:s.count*s.conductivityWmK*s.widthUm*s.thicknessUm/s.lengthUm*1e-6}));
 const Ga=sumNode(legs,'absorber','conductanceWK')+otherLossWK.absorber;
 const Gs=sumNode(legs,'sensor','conductanceWK')+otherLossWK.sensor;
 const det=Ga*Gs+g*(Ga+Gs),a=Ga+g,b=Gs+g;
 const aa=a/Ca,bb=b/Cs;
 const fast=(aa+bb+Math.hypot(aa-bb,2*g/Math.sqrt(Ca*Cs)))/2;
 const slow=det/(Ca*Cs*fast);
 const modes=[{timeS:1/slow,cornerHz:slow/(2*Math.PI)},{timeS:1/fast,cornerHz:fast/(2*Math.PI)}];

 const opticalStack=layers.map(l=>[l.thicknessNm,l.n,l.k]);
 const rows=spectrum.map(({wavelengthUm,irradianceWm2Um})=>{
  const absorption={absorber:0,sensor:0};
  const {R,T}=nqOptics(opticalStack,wavelengthUm*1000,0,1,'s',false,(i,evaluate)=>{
   const l=layers[i];
   if(l.k)absorption[l.node]+=Math.max(0,evaluate(0).flux-evaluate(l.thicknessNm).flux);
  });
  const absorptance=absorption.absorber+absorption.sensor;
  if(Math.abs(R+T+absorptance-1)>1e-8)throw Error('optical balance');
  const spectralPowerWUm=areaM2*irradianceWm2Um;
  return {wavelengthUm,irradianceWm2Um,reflectance:R,transmittance:T,absorptance,
   absorberFraction:absorption.absorber,sensorFraction:absorption.sensor,
   absorberWUm:spectralPowerWUm*absorption.absorber,sensorWUm:spectralPowerWUm*absorption.sensor,
   sensorDcKPerW:(g*absorption.absorber+a*absorption.sensor)/det};
 });
 const incidentW=areaM2*nqIntegral(rows,'wavelengthUm','irradianceWm2Um');
 const absorbed={absorber:nqIntegral(rows,'wavelengthUm','absorberWUm'),sensor:nqIntegral(rows,'wavelengthUm','sensorWUm')};
 const absorbedW=absorbed.absorber+absorbed.sensor;
 const absorberRiseK=(b*absorbed.absorber+g*absorbed.sensor)/det;
 const sensorRiseK=(g*absorbed.absorber+a*absorbed.sensor)/det;
 const heatLosses=legs.map((l,i)=>({path:'support',index:i+1,node:l.node,
  conductanceWK:l.conductanceWK,powerW:l.conductanceWK*(l.node==='absorber'?absorberRiseK:sensorRiseK)}));
 heatLosses.push({path:'other',index:null,node:'absorber',conductanceWK:otherLossWK.absorber,powerW:otherLossWK.absorber*absorberRiseK},
  {path:'other',index:null,node:'sensor',conductanceWK:otherLossWK.sensor,powerW:otherLossWK.sensor*sensorRiseK});
 const balanceW=absorbedW-heatLosses.reduce((sum,l)=>sum+l.powerW,0);
 const calibration=Array.from({length:calibrationBand.points},(_,i)=>{
  const {minHz,maxHz,points}=calibrationBand;
  const frequencyHz=i===points-1?maxHz:minHz*(maxHz/minHz)**(i/(points-1)),w=2*Math.PI*frequencyHz;
  const H=ncDiv([g*absorbed.absorber+a*absorbed.sensor,w*Ca*absorbed.sensor],
   [det-w*w*Ca*Cs,w*(a*Cs+b*Ca)]);
  const sensorAmplitudeK=Math.hypot(...H);
  return {frequencyHz,sensorAmplitudeK,sensorPhaseDeg:sensorAmplitudeK?Math.atan2(H[1],H[0])*180/Math.PI:null,
   sensorKPerW:incidentW?sensorAmplitudeK/incidentW:null};
 });
 return {format:'VLSI.bolometer-membrane-result/1',conditions,
  units:{wavelengthUm:'um',incidentW:'W',absorbedW:'W',temperatureK:'K',sensorDcKPerW:'K/W',
   timeS:'s',frequencyHz:'Hz',heatCapacityJK:'J/K',conductanceWK:'W/K'},
  network:{areaM2,couplingWK:g,heatCapacityJK:{absorber:Ca,sensor:Cs},thermalLayers,
   ambientConductanceWK:{absorber:Ga,sensor:Gs}},
  modes,incidentW,absorbedW,absorbed,absorberRiseK,sensorRiseK,sensorTemperatureK:ambientK+sensorRiseK,
  largeTemperatureRise:Math.max(absorberRiseK,sensorRiseK)>.1*ambientK,heatLosses,balanceW,calibration,rows};
}
