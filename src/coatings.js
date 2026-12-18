'use strict';
strings.coatings='Покрытия|Coatings|薄膜';
const coatingSheets=Object.create(null);
function coatingLab(sheet){
  coatingSheets[sheet.name+'Lab']={...sheet,coating:true};
}
function coatingMenu(target){labMenu(target,coatingSheets)}
$('coatings').onclick=()=>labSheet(coatingSheets.adsorbLab);

const depNA=6.02214076e23,depKB=1.380649e-23;
const depFlux=(p,m,T)=>p/Math.sqrt(2*Math.PI*m*.001/depNA*depKB*T); // Pa, g/mol, K -> m⁻²s⁻¹
const depMean=a=>trSum(a)/a.length;
const depCurve=(a,x,keys,X,Y,mark)=>labPlot(a,x,keys.map(k=>Array.isArray(k)?k:[k,k]),X,Y,mark);
function depRand(seed){
  labCheck(Number.isInteger(seed));
  return ()=> (seed=seed*16807%2147483647)/2147483647;
}
