'use strict';

const thermalBoltzmannEV=8.617333262e-5;

function arrheniusLogAcceleration(temperatureK,referenceK,activationEV){
 return activationEV/thermalBoltzmannEV*(1/referenceK-1/temperatureK);
}

if(typeof module!=='undefined')module.exports={arrheniusLogAcceleration};
