'use strict';

const materialPacketLimit=48000;
const passportScale=typeof module==='undefined'?shiftDecimalExponent:require('./profileUnits').shiftDecimalExponent;
const passportProperties={
 density:{unit:'kg/m^3',powers:{'g/cm^3':3}},
 thermalConductivity:{unit:'W/(m*K)',powers:{'W/(cm*K)':2}},
 heatCapacity:{unit:'J/(kg*K)',powers:{'J/(g*K)':3,'kJ/(kg*K)':3}},
 expansion:{unit:'1/K',powers:{'ppm/K':-6}},
 elasticModulus:{unit:'Pa',powers:{MPa:6,GPa:9}},
 electricalResistivity:{unit:'Ohm*m',powers:{'Ohm*cm':-2}}
};
function passportCheck(condition,field){
 if(!condition)throw new RangeError(field);
}
function passportText(value,field,max=240){
 passportCheck(typeof value==='string'&&value.trim().length>0&&value.length<=max&&!/[\x00-\x1f\x7f]/.test(value),field);
 return value;
}
function passportId(value,field){
 passportCheck(typeof value==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,47}$/.test(value),field);
 return value;
}
function passportList(value,field,min,max){
 passportCheck(Array.isArray(value)&&value.length>=min&&value.length<=max,field);
 return value;
}
function passportNumber(value,field,lo,hi){
 passportCheck(Number.isFinite(value)&&value>=lo&&value<=hi,field);
 return value;
}
function passportKelvin(value,unit,field){
 passportCheck(unit==='K'||unit==='degC',field+'.unit');
 const offset=typeof module==='undefined'?temperatureOffsetK:require('./profileUnits').temperatureOffsetK;
 const k=unit==='K'?value:value+offset(unit);
 passportCheck(Number.isFinite(value),field);
 return passportNumber(k,field,0,50000);
}
function passportPressure(input,field){
 const powers={Pa:0,kPa:3,MPa:6,bar:5};
 passportCheck(typeof input?.unit==='string'&&Object.hasOwn(powers,input.unit),field+'.unit');
 const p=passportNumber(input.value,field+'.value',0,1e12);
 return passportNumber(passportScale(p,powers[input.unit]),field+'.value',0,1e12);
}

