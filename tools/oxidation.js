// OXID1, 4de50..4e728. Only the ABI adapter passes stack references to
// unconverted routines. The COMMON views below are the explicit in/out state.
function OXID1(){
  const status=eax, savedB=ebx, savedC=ecx, frame=esp-=0x6c;
  const ops={
    diffusion(kelvin){
      I[(frame+52)/4]=0; F[(frame+16)/4]=kelvin;
      eax=frame+52; edx=frame+16; esp-=4; OXDIFT();
    },
    sensitivity(deal){
      I[(frame+52)/4]=I[(frame+20)/4]=7;
      eax=frame+(deal?52:20); edx=frame+(deal?20:52); esp-=4; SENINP();
    },
    position(element){
      I[(frame+36)/4]=element;
      eax=frame+36; edx=frame+40; esp-=4; ELPOS();
      return I[(frame+40)/4];
    },
    remesh(oxide,total,depth){
      I[(frame+28)/4]=oxide; I[(frame+44)/4]=total;
      I[(frame+20)/4]=I[(frame+52)/4]=0; F[(frame+8)/4]=depth;
      eax=frame+28; edx=frame+44; ebx=frame+20; ecx=frame+8;
      esp-=4; I[esp/4]=frame+52; esp-=4; NEWVER();
    }
  };
  try{
    if(!prepareOxidation(I,F,ops))I[status/4]=1;
  }finally{
    ebx=savedB; ecx=savedC; esp=frame+0x70;
  }
}
function prepareOxidation(words,reals,ops){
  const f=Math.fround, pressureScale=f(1.019), kB=f(8.616e-5);
  const mode=words[0x698f4/4], group=3*words[0x6d630/4]+mode;
  const deal=words[0x6d624/4+group]===1;
  const given=words[0x69838/4]>0, timed=words[0x69834/4]>0;
  const ratio=reals[0x68a74/4], current=reals[0x74978/4], target=reals[0x69a7c/4];
  const dt=reals[0x69a78/4], temp=reals[0x69a74/4];

  if(mode>=1 && mode<=3){
    words[0x7d7e8/4]=1;
    reals[0x7d69c/4]=words[0x69844/4]>0?reals[0x69a88/4]*pressureScale:1;
    words[0x7af8c/4]=mode;
    if(deal){
      const d=0x6db54/4+11*group;
      reals[0x7d754/4]=reals[d+9]; reals[0x7d750/4]=reals[d+10];
      reals[0x7afc0/4]=1/reals[d+8];
      // Crossover temperatures for the linear and parabolic branches.
      for(const k of [0,2]){
        const low=reals[d+k], high=reals[d+k+4];
        reals[0x7d748/4+k/2]=low<=0?-1:high<=0?1e30:
          (reals[d+k+1]-reals[d+k+5])/(Math.LN2*Math.log2(low/high)*kB);
      }
    }
    ops.diffusion(temp+f(273.15));
    // Internal inverse problem. The interactive parser accepts one constraint.
    if(given && timed){
      if(deal)reals[0x7afc0/4]=0;
      if(f(ratio*target)<=current)return false;
      if(deal){
        const x=current/ratio;
        reals[0x69a88/4]=((target-x)/reals[0x7afbc/4]+
          (target*target-x*x)/reals[0x7d694/4])/dt/pressureScale;
      }else{
        const p=0x6dccc/4+13*group, hcl=reals[0x69aa4/4];
        reals[0x7d778/4]=hcl===0?reals[0x7d774/4]:
          Math.pow(hcl,reals[p+8])*(reals[0x7d774/4]*reals[p+6]);
        reals[0x7d77c/4]=hcl!==0?reals[p+2]+reals[p+7]:
          temp>reals[p+3]?(temp-reals[p+3])*reals[p+4]+reals[p+2]:reals[p+2];
        const scale=reals[0x7d778/4], exponent=reals[0x7d77c/4];
        if(scale===0 || exponent<=0){
          if(words[0x75410/4]<=1){words[0x76db0/4]=1; throw Error("MODEL")}
          return false;
        }
        const q=Math.pow(target/current*ratio,1/exponent);
        const effective=q*dt/(q-1);
        reals[0x69a88/4]=Math.pow(target/scale/Math.pow(effective,exponent),1/reals[p+5])/pressureScale;
      }
      if(words[0x75410/4]===1)ops.sensitivity(deal);
      const pressure=reals[0x69a88/4]*pressureScale;
      reals[0x7d69c/4]=pressure;
      if(deal){
        reals[0x7afbc/4]*=pressure;
        reals[0x7d694/4]*=reals[0x7d69c/4];
      }
    }
    if(!deal)reals[0x7afb8/4]=0;
    else if((given && timed) || (reals[0x7afbc/4]>0 && reals[0x7d694/4]>0)){
      reals[0x7afb8/4]=1/(ratio*reals[0x7afbc/4]);
      reals[0x7d698/4]=2/(ratio*ratio*reals[0x7d694/4]);
    }
  }else{
    reals[0x7afb8/4]=0; words[0x7d7e8/4]=0;
  }
  reals[0x7afcc/4]=reals[0x7afd0/4]=reals[0x7afd4/4]=current;
  words[0x7d7e0/4]=words[0x670c4/4]; words[0x7d7e4/4]=words[0x670c8/4];
  const linear=reals[0x7afb8/4], quadratic=reals[0x7d698/4];
  if(given){
    reals[0x7d770/4]=current;
    reals[0x74978/4]=ratio*target;
  }else if(linear!==0){
    const slope=linear+quadratic*current;
    reals[0x74978/4]=((quadratic*current+2*linear)*current+2*dt)/
      (linear+Math.sqrt(slope*slope+2*quadratic*dt));
  }
  words.fill(0,0x7af74/4,0x7af8c/4);
  const count=Math.trunc(reals[0x69a70/4]);
  for(let j=0;j<count;j++)words[0x7af70/4+ops.position(words[0x698dc/4+j])]=1;
  if(linear!==0){
    const oxide=reals[0x74978/4]/ratio, depth=reals[0x74994/4];
    const length=f(depth-reals[0x74978/4]), nodes=words[0x749a4/4];
    const dx=f(length/(nodes-(words[0x749a0/4]+0.5)));
    const clamp=x=>Math.min(100,Math.max(10,Math.trunc(x-0.5)));
    const total=Math.min(400,Math.trunc(length/dx+clamp(oxide/dx)+0.5));
    if(total>nodes)ops.remesh(clamp(oxide/(length+oxide)*total),total,depth);
  }
  const first=words[0x749a0/4], end=words[0x749a4/4];
  words[0x7af70/4]=end-first-1;
  reals[0x7aff0/4]=timed?dt:1e30; reals[0x69a78/4]=0;
  let phosphorus=0;
  for(let j=1;j<=words[0x749a8/4];j++)if(words[0x749a8/4+j]===2)phosphorus=j;
  words[0x7af90/4]=phosphorus; words[0x7d808/4]=1;
  if(phosphorus)for(let j=first;j<end;j++){
    if(Math.abs(reals[0x6f820/4+(phosphorus-1)*400+j])>f(1e17))words[0x7d808/4]=0;
  }
  return true;
}
