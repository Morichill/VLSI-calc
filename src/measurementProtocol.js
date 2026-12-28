'use strict';

function solveMeasurementProtocol(raw){
 if(typeof raw!=='string'||raw.length>48000)throw new RangeError('size');
 let p;
 try{p=JSON.parse(raw)}catch{throw new RangeError('JSON')}
 if(p?.format==='VLSI.measurement-protocol-result/1')p=p.conditions;
 if(p?.format!=='VLSI.measurement-protocol/1')throw new RangeError('format');
 const text=(value,key)=>{
  if(typeof value!=='string'||!value.trim()||value.length>240)throw new RangeError(key);
  return value.trim();
 };
 const date=(value,key)=>{
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))throw new RangeError(key);
  const parsed=new Date(value+'T00:00:00Z');
  if(!Number.isFinite(parsed.valueOf())||parsed.toISOString().slice(0,10)!==value)throw new RangeError(key);
  return value;
 };
 const number=(value,key)=>{
  if(!Number.isFinite(value)||Math.abs(value)>1e100)throw new RangeError(key);
  return value;
 };
 const record=(value,key)=>{
  if(!value||typeof value!=='object'||Array.isArray(value))throw new RangeError(key);
  return value;
 };
 const instrument=record(p.instrument,'instrument');
 const reference=p.reference===null?null:record(p.reference,'reference');
 const calibration=p.calibration===null?null:record(p.calibration,'calibration');
 const model=record(p.model,'model');
 const observation=record(p.observation,'observation');
 const fields=['specimen','quantity','unit'];
 const reading=(source,key)=>({
  ...Object.fromEntries(fields.map(field=>[field,text(source[field],key+'.'+field)])),
  value:number(source.value,key+'.value')
 });
 const id=model.calculationId;
 if(id!==null&&(typeof id!=='string'||!/^[a-f0-9]{64}$/.test(id)))throw new RangeError('model.calculationId');
 const conditions={
  format:p.format,protocolId:text(p.protocolId,'protocolId'),measuredOn:date(p.measuredOn,'measuredOn'),
  instrument:{id:text(instrument.id,'instrument.id'),method:text(instrument.method,'instrument.method')},
  reference:reference&&{id:text(reference.id,'reference.id'),certificate:text(reference.certificate,'reference.certificate')},
  calibration:calibration&&{id:text(calibration.id,'calibration.id'),instrumentId:text(calibration.instrumentId,'calibration.instrumentId'),
   referenceId:text(calibration.referenceId,'calibration.referenceId'),validFrom:date(calibration.validFrom,'calibration.validFrom'),
   validThrough:date(calibration.validThrough,'calibration.validThrough')},
  observation:reading(observation,'observation'),model:{calculationId:id,...reading(model,'model')}
 };
 const c=conditions.calibration,blockers=[];
 if(!conditions.reference)blockers.push('missing-reference');
 if(!c)blockers.push('missing-calibration');
 if(c){
  if(c.validThrough<c.validFrom)throw new RangeError('calibration.validThrough');
  if(c.instrumentId!==conditions.instrument.id)blockers.push('instrument-mismatch');
  if(conditions.reference&&c.referenceId!==conditions.reference.id)blockers.push('reference-mismatch');
  if(conditions.measuredOn<c.validFrom||conditions.measuredOn>c.validThrough)blockers.push('calibration-date');
 }
 if(!id)blockers.push('missing-calculation');
 const mismatches=fields.filter(field=>conditions.observation[field]!==conditions.model[field]);
 blockers.push(...mismatches.map(field=>field+'-mismatch'));
 const residual=mismatches.length?null:conditions.observation.value-conditions.model.value;
 const status=blockers.length?'unverified':'ready';
 return {format:'VLSI.measurement-protocol-result/1',method:'metadata-and-residual/1',
  conditions,status,blockers,rows:[{protocolId:conditions.protocolId,specimen:conditions.observation.specimen,
   quantity:conditions.observation.quantity,unit:conditions.observation.unit,measured:conditions.observation.value,
   predicted:conditions.model.value,predictedUnit:conditions.model.unit,residual,status,blockers:blockers.join('+'),calculationId:id}]};
}
