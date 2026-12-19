// Portable replacements for Win386 entry points. Only the wrappers know
// about register arguments and the x87 return stack.
function arrhenius(prefactor,exponent){
  const f=Math.fround,lo=F[0x58570>>2],hi=F[0x58574>>2]; // Watcom rounded hi one ULP above f(1e31)
  let value=Math.abs(prefactor);
  const large=Math.abs(exponent)>71;
  const parts=large?1+Math.trunc(exponent>0?f(exponent*f(1/71)):-exponent*f(1/71)):1;
  // Once clipped, further passes cannot move away from the limit.
  const factor=f(Math.exp(-exponent/parts));
  let limit=(factor>1?hi:lo)/factor;
  if(large)limit=f(limit);
  for(let i=0;i<Math.min(parts,4);i++){
    if(factor>1?value>=limit:value<=limit){value=factor>1?hi:0;break}
    value=f(value*factor);
    if(!value)break;
  }
  return prefactor<0?-value:value;
}
function ARRHEN(){
  s[--t]=arrhenius(F[eax>>2],F[edx>>2]);
  esp+=4;
}
function FNI(){
  const f=Math.fround,T=F[eax>>2]+f(273.15);
  const bandgap=f(1.205)-T*f(.00028);
  const prefactor=f(f(6.4278e15)*T**1.5);
  s[--t]=arrhenius(prefactor,f(.5*bandgap/(T*f(.00008616))));
  esp+=4;
}
// CHARACTER offsets are one-based. ISTRT returns LEN for a blank string.
function ISTRT(){
  const start=I[eax>>2],n=I[(eax+4)>>2];
  let i=0;
  while(i<n&&B[start+i]===32)i++;
  eax=Math.min(i+1,n);
  esp+=4;
}
function NBLEN(){
  const start=I[eax>>2];
  let n=I[(eax+4)>>2];
  while(n>0&&B[start+n-1]===32)n--;
  eax=Math.max(0,n);
  esp+=4;
}
function generalFormat(x){
  const a=Math.abs(x),neg=x<0,f=Math.fround;
  if(!a)return '0PF3.1,7X';
  if(a<f(.0099995)||a>=f(999.95))return neg?'1PE10.3':'1PE9.3,1X';
  if(a<=f(.099995))return neg?'0PF8.5,2X':'0PF7.5,3X';
  if(a<=f(.99995))return neg?'0PF7.4,3X':'0PF6.4,4X';
  // The original rounds both logs and the carry test to REAL*4.
  const digits=v=>Math.trunc(Math.max(0,f(Math.log10(v))));
  const places=3-digits(f(a+5*10**(digits(a)-4)));
  return (neg?'0PF6.':'0PF5.')+places+(neg?',4X':',5X');
}
function GFMT(){
  io.put(edx,generalFormat(F[eax>>2]));
  esp+=4;
}
