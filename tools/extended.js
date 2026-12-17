// OXID2 0x50239..0x50250. Four binary32 operands, with independent
// round-to-nearest-even to 64 significant bits after each x87 operation.
// Using a single double at cancellation can change epitaxial profiles.
function extendedDifference(a,b,c,d){
  const ea=(a>>>23)&255,eb=(b>>>23)&255,ec=(c>>>23)&255,ed=(d>>>23)&255;
  const hi=Math.max(ea,eb,ec,ed);
  const lo=Math.min(a<<1?ea:255,b<<1?eb:255,c<<1?ec:255,d<<1?ed:255);
  if(hi===255||hi-lo<=27)return null; // fits exactly in a double or non-finite
  // Represent the four values as signed integers in units of 2^-149.
  function integer(word,e){
    return BigInt((word<0?-1:1)*((word&0x7fffff)|(e?0x800000:0)))<<BigInt(e?e-1:0);
  }
  function round64(x){
    const mag=x<0n?-x:x;
    if(mag<0x10000000000000000n)return x;
    const shift=BigInt(mag.toString(2).length-64);
    const top=mag>>shift,rest=mag-(top<<shift),half=1n<<(shift-1n);
    const rounded=(top+((rest>half||rest===half&&(top&1n))?1n:0n))<<shift;
    return x<0n?-rounded:rounded;
  }
  const diff=round64(round64(round64(integer(a,ea)-integer(b,eb))-integer(c,ec))+integer(d,ed));
  return Number(diff)*2**-149;
}
