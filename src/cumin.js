// CUMIN (22480) returns a dimensionless lower bound on Pearson kurtosis.
// The original has no assignment to the result slot on two early exits.
// Use the value from a fresh zeroed workspace for those cases.
function minimumKurtosis(skew){
  const f=Math.fround,g=Math.abs(skew);
  if(g===0)return f(1.801);
  if(g>7)return 1;
  const sq=f(skew*skew),three=f(3*sq),twelve=f(12*sq);
  const split=f(3*(1+f(sq*.5))),small=g<2;
  function outside(beta){
    const inv=1/(10*beta-twelve-18);
    const a=-(4*beta-three)*inv;
    const b=f(-((beta+3)*skew)*inv),c=f(-(2*beta-three-6)*inv);
    const root=Math.sqrt(b*b-4*a*c),scale=1/c;
    let left=f((root-b)*.5*scale),right=f((-b-root)*.5*scale);
    if(left>right)[left,right]=[right,left];
    if(small){
      const v=f(scale),centre=f(b*v);
      return left*v>centre||!(right*v>=centre);
    }
    const u=f((left-b)*scale/(left-right)),v=f((right-b)*scale/(right-left));
    return Math.abs(Math.max(u,v))>Math.abs(Math.min(u,v))||(u<0)===(v<0);
  }
  let lo=small?f(f(1.01)+sq):f(split+f(.001));
  if(!outside(lo))return 0;
  let bounded=small||sq<32;
  const upper=small?f(split-f(.001)):bounded?f((sq+4)*3+(39*sq+48))/f(32-sq):2*lo;
  let hi=f(upper),test=bounded?f((lo+upper)*.5):hi;
  for(let j=0;j<64;j++){
    if(hi-lo<=f(.01)*(small?1:hi))return hi;
    if(outside(test))lo=test;
    else{hi=test;bounded=true}
    if(bounded)test=f((lo+hi)*.5);
    else hi=test=f(2*lo);
  }
  throw Error('LIMIT');
}
