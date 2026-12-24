'use strict';

const carbonPairsCm3=3.21*6.02214076e23/40.0965;

function carbonThicknessStep(h,v,B,limit,seconds){
 if(!limit)return 0;
 // Exact increment for constant rates: (1/v + 1/limit + 2h/B) dh = dt.
 const a=1/limit+1/v+2*h/B;
 return 2*seconds/(a+Math.sqrt(a*a+4*seconds/B));
}

if(typeof module!=='undefined')module.exports={carbonPairsCm3,carbonThicknessStep};
