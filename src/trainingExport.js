'use strict';

const trainingFormat='VLSI.training-profile/1';
const trainingColumns=['x','y','lo','hi','wafer','die'];
const trainingChangeFields=['rows.wafer','rows.die','metadata.author','metadata.source','metadata.date','metadata.license','paths','sourceFiles','sourceChecksum'];
const trainingUnitAPI=typeof module==='undefined'?{checkProfileUnits,profileConverter}:require('./profileUnits');

function trainingRules(rules){
 if(!['aliases','remove'].includes(rules?.sampleNames))throw Error('rules.sampleNames');
 if(rules.author!=='remove')throw Error('rules.author');
 if(rules.absolutePaths!=='remove')throw Error('rules.absolutePaths');
 return {sampleNames:rules.sampleNames,author:'remove',absolutePaths:'remove'};
}

function makeTrainingPackage(result,rawRules){
 const rules=trainingRules(rawRules),units=trainingUnitAPI.checkProfileUnits(result.unitReport?.units);
 const convert=trainingUnitAPI.profileConverter(units);
 const {sep,rows,unitReport,input}=result;
 if(![';',',','\t'].includes(sep))throw Error('conditions.delimiter');
 if(!Number.isInteger(input?.skip)||input.skip<0||input.skip>50)throw Error('conditions.skip');
 const columns=Object.fromEntries(trainingColumns.map(key=>{
  const n=input[key];
  if(!Number.isInteger(n)||n<(key==='x'||key==='y'?1:0)||n>128)throw Error('conditions.columns.'+key);
  return [key,n];
 }));
 if(!Array.isArray(rows)||!rows.length||unitReport.rows?.length!==rows.length)throw Error('rows');
 const aliases={wafer:new Map(),die:new Map()};
 function mask(key,value){
  if(rules.sampleNames==='remove'||!value)return '';
  const seen=aliases[key];
  if(!seen.has(value))seen.set(value,key+'-'+(seen.size+1));
  return seen.get(value);
 }
 return {
  format:trainingFormat,protocol:{rules,fields:[...trainingChangeFields],conditions:{delimiter:sep,skip:input.skip,columns},units},
  rows:rows.map((row,i)=>{
   const {limit,group}=row,key='rows.'+i,raw=unitReport.rows[i];
   if(!['','<','>','≤','≥'].includes(limit)||raw?.limit!==limit)throw Error(key+'.limit');
   if(!Number.isInteger(group)||group<1||group>rows.length)throw Error(key+'.group');
   const display=convert(raw.source,key+'.source'),source={};
   for(const field of Object.keys(display)){
    if(display[field]!==row[field])throw Error(key+'.'+field);
    source[field]=raw.source[field];
   }
   return {source,display,limit,group,wafer:mask('wafer',row.wafer),die:mask('die',row.die)};
  })
 };
}

if(typeof module!=='undefined')module.exports={trainingRules,makeTrainingPackage};
