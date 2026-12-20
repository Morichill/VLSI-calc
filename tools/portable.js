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

// IMPPAR. Energy is in keV. Each quartet is range, standard deviation
// (both in micrometres), skewness and kurtosis for oxide, Si, amorphous Si.
function highEnergyMoments(table,ion,e){
  const c=a=>table[a/4];
  const line=a=>c(a)*e+c(a+4);
  const quad=a=>line(a)*e+c(a+8);
  const reverse=a=>(c(a+4)-c(a)*e)*e+c(a+8);
  if(ion===1)return [
    line(0x58630),line(0x58638),c(0x58644)-c(0x58640)*e,quad(0x58648),
    line(0x58654),quad(0x5865c),line(0x58668),6500000256,
    line(0x58670),reverse(0x58678),-4.67,11000000
  ];
  return [
    reverse(0x585d0),quad(0x585dc)*e+c(0x585e8),quad(0x585ec),line(0x585f8),
    reverse(0x58600),reverse(0x5860c),-2,17.6,
    reverse(0x58618),reverse(0x58624),-1.471,4e9
  ];
}
function implantMoments(table,ion,e,derivatives){
  const f=Math.fround,grid=0x61b0c/4;
  if(ion===7){ion=1;e=f(e/table[0x585c8/4])}
  if(ion<=2&&e>=table[0x585cc/4])return highEnergyMoments(table,ion,e);
  let j=0;
  while(j<24&&e>=table[grid+j+1])j++;
  const width=f(table[grid+j+1]-table[grid+j]),x=f((e-table[grid+j])/width);
  const out=[];
  for(let plane=0;plane<3;plane++){
    for(let moment=0;moment<4;moment++){
      const base=0x668f0/4+((plane*6+ion-1)-moment*18)*26;
      const slopes=derivatives(base);
      const y=table[base+j],next=table[base+j+1],left=table[slopes+j],right=table[slopes+j+1];
      let a=left*width,b=3*next-3*y-(2*left+right)*width;
      let c=2*y-2*next+(left+right)*width;
      // Watcom spills different coefficients to REAL*4 between AKID calls.
      if(!plane||moment){a=f(a);b=f(b)}
      if(moment>=2)c=f(c);
      out.push(f(((c*x+b)*x+a)*x+y));
    }
  }
  if(ion!==1){
    const square=out[6]*out[6];
    const kurt=f((6*Math.pow(square+4,1.5)+(39*square+48))/(32-square));
    out[7]=ion===2||ion===3||ion===5?4.5+f((kurt-3)*1.5):kurt;
  }
  return out;
}
// 12 tables per species. Reuse slopes only when the grid and all samples
// match bit-for-bit, including after a kernel image or project is restored.
let implantCache;
function implantSlopes(base){
  const cache=implantCache??=new Map(),grid=0x61b0c/4,dst=0x7dd30/4;
  const hit=cache.get(base);
  if(hit){
    let i=0;
    while(i<26&&hit[i]===I[grid+i]&&hit[26+i]===I[base+i])i++;
    if(i===26){
      I[0x61b80/4]=I[0x61b88/4]=I[0x61b90/4]=26;
      for(let k=0;k<26;k++)I[dst+k]=hit[52+k];
      return dst;
    }
  }
  esp-=4;I[esp/4]=26;
  eax=esp;edx=0x61b0c;ebx=base*4;ecx=0x7dd30;
  esp-=4;AKID();esp+=4;
  const slot=hit||new Int32Array(78);
  for(let k=0;k<26;k++){
    slot[k]=I[grid+k];slot[26+k]=I[base+k];slot[52+k]=I[dst+k];
  }
  if(hit||cache.size<72)cache.set(base,slot);
  return dst;
}
function IMPPAR(){
  const first=ebx,second=ecx;
  const values=implantMoments(F,I[edx/4],F[eax/4],implantSlopes);
  F[first/4]=values[0];F[second/4]=values[1];
  for(let i=2;i<12;i++)F[I[esp/4+i-1]/4]=values[i];
  esp+=44;
}
// AMOIMP reads the species and incident energy, not the incident dose.
const amorphousDose=[1,8e16,6e14,1e14,2e14,2e14,5e14,2e14];
function amorphisation(ion,energy,threshold,reals,words,dose,percent,mode){
  const high=energy>=threshold,known=ion>=1&&ion<=7;
  reals[dose]=!high&&known?amorphousDose[ion]:1;
  reals[percent]=high?5:0;
  if(high||known)words[mode]=high?2:1;
}
function AMOIMP(){
  amorphisation(I[eax/4],F[edx/4],F[0x58708/4],F,I,ecx/4,I[esp/4+1]/4,I[esp/4+2]/4);
  esp+=12;
}
function CUMIN(){
  s[--t]=minimumKurtosis(F[eax>>>2]);
  esp+=4;
}

