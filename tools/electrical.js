// SESTRT, 4bc00. The sensitivity block consumes four REAL words per species.
function SESTRT(){
  const saved=[ebx,ecx,edx,esi],entry=esp;
  try{
    if(!I[0x670c4/4]){
      if(I[0x670c8/4])for(const a of [0x75414,0x75410,0x76ca4,0x76a10,0x755b4])I[a/4]=0;
      return;
    }
    I[0x76ca0/4]=I[0x670cc/4];
    for(let j=1;j<=I[0x75414/4];j++)I[0x76d50/4+j]=1;
    I.fill(0,0x75610/4,0x75610/4+40);
    for(let slot=1;slot<=I[0x749a8/4];slot++){
      const first=400*(slot-1)+I[0x749a0/4],out=0x75610/4+4*(slot-1);
      F[out]=Math.abs(F[0x6f820/4+first]);
      F[out+1]=Math.abs(F[0x71da0/4+first]);
      const {total,oxide,active}=integrateDose(slot,I,F);
      if(io.dose)io.dose(slot,total,oxide,active);
      F[out+2]=total-oxide;
      F[out+3]=active;
    }
    F[0x75670/4]=F[0x74978/4]/F[0x68a74/4];
    I[0x75410/4]=3;
    esp=entry-0x28; RESDEP();
    I[0x75410/4]=2;
    I[0x755b0/4]=1; I[0x76d50/4]=0; I[0x76d4c/4]=1;
    if(!I[0x76ca0/4]&&io.dialogHost){
      io.startDialog(3,io.dialogHost);
      io.setSensiInfo(1,I[0x75414/4]+1);
    }
  }finally{
    [ebx,ecx,edx,esi]=saved;
    esp=entry+4;
  }
}

// CHASUM 41d70. Keep interface half weights and the two REAL*4 sums.
function integrateDose(slot,words,reals){
  const offset=400*(slot-1),first=words[0x749a0/4],end=words[0x749a4/4];
  const totalBase=0x6f820/4+offset,activeBase=0x71da0/4+offset;
  const consumed=reals[0x74978/4],depth=reals[0x74994/4]-consumed;
  const f=Math.fround,cm=f(1e-4);
  let ox=0,si=0,active=0;
  for(let i=0;i<first;i++)ox+=reals[totalBase+i];
  const oxide=f((reals[0x7431c/4+slot]*0.5*reals[totalBase+first]+f(ox))*cm*consumed/(first+0.5));
  for(let i=first+1;i<end;i++){
    si+=reals[totalBase+i];
    active+=reals[activeBase+i];
  }
  const inverse=1/(end-first-0.5);
  return {oxide,total:f((reals[totalBase+first]*0.5+f(si))*cm*depth*inverse+oxide),
    active:f(depth*((reals[activeBase+first]*0.5+f(active))*cm)*inverse)};
}
function CHASUM(){
  const dose=integrateDose(I[eax/4],I,F);
  F[ebx/4]=dose.oxide; F[edx/4]=dose.total; F[ecx/4]=dose.active;
  esp+=4;
}

// CNIEFF 44c30. Emulate the exponent split at FPREM, not a rounded exp().
function effectiveIntrinsic(doping,kelvin,constants){
  function exp87(x){
    const y=Math.LOG2E*x;
    return (1+Math.expm1(Math.LN2*(y%1)))*2**Math.trunc(y);
  }
  const base=Math.fround(Math.pow(kelvin,constants[0x5ec78/4])*
    constants[0x5ec7c/4]*exp87(-constants[0x5ec80/4]/kelvin));
  const log=Math.LN2*Math.log2(Math.max(1,doping)/constants[0x5ec84/4]);
  return exp87((log+Math.sqrt(log*log+constants[0x5ec88/4]))*(constants[0x5ec8c/4]/kelvin))*base;
}
function CNIEFF(){
  s[--t]=effectiveIntrinsic(F[eax/4],F[edx/4],F);
  esp+=4;
}
// SENSIT 4bdd0. Columns are input parameters (1..20), rows are the
// same 40 outputs as SESTRT. ICECREM uses a relative perturbation of 1/20.
function SENSIT(){
  const status=eax/4,entry=esp,saved=[ebx,ecx,edx,esi,edi,ebp];
  try{
    const count=I[0x75414/4],column=I[0x755b0/4];
    const matrix=0x756ac/4+20;
    if(I[0x75410/4]===7){
      if(!I[0x76d50/4]){
        for(let row=0;row<40;row++){
          const reference=F[0x75610/4+row];
          if(reference===0)continue;
          for(let j=1;j<=count;j++){
            const idx=matrix+20*row+j;
            F[idx]=(F[idx]-reference)*20/reference;
          }
        }
      }
      if(I[0x670c8/4]){
        I[0x75410/4]=I[0x75414/4]=I[0x76ca4/4]=0;
      }else I[0x75410/4]=1;
      return;
    }
    if(!I[status]){
      I[0x76d50/4+column]=0;
      const base=matrix+column;
      for(let row=0;row<40;row++)F[base+20*row]=0;
      for(let slot=1;slot<=I[0x749a8/4];slot++){
        const first=400*(slot-1)+I[0x749a0/4],out=base+80*(slot-1);
        const {total,oxide,active}=integrateDose(slot,I,F);
        F[out]=Math.abs(F[0x6f820/4+first]);
        F[out+20]=Math.abs(F[0x71da0/4+first]);
        F[out+40]=total-oxide; F[out+60]=active;
      }
      F[0x75e7c/4+column]=F[0x74978/4]/F[0x68a74/4];
      I[0x75410/4]=4;
      esp=entry-0x30; RESDEP();
      I[0x75410/4]=2;
    }
    if(column<count && !I[0x76d50/4]){
      I[0x755b0/4]++;
      if(!I[0x76ca0/4])io.setSensiInfo(column+1,count+1);
    }else{
      I[status]=0;
      io.setSensiInfo(count+1,count+1);
      I[0x75410/4]=7;
    }
    I[0x76d4c/4]=1;
  }finally{
    [ebx,ecx,edx,esi,edi,ebp]=saved;
    esp=entry+4;
  }
}