function normalizePassport(passport,field){
 passportCheck(passport?.format==='VLSI.material-passport/1',field+'.format');
 passportId(passport.material,field+'.material');
 passportText(passport.formula,field+'.formula',64);
 passportCheck(Number.isSafeInteger(passport.revision)&&passport.revision>0,field+'.revision');
 const pressurePa=passportPressure(passport.pressure,field+'.pressure');
 const phases=new Map(),properties=new Map(),transitions=new Map();
 for(const [i,phase] of passportList(passport.phases,field+'.phases',1,12).entries()){
  const path=field+'.phases['+i+']',id=passportId(phase?.id,path+'.id'),temperatureUnit=phase.temperatureUnit;
  passportCheck(!phases.has(id),path+'.id');
  passportCheck(temperatureUnit==='K'||temperatureUnit==='degC',path+'.temperatureUnit');
  passportList(phase.range,path+'.range',2,2);
  const range=phase.range.map((v,j)=>passportKelvin(v,temperatureUnit,path+'.range['+j+']'));
  passportCheck(range[0]<=range[1],path+'.range');
  phases.set(id,range);
  const seen=new Set();
  for(const [j,property] of passportList(phase.properties,path+'.properties',0,12).entries()){
   const key=path+'.properties['+j+']',kind=property?.kind;
   passportCheck(typeof kind==='string'&&Object.hasOwn(passportProperties,kind)&&!seen.has(kind),key+'.kind');
   seen.add(kind);
   const canonical=passportProperties[kind],source=passportText(property.source,key+'.source');
   const unit=property.unit;
   passportCheck(typeof unit==='string'&&(unit===canonical.unit||Object.hasOwn(canonical.powers,unit)),key+'.unit');
   const power=unit===canonical.unit?0:canonical.powers[unit];
   const points=[];
   for(const [p,point] of passportList(property.table,key+'.table',1,128).entries()){
    const item=key+'.table['+p+']';
    passportList(point,item,2,2);
    const t=passportKelvin(point[0],temperatureUnit,item+'[0]');
    passportCheck(t>=range[0]&&t<=range[1]&&(!p||t>points[p-1][0]),item+'[0]');
    const v=passportNumber(point[1],item+'[1]',kind==='expansion'?-1e18:Number.MIN_VALUE,1e18);
    const converted=passportScale(v,power);
    passportCheck(Number.isFinite(converted)&&(converted!==0||v===0),item+'[1]');
    points.push([t,converted]);
   }
   properties.set(id+':'+kind,{phase:id,kind,unit:canonical.unit,source,points});
  }
 }
 for(const [i,tr] of passportList(passport.transitions,field+'.transitions',0,32).entries()){
  const key=field+'.transitions['+i+']';
  const from=phases.get(tr?.from),to=phases.get(tr?.to);
  passportCheck(!!from,key+'.from');
  passportCheck(!!to&&tr.from!==tr.to,key+'.to');
  const id=tr.from+'>'+tr.to;
  passportCheck(!transitions.has(id),key+'.to');
  const temperatureK=passportKelvin(tr.temperature,tr.unit,key+'.temperature');
  passportCheck([from,to].every(([lo,hi])=>temperatureK>=lo&&temperatureK<=hi),key+'.temperature');
  transitions.set(id,{from:tr.from,to:tr.to,temperatureK,source:passportText(tr.source,key+'.source')});
 }
 return {pressurePa,phases,properties,transitions};
}
function passportValue(points,t){
 if(t<points[0][0]||t>points.at(-1)[0])return null;
 const i=points.findIndex(([temperature])=>temperature>=t),[hi,b]=points[i];
 if(hi===t)return b;
 const [lo,a]=points[i-1];
 const fraction=(t-lo)/(hi-lo);
 return (1-fraction)*a+fraction*b;
}
function passportKeys(a,b){return [...new Set([...a.keys(),...b.keys()])].sort()}
function passportCompareProperties(left,right,t){
 return passportKeys(left,right).map(id=>{
  const a=left.get(id),b=right.get(id),{phase,kind,unit}=a??b;
  const old=a?passportValue(a.points,t):null,current=b?passportValue(b.points,t):null;
  let coverage=null;
  if(a&&b){
   const lo=Math.max(a.points[0][0],b.points[0][0]),hi=Math.min(a.points.at(-1)[0],b.points.at(-1)[0]);
   if(lo<=hi)coverage=[lo,hi];
  }
  const compared=old!==null&&current!==null;
  const status=!a?'added':!b?'removed':!coverage?'no-overlap':compared?'compared':'out-of-range';
  return {phase,kind,unit,old,current,delta:compared?current-old:null,coverage,status,
   oldSource:a?.source??null,newSource:b?.source??null};
 });
}
function passportCompareTransitions(left,right){
 return passportKeys(left,right).map(id=>{
  const a=left.get(id),b=right.get(id),{from,to}=a??b;
  return {from,to,old:a?.temperatureK??null,current:b?.temperatureK??null,
   delta:a&&b?b.temperatureK-a.temperatureK:null,oldSource:a?.source??null,newSource:b?.source??null};
 });
}
function compareMaterialPacket(raw){
 passportCheck(typeof raw==='string'&&new TextEncoder().encode(raw).length<=materialPacketLimit,'size');
 let packet;
 try{packet=JSON.parse(raw.replace(/^\uFEFF/,''))}catch{throw new RangeError('JSON')}
 passportCheck(packet?.format==='VLSI.material-packet/1','format');
 const t=passportNumber(packet.temperatureK,'temperatureK',0,50000);
 const a=normalizePassport(packet.left,'left'),b=normalizePassport(packet.right,'right');
 passportCheck(packet.left.material===packet.right.material,'right.material');
 passportCheck(packet.left.formula===packet.right.formula,'right.formula');
 passportCheck(a.pressurePa===b.pressurePa,'right.pressure');
 const phases=passportKeys(a.phases,b.phases).map(id=>({id,old:a.phases.get(id)??null,current:b.phases.get(id)??null}));
 return {packet,pressurePa:a.pressurePa,rows:passportCompareProperties(a.properties,b.properties,t),
  transitions:passportCompareTransitions(a.transitions,b.transitions),phases};
}
function readRouteMaterialPacket(packet){
 return packet==null?undefined:compareMaterialPacket(JSON.stringify(packet)).packet;
}
if(typeof module!=='undefined')module.exports={compareMaterialPacket,readRouteMaterialPacket};