// OPTIABORTDLGPROC and SENSABORTDLGPROC. The two flags are adjacent
// 16-bit words, not a shared 32-bit cancellation state.
io.studyDialog=function(mode,message,command=0){
  if(mode!==2&&mode!==5)throw RangeError('study mode');
  const flag=mode===2?0x7ddcc:0x7ddce;
  if(message===0x110){
    I[(mode===2?0x7ddc0:0x7ddc4)>>2]=0;
    view.setUint16(flag,0,true);
    return 1;
  }
  if(message===0x111&&command===2)view.setUint16(flag,1,true);
  return 0;
};
// StartDialog_ binds the procedure before CreateDialog invokes the host.
io.startDialog=function(slot,host){
  if(!Number.isInteger(slot)||slot<1||slot>4)throw RangeError('abort slot');
  const index=slot-1,instance=view.getUint16(0x7d832,true),parent=view.getUint16(0x7d836,true);
  const names=['TIMESTEP1','TIMESTEP2','SENSABORT','OPTIABORT'];
  const procedures=[0xedb8,0xedb8,0xeeac,0xee64];
  if(!I[0x7ddb0>>2]&&!I[0x7ddb4>>2])host('ENABLEWINDOW',parent,0);
  I[0x7ddd4>>2]=slot;
  const proc=host('MAKE',procedures[index],instance)>>>0;
  view.setUint32(0x7dda0+4*index,proc,true);
  const handle=host('CREATE',instance,names[index],parent,proc)&65535;
  view.setUint16(0x7ddb0+2*index,handle,true);
  return handle;
};
// EndAbortDialog_ clears one slot and re-enables the parent after the last dialog.
io.endAbortDialog=function(slot,host=()=>{}){
  if(!Number.isInteger(slot)||slot<1||slot>4)throw RangeError('abort slot');
  const pos=0x7ddae+2*slot,handle=view.getUint16(pos,true);
  if(!handle)return;
  const enable=value=>host('ENABLEWINDOW',view.getUint16(0x7d836,true),value);
  enable(1);
  host('DESTROYWINDOW',handle);
  enable(0);
  view.setUint16(pos,0,true);
  view.setUint16(0x7ddc6+2*slot,0,true);
  host('FREE',view.getUint32(0x7dd9c+4*slot,true));
  for(let i=0;i<4;i++)if(view.getUint16(0x7ddb0+2*i,true))return;
  enable(1);
};
// SetTimeLine_ splits a writable 59-byte record before updating controls.
io.timeLine=function(slot,ptr,host=io.dialogHost){
  if(slot<1||slot>4)return;
  const fields=[null,[[501,0,10],[511,11,21],[521,22,31],[541,32,58]],
    [[531,0,10],[501,11,21],[511,22,32],[521,33,42],[541,43,58]],[],
    [[501,0,5],[511,7,17],[521,19,58]]][slot];
  B[ptr+58]=0;
  for(const [,,end] of fields)B[ptr+end]=0;
  const index=(0x7ddb4>>2)+slot,row=I[index]&65535;
  if(row<5)I[index]++;
  if(!host)return;
  const handle=view.getUint16(0x7ddae+slot*2,true);
  if(row>=5){
    const columns=slot===1?[501,511,521,541]:[501,511,521];
    for(let j=1;j<=4;j++)for(const id of columns){
      const text=host('GETDLGITEMTEXT',handle,id+j,58)??'';
      host('SETDLGITEMTEXT',handle,id+j-1,String(text).slice(0,57));
    }
  }
  for(const [id,start,end] of fields){
    const value=String.fromCharCode(...B.subarray(ptr+start,ptr+end)).split('\0')[0];
    host('SETDLGITEMTEXT',handle,id+Math.min(row,4),value);
  }
};
// ABORTDLGPROC uses a per-slot progress counter and a shared paint value.
// WM_PAINT in ABORTDLGPROC, backed by the caller's Win16 graphics adapter.
io.setPercent=function(value,host=io.dialogHost){
  I[0x7ddd0>>2]=value;
  io.onPercent?.(value);
  if(!host)return;
  const dialog=()=>view.getUint16(0x7ddae+2*I[0x7ddd4>>2],true);
  host('SETDLGITEMINT',dialog(),500,value&65535,0);
  io.paintAbort(dialog(),host,value);
};
io.paintAbort=function(dialog,host,explicit){
  const item=host('GETDLGITEM',dialog&65535,506)&65535;
  host('INVALIDATERECT',item,0,1);
  const percent=explicit??I[0x7ddd0>>2];
  host('UPDATEWINDOW',item);
  const dc=host('GETDC',item)&65535;
  const [x,y,right,bottom]=host('GETCLIENTRECT',item);
  const brush=host('GETSTOCKOBJECT',2)&65535;
  const old=host('SELECTOBJECT',dc,brush)&65535;
  const end=(Math.imul(right,percent)/100)<<16>>16;
  host('RECTANGLE',dc,x,y,end,bottom);
  const restored=host('SELECTOBJECT',dc,old)&65535;
  host('DELETEOBJECT',restored);
  host('RELEASEDC',item,dc);
};
io.abortDialog=function(slot,message,command=0){
  if(slot!==1&&slot!==2)throw RangeError('abort slot');
  I[0x7ddd4>>2]=slot;
  if(message===15&&io.paintHost){
    io.paintAbort(command,io.paintHost);
    return 0;
  }
  if(message===0x110){
    I[0x7ddd0>>2]=I[(0x7ddb4>>2)+slot]=0;
    view.setUint16(0x7ddc6+2*slot,0,true);
    return 1;
  }
  if(message===0x111&&(command&65535)===2)view.setUint16(0x7ddc6+2*slot,1,true);
  return 0;
};
// ABORTPROC drains the host's pending messages before testing cancellation.
io.cancelTest=function(slot){
  const host=io.messageHost;
  if(host){
    let event;
    pending:while((event=host.peek())!=null){
      for(let p=0x7ddb0;p<=0x7ddb6;p+=2){
        const handle=view.getUint16(p,true);
        if(handle&&host.dialog(handle,event))continue pending;
      }
      host.translate(event);
      host.dispatch(event);
    }
  }
  const mode=I[0x75410>>2];
  if((slot===1||slot===2)&&!I[0x76ca0>>2]&&(mode===2||mode===5)){
    if(view.getUint16(mode===2?0x7ddcc:0x7ddce,true))return 1;
  }
  return view.getInt16(0x7ddc6+2*slot,true);
};

