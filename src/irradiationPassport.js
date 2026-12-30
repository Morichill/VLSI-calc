'use strict';

function readIrradiationPassport(value){
 const schema=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const dose=typeof module==='undefined'?radiationDose:require('./radiationDose');
 const {check,id,number}=schema,irradiation=value??{};
 check(typeof irradiation.doseUnit==='string'&&Object.hasOwn(dose.scaleToGy,irradiation.doseUnit),'irradiation.doseUnit');
 check(dose.absorbers.includes(irradiation.absorber),'irradiation.absorber');
 return {
  campaign:id(irradiation.campaign,'irradiation.campaign'),
  doseUnit:irradiation.doseUnit,absorber:irradiation.absorber,
  doseRate:number(irradiation.doseRate,1e-12,1e9,'irradiation.doseRate'),
  temperatureK:number(irradiation.temperatureK,150,1000,'irradiation.temperatureK'),
  biasV:number(irradiation.biasV,-1e4,1e4,'irradiation.biasV')
 };
}

if(typeof module!=='undefined')module.exports={readIrradiationPassport};
