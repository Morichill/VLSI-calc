'use strict';

const profileUnitsFormat='VLSI.profile-units/1';
const profileUnitCatalog={
 um:{dimension:'length',power:-6,label:'µm'},
 nm:{dimension:'length',power:-9,label:'nm'},
 mm:{dimension:'length',power:-3,label:'mm'},
 m:{dimension:'length',power:0,label:'m'},
 'cm^-3':{dimension:'number-density',power:6,label:'cm⁻³'},
 'm^-3':{dimension:'number-density',power:0,label:'m⁻³'}
};
// Keep the values of existing import selectors and saved import schemas.
const profileUnitSelectors={
 x:new Map([['1','um'],['0.001','nm'],['1000','mm'],['1000000','m']]),
 y:new Map([['1','cm^-3'],['1e-6','m^-3']])
};
const profileUnitTargets={x:{dimension:'length',displayUnit:'um'},y:{dimension:'number-density',displayUnit:'cm^-3'}};

function temperatureOffsetK(unit){return unit==='degC'?273.15:0}

function profileUnitOptions(axis){
 return Array.from(profileUnitSelectors[axis],([key,unit])=>[key,profileUnitCatalog[unit].label]);
}

function checkProfileUnits(units){
 const result={};
 for(const [axis,target] of Object.entries(profileUnitTargets)){
  const {dimension,sourceUnit,displayUnit}=units?.[axis]??{};
  if(dimension!==target.dimension)throw Error('units.'+axis+'.dimension');
  if(!Object.hasOwn(profileUnitCatalog,sourceUnit)||profileUnitCatalog[sourceUnit].dimension!==dimension){
   throw Error('units.'+axis+'.sourceUnit');
  }
  if(displayUnit!==target.displayUnit)throw Error('units.'+axis+'.displayUnit');
  result[axis]={dimension,sourceUnit,displayUnit};
 }
 return result;
}

function profileUnitsForImport(x,y){
 return checkProfileUnits(Object.fromEntries(Object.entries({x,y}).map(([axis,value])=>
  [axis,{...profileUnitTargets[axis],sourceUnit:profileUnitSelectors[axis].get(value)}])));
}

const profileMagnitude=({sourceUnit,displayUnit})=>profileUnitCatalog[sourceUnit].power-profileUnitCatalog[displayUnit].power;
const profileScale=descriptor=>10**profileMagnitude(descriptor);

// Shift the exponent before converting to float to avoid an extra rounding step.
function shiftDecimalExponent(value,power){
 if(power===0)return value;
 const [mantissa,exponent='0']=String(value).split('e');
 return Number(mantissa+'e'+(Number(exponent)+power));
}

function profileConverter(units){
 const descriptors=checkProfileUnits(units);
 const powers=Object.fromEntries(Object.entries(descriptors).map(([axis,v])=>[axis,profileMagnitude(v)]));
 return (row,key='source')=>{
  const result={};
  for(const field of ['x','y','minus','plus']){
   const value=row?.[field];
   if((field==='minus'||field==='plus')&&value===null){result[field]=null;continue}
   if(!Number.isFinite(value)||((field==='minus'||field==='plus')&&value<0))throw Error(key+'.'+field);
   const power=powers[field==='x'?'x':'y'];
   const converted=shiftDecimalExponent(value,power);
   if(!Number.isFinite(converted))throw Error(key+'.'+field);
   result[field]=converted;
  }
  return result;
 };
}

function readProfileUnitReport(raw){
 const report=JSON.parse(raw);
 if(report?.format!==profileUnitsFormat)throw Error('format');
 const units=checkProfileUnits(report.units),convert=profileConverter(units);
 if(!Array.isArray(report.rows)||!report.rows.length)throw Error('rows');
 for(const [i,row] of report.rows.entries()){
  const key='rows.'+i;
  if(!['','<','>','≤','≥'].includes(row?.limit))throw Error(key+'.limit');
  for(const [field,value] of Object.entries(convert(row.source,key+'.source'))){
   if(value!==row.display?.[field])throw Error(key+'.display.'+field);
  }
 }
 return {format:profileUnitsFormat,units,rows:report.rows};
}

function profileUnitsCSV({units,rows}){
 const dimensions=[units.x,units.y].flatMap(v=>[v.dimension,v.sourceUnit,v.displayUnit]);
 const columns=['x','y','minus','plus'];
 const header=['format','x_dimension','x_source_unit','x_display_unit','y_dimension','y_source_unit','y_display_unit',
  ...columns.map(c=>c+'_source'),...columns.map(c=>c+'_display'),'limit'];
 return [header,...rows.map(({source,display,limit})=>[profileUnitsFormat,...dimensions,
  ...columns.map(c=>source[c]),...columns.map(c=>display[c]),limit])].map(row=>row.join(',')).join('\r\n')+'\r\n';
}

if(typeof module!=='undefined'&&module.exports)module.exports={
 profileUnitsFormat,profileUnitsForImport,checkProfileUnits,profileScale,profileConverter,readProfileUnitReport,profileUnitsCSV,shiftDecimalExponent,temperatureOffsetK
};
