'use strict';

const radiationDose={
 scaleToGy:{Gy:1,krad:10},
 absorbers:['Si','SiO2'],
 saturation:(dose,characteristicDose)=>-Math.expm1(-dose/characteristicDose)
};

if(typeof module!=='undefined')module.exports=radiationDose;
