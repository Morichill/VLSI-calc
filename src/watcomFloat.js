'use strict';
// BEGIN Watcom EFG
// Watcom EFG uses nearest-even, a three-place exponent and at most
// sixteen significant digits. G selects notation before rounding.
function watcomMagnitude(x,type,precision,alt){
  const mode=type.toLowerCase(),general=mode==='g';
  let d=precision<0?6:precision;
  if(general&&d===0)d=1;
  let e=Number(x.toExponential().split('e')[1]);
  const scientific=mode==='e'||general&&(e< -4||e>=d);
  if(general)d-=scientific?1:x>=1?e+1:x?e:0;
  // __cvt_ estimates the decimal position from frexp, then corrects
  // it after rounding. At 16 digits the first rounding can be decisive.
  const binary=x?Math.floor(Math.log2(x))+1:0;
  const guess=Math.sign(binary)*Math.floor((3*Math.abs(binary)+5)/10);
  function scaled(shift){
    let v=x,remaining=Math.abs(shift),scale=1;
    if(remaining>308){
      v=shift<0?v/1e216:v*1e216;
      remaining-=216;
    }
    for(const n of [216,108,54,27,14,8,4,1]){
      while(remaining>=n){scale*=Number('1e'+n);remaining-=n}
    }
    const y=shift<0?v/scale:v*scale,base=Math.floor(y);
    return String(base+Number(y-base>.5||y-base===.5&&base%2===1));
  }
  let shift=Math.min(15-e,scientific?d-e:d),digits;
  if(guess===e&&shift===15-e){
    const first=scaled(shift+1);
    if(first.length===16){shift++;digits=first}
  }
  digits??=scaled(shift);
  if(scientific&&digits!=='0')e=digits.length-1-shift;
  const zeros=d-shift-(scientific?e:0);
  digits=zeros<0?digits.slice(0,zeros):digits+'0'.repeat(zeros);
  digits=digits.padStart(d+1,'0');
  let body=d?digits.slice(0,-d)+'.'+digits.slice(-d):digits+(alt?'.':'');
  if(general&&!alt&&d)body=body.replace(/\.?0+$/,'');
  if(scientific)body+=(type===mode?'e':'E')+(e<0?'-':'+')+String(Math.abs(e)).padStart(3,'0');
  return body;
}
// END Watcom EFG
if(typeof module!=='undefined')module.exports=watcomMagnitude;
