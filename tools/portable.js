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

// RESTTL has no explicit parameters. Offsets belong to the Win386 COMMON
// layout. Two planes of 6 species × 400 nodes are contiguous.
function resetWafer(words,reals,oxideWords,depthWords,volumeRatio,experiment){
  const inverse=Math.fround(1/volumeRatio);
  const zero=(base,count)=>words.fill(0,base>>>2,(base>>>2)+count);
  zero(0x6e5c4,7);
  for(const base of [0x7497c,0x749ac,0x6d5c0])zero(base,6);
  reals.fill(inverse,0x74320>>>2,(0x74320>>>2)+6);
  words[0x74978>>>2]=oxideWords;
  for(const base of [0x6e540,0x749a8,0x6e554,0x749d0])words[base>>>2]=0;
  words[0x6d630>>>2]=1;
  words[0x6e550>>>2]=experiment+1;
  words[0x6dc00>>>2]=depthWords;
  zero(0x6f820,2*6*400);
}
function RESTTL(){
  resetWafer(I,F,I[0x69250>>>2],I[0x69254>>>2],F[0x68a74>>>2],I[0x6e550>>>2]);
  esp+=4;
}

// DOINIT 20830. The COMMON defaults and their working copies never overlap.
// Copy integer and finite REAL*4 tables as words, without a temporary buffer.
function initializeModels(words,reals,full){
  const copy=(dst,src,count)=>words.copyWithin(dst/4,src/4,src/4+count);
  copy(0x6d6b0,0x68cdc,6*27);
  copy(0x6d938,0x68f64,6*12);
  copy(0x6da58,0x69084,6*12);
  copy(0x6d608,0x68c08,6);
  words.fill(words[0x68c04/4],0x6d5f0/4,0x6d608/4);
  copy(0x6d620,0x68c20,2);
  copy(0x6db78,0x691a4,1);
  copy(0x6d650,0x68c6c,3);
  copy(0x6db7c,0x691b8,18);
  copy(0x749a0,0x68c2c,2);
  copy(0x74994,0x69200,1);
  // Interleaved pre-exponential factors and activation energies (eV).
  const scale=reals[0x58364/4];
  for(let k=0;k<12;k+=2){
    reals[0x6dbc4/4+k]=Math.fround(scale*reals[0x69214/4+k]);
    words[0x6dbc8/4+k]=words[0x69218/4+k];
  }
  copy(0x6d660,0x68c80,1);
  copy(0x6d65c,0x68c84,1);
  copy(0x6d634,0x68c44,6);
  copy(0x6dc04,0x69258,6*11);
  copy(0x6dd9c,0x69360,6*13);
  copy(0x6dd0c,0x69498,6*6);
  copy(0x6ded4,0x69528,1);
  words[0x6e550/4]=-1;
  for(const a of [0x6f1d0,0x76d50,0x76a10,0x755b4])words[a/4]=0;
  if(!full)return;
  copy(0x6dbf4,0x69244,3);
  copy(0x6d628,0x68c38,1);
  words[0x6d62c/4]=8;
  copy(0x6d664,0x68c88,9);
  copy(0x69680,0x69530,64);
  for(const a of [0x6d5dc,0x6d5e0,0x6a7b8,0x6a7bc,0x6d430,0x6d438,0x69b10,
                  0x6d434,0x6d5e4,0x6d5e8,0x75410,0x75414,0x755b0,0x76ca4])words[a/4]=0;
  reals.set([14,4,2.5],0x6a154/4);
  reals.set([18,5,2.5],0x6a7a8/4);
}
function initializeDocument(bytes,words,reals,output){
  bytes.copyWithin(0x6969d,0x6964a,0x6964f);
  bytes.fill(32,0x6d536,0x6d5b6);
  bytes.copyWithin(0x6d576,0x5835b,0x58363);
  if(words[0x615dc/4]){
    reals[0x68a70/4]=Math.fround(1e-4)/Math.fround(1e-30);
    reals[0x68a78/4]=1e-6;
    reals.set([22,30,26,1e-22],0x68a80/4);
    words[0x615dc/4]=0;
  }
  output.stamp(output.now,!!output.legacyDate);
  // MACHIN uses reversed digit pairs for year, day, seconds, minutes, hours.
  // For a single-digit day the tens slot is left untouched.
  const date=0x69639,clock=0x69642;
  const digits=[date+8,date+7,date+1,date,clock+7,clock+6,clock+4,clock+3,clock+1,clock];
  for(let i=0;i<digits.length;i++)if(i!==3||bytes[date]!==32)bytes[0x7e8b0+i]=bytes[digits[i]];
  bytes.fill(32,0x7e820,0x7e820+132);
  if(output.documentLine){
    const text=(a,n)=>String.fromCharCode(...bytes.subarray(a,a+n));
    const border=text(0x58320,59);
    for(const row of [border,text(0x582f3,27)+text(0x6964a,5)+'  '+text(0x69630,9)+text(0x58310,16),
        text(0x582b8,59),text(0x5827d,59),text(0x58242,59),
        text(0x58218,25)+text(0x69639,9)+'    '+text(0x69642,8)+text(0x58235,13),border,''])
      output.documentLine(row.padEnd(132));
  }
}
function DOINIT(){
  const full=I[eax>>>2]!==0;
  initializeModels(I,F,full);
  if(full)initializeDocument(B,I,F,io);
  esp+=4;
}
