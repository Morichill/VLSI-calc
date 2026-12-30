'use strict';

function assignmentDiffusionLength(diffusionCm2PerS,timeS){
 return 2e4*Math.sqrt(diffusionCm2PerS*timeS);
}

if(typeof module!=='undefined')module.exports=assignmentDiffusionLength;