// Win386 SetSensiInfo_ sends two signed 16-bit controls to dialog 3.
io.setSensiInfo=function(first,second,host=io.dialogHost){
  if(!host)return;
  const handle=()=>view.getUint16(0x7ddb4,true);
  host('SETDLGITEMINT',handle(),0x280b,first&65535,1);
  host('SETDLGITEMINT',handle(),0x280c,second&65535,1);
};

// InitPrintWnd_ 5470. The host owns the allocation. Never allocate using
// the emulated, potentially wrapped, byte count in the JS heap.
io.initPrintWnd=function(lines,host=io.dialogHost){
  if(!host)return;
  const bytes=Math.imul(lines,81)>>>0;
  for(let attempt=0;attempt<2;attempt++){
    const handle=host('GLOBALALLOC',0x42,bytes)&65535;
    view.setUint16(0x7d8a8,handle,true);
    if(handle)return handle;
    host('MESSAGEBOX',host('GETFOCUS')&65535,
      attempt?'Fatal error! \nStop Programm !!':'Not enough memory. Please end one or more Process\n bevor you press ENTER',
      attempt?'Get Printmemory secound try':'Get Printmemory',16);
  }
  return 0;
};
io.startErrDialog=function(code,host=io.dialogHost){
  if(!host)throw Error('MODEL');
  const instance=view.getUint16(0x7d832,true);
  I[0x6148c/4]=code;
  try{
    const proc=host('MAKE',0xab30,instance)>>>0;
    try{host('DIALOG',instance,'ERRTXT',view.getUint16(0x7d836,true),proc)}
    finally{host('FREE',proc)}
  }finally{I[0x6148c/4]=4}
};

// Win386 document window. The adapter supplies the emulated heap and GDI.
io.docuOutput=function(ptr,host=io.dialogHost){
  if(!host||view.getUint16(0x7d886,true))return;
  const count=I[0x7d874/4],capacity=I[0x7d878/4];
  if(count===capacity){
    const buffer=host('REALLOC',I[0x7d8f0/4]>>>0,Math.imul(count+400,132)>>>0);
    if(!buffer){
      const message=host('LOADSTRING',view.getUint16(0x7d832,true),907,99);
      host('MESSAGEBOX',host('GETFOCUS')&65535,message,'Document window:',64);
      view.setUint16(0x7d886,1,true);
      return;
    }
    I[0x7d8f0/4]=buffer;I[0x7d878/4]+=400;
  }
  const dest=(I[0x7d8f0/4]>>>0)+132*count;
  if(dest<0||dest+132>B.length||ptr<0||ptr+132>B.length)throw RangeError('document buffer');
  view.setUint16(0x61404,0,true);
  let end=130;
  while(end>0&&B[ptr+end]===32)end--;
  B[ptr+end+1]=0;
  const len=B.indexOf(0,ptr)-ptr;
  B.copyWithin(dest,ptr,ptr+len+1);
  I[0x7d870/4]=Math.max(len,I[0x7d870/4]);
  I[0x7d874/4]++;
};
io.showDocu=function(host=io.dialogHost){
  if(!host)return;
  const win=view.getUint16(0x61402,true),dc=host('GETDC',win)&65535;
  host('SELECTOBJECT',dc,host('GETSTOCKOBJECT',10)&65535);
  const [height,leading,width]=host('GETTEXTMETRICS',dc);
  host('RELEASEDC',win,dc);
  const [,,right,bottom]=host('GETCLIENTRECT',win);
  const visible=Math.trunc((bottom-5)/height)+leading,rows=I[0x7d874/4];
  const range=(axis,size)=>host('SETSCROLLRANGE',win,axis,0,Math.max(0,size)<<16>>16,0);
  range(0,I[0x7d870/4]-Math.trunc((right-1)/width));
  range(1,rows-visible);
  if(view.getUint16(0x7d886,true))I[0x7d87c/4]=rows-visible;
  else{I[0x7d87c/4]=I[0x61474/4];I[0x61474/4]=rows}
  host('SETSCROLLPOS',win,1,view.getInt16(0x7d87c,true),1);
  host('INVALIDATERECT',win,0,1);
};

// OpenPrintWnd_ 5388. GETMESSAGE supplies a host token or zero on quit.
io.openPrintWnd=function(host=io.dialogHost){
  if(!host)return;
  const word=a=>view.getUint16(a,true);
  view.setUint16(0x7d8aa,0,true);
  host('ENABLEWINDOW',word(0x7d836),0);
  host('ENABLEWINDOW',word(0x7d820),0);
  const handle=host('CREATEWINDOW','PRINT','Print...',0x90fd0000,0,0,100,100,
    word(0x7d836),0,word(0x7d832),0)&65535;
  host('SHOWWINDOW',handle,3);
  for(let limit=65536;limit;limit--){
    const msg=host('GETMESSAGE',0,0,0);
    if(!msg||word(0x7d8aa))return;
    const dialog=word(0x7d820);
    if(dialog&&(host('ISDIALOGMESSAGE',dialog,msg)&65535))continue;
    if(host('TRANSLATEMDISYSACCEL',word(0x7d834),msg)&65535)continue;
    host('TRANSLATEMESSAGE',msg);
    host('DISPATCHMESSAGE',msg);
  }
  throw RangeError('print message queue');
};
