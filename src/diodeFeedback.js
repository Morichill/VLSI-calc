'use strict';

function readDiodeFeedback(raw){
 if(typeof raw!=='string'||raw.length>48000)throw Error('size');
 const p=JSON.parse(raw);
 if(p?.format!=='VLSI.diode-feedback/1')throw Error('format');
 function field(value,min,max,key,integer=false){
  if(!Number.isFinite(value)||value<min||value>max||(integer&&!Number.isInteger(value)))throw Error(key);
  return value;
 }
 if(!Array.isArray(p.voltageV)||p.voltageV.length<2||p.voltageV.length>64||p.voltageV[0]!==0)throw Error('voltageV');
 const voltageV=p.voltageV.map((v,i)=>{
  const value=field(v,0,5000,'voltageV.'+i);
  if(i&&value-p.voltageV[i-1]<1e-8)throw Error('voltageV.'+i);
  return value;
 });
 if(!Array.isArray(p.iv)||p.iv.length<2||p.iv.length>32)throw Error('iv');
 const iv=p.iv.map((r,i)=>{
  const key='iv.'+i,temperatureK=field(r?.temperatureK,100,1500,key+'.temperatureK');
  if(i&&temperatureK-p.iv[i-1].temperatureK<1e-5)throw Error(key+'.temperatureK');
  if(!Array.isArray(r.currentA)||r.currentA.length!==voltageV.length||r.currentA[0]!==0)throw Error(key+'.currentA');
  const currentA=r.currentA.map((v,j)=>field(v,j?r.currentA[j-1]:0,1e5,key+'.currentA.'+j));
  return {temperatureK,currentA};
 });
 const ambientK=field(p.ambientK,iv[0].temperatureK,iv.at(-1).temperatureK,'ambientK');
 const loadResistanceOhm=field(p.loadResistanceOhm,0,1e6,'loadResistanceOhm');
 const thermalResistanceKW=field(p.thermalResistanceKW,0,1e6,'thermalResistanceKW');
 if(thermalResistanceKW&&ambientK===iv.at(-1).temperatureK)throw Error('ambientK');
 const minV=field(p.supplySweep?.minV,0,voltageV.at(-1),'supplySweep.minV');
 const maxV=field(p.supplySweep?.maxV,minV,voltageV.at(-1),'supplySweep.maxV');
 if(maxV-minV<1e-8)throw Error('supplySweep.maxV');
 return {format:p.format,voltageV,iv,ambientK,loadResistanceOhm,thermalResistanceKW,
  supplySweep:{minV,maxV,points:field(p.supplySweep?.points,3,121,'supplySweep.points',true)}};
}

// Isolate all cubic roots by partitioning at its two possible extrema.
function diodeFeedbackRoots(c,residual){
 const [,b,c2,c3]=c,a=3*c3,d=2*c2,discriminant=d*d-4*a*b;
 const q=discriminant>=0?-.5*(d+(d<0?-1:1)*Math.sqrt(discriminant)):0;
 const critical=a?(discriminant>=0?(q?[q/a,b/q]:[-d/(2*a)]):[]):d?[-b/d]:[];
 const cuts=[0,...critical.filter(x=>x>0&&x<1).sort((x,y)=>x-y),1];
 const values=cuts.map(residual),roots=[];
 const zero=y=>Math.abs(y)<=1e-8;
 for(let i=0;i<cuts.length;i++){
  if(zero(values[i]))roots.push(cuts[i]);
  if(i===0||zero(values[i])||zero(values[i-1])||Math.sign(values[i])===Math.sign(values[i-1]))continue;
  const direction=values[i]>0?1:-1;
  roots.push(phRoot(x=>direction*residual(x),cuts[i-1],cuts[i]));
 }
 return roots;
}

function solveDiodeFeedback(raw){
 const conditions=readDiodeFeedback(raw);
 const {voltageV,iv,ambientK,loadResistanceOhm:R,thermalResistanceKW:Rth,supplySweep}=conditions;
 const maxTemperatureK=iv.at(-1).temperatureK;
 const interpolate=(low,high,t)=>low.map((v,i)=>v+(high[i]-v)*t);
 const bracket=(currents,U)=>{
  let lo=0,hi=voltageV.length-1;
  while(hi-lo>1){
   const j=(lo+hi)>>1;
   if(voltageV[j]+R*currents[j]<=U)lo=j;else hi=j;
  }
  return lo;
 };
 const conductance=(currents,j)=>(currents[j+1]-currents[j])/(voltageV[j+1]-voltageV[j]);
 function electrical(currents,U){
  const j=bracket(currents,U),m=conductance(currents,j);
  const delta=(U-voltageV[j]-R*currents[j])/(1+R*m);
  const diodeV=voltageV[j]+delta,currentA=currents[j]+m*delta;
  return {diodeV,currentA,powerW:diodeV*currentA};
 }
 const temperatures=[...new Set([ambientK,...iv.map(r=>r.temperatureK).filter(t=>t>ambientK)])];
 const thermalTables=temperatures.map(t=>{
  const j=iv.findIndex(r=>r.temperatureK>=t);
  if(iv[j].temperatureK===t)return iv[j].currentA;
  const lo=iv[j-1],hi=iv[j];
  return interpolate(lo.currentA,hi.currentA,(t-lo.temperatureK)/(hi.temperatureK-lo.temperatureK));
 });
 const rows=[],sweep=[];
 for(let i=0;i<supplySweep.points;i++){
  const {minV,maxV,points}=supplySweep,U=i===points-1?maxV:minV+(maxV-minV)*i/(points-1);
  const iso=electrical(thermalTables[0],U),equilibria=[];
  if(!Rth||!U)equilibria.push({temperatureK:ambientK,...iso,leftSlope:null,rightSlope:Rth?-1:null});
  else for(let j=1;j<temperatures.length;j++){
   const start=temperatures[j-1],width=temperatures[j]-start;
   const lower=thermalTables[j-1],upper=thermalTables[j];
   const cuts=[0,1];
   for(let k=1;k<voltageV.length-1;k++){
    const change=R*(upper[k]-lower[k]);
    if(!change)continue;
    const z=(U-voltageV[k]-R*lower[k])/change;
    if(z>1e-12&&z<1-1e-12)cuts.push(z);
   }
   cuts.sort((a,b)=>a-b);
   for(let k=1;k<cuts.length;k++){
    const x=cuts[k-1],y=cuts[k];
    if(y-x<1e-12)continue;
    const lo=interpolate(lower,upper,x),hi=interpolate(lower,upper,y);
    const segment=bracket(interpolate(lo,hi,.5),U);
    const t0=start+x*width,span=(y-x)*width;
    // At fixed supply the electrical solution is rational in local temperature.
    // Use values at voltage knot to avoid subtracting large intercepts.
    const den=Math.max(1+R*conductance(lo,segment),1+R*conductance(hi,segment));
    function terms(currents){
     const m=conductance(currents,segment),v=voltageV[segment],I=currents[segment],D=1+R*m;
     return [D/den,(U+R*(v*m-I))/den,(I+m*(U-v))/den];
    }
    const [D,V,I]=terms(lo),[D1,V1,I1]=terms(hi),dD=D1-D,dV=V1-V,dI=I1-I;
    const rise=ambientK-t0;
    const coefficients=[rise*D*D+Rth*V*I,
     2*rise*D*dD-span*D*D+Rth*(V*dI+dV*I),
     rise*dD*dD-2*span*D*dD+Rth*dV*dI,-span*dD*dD];
    if(coefficients.every(c=>Math.abs(c)<1e-13*Math.min(D,D1)**2))throw Error('non-isolated equilibrium');
    const at=z=>electrical(interpolate(lo,hi,z),U);
    const residual=z=>Rth*at(z).powerW-(t0+z*span-ambientK);
    for(const z of diodeFeedbackRoots(coefficients,residual)){
     const [,b,c,d]=coefficients,slope=(b+z*(2*c+3*z*d))/(span*(D+z*dD)**2);
     const temperatureK=t0+z*span,previous=equilibria.at(-1);
     if(previous&&Math.abs(previous.temperatureK-temperatureK)<=1e-8){
      if(z!==1)previous.rightSlope=slope;
     }else equilibria.push({temperatureK,...at(z),leftSlope:z===0?null:slope,rightSlope:z===1?null:slope});
    }
   }
  }
  for(const entry of equilibria){
   const slopes=[entry.leftSlope,entry.rightSlope].filter(x=>x!=null);
   const state=!Rth?'stable':slopes.length&&slopes.every(x=>x< -1e-7)?'stable':
    slopes.length&&slopes.every(x=>x>1e-7)?'unstable':'neutral';
   rows.push({supplyV:U,...entry,state,atDomainLimit:Math.abs(entry.temperatureK-maxTemperatureK)<=1e-8,
    balanceK:Rth*entry.powerW-(entry.temperatureK-ambientK),isothermalCurrentA:iso.currentA});
  }
  if(rows.length>4096)throw Error('too many equilibria');
  sweep.push({supplyV:U,isothermalCurrentA:iso.currentA,equilibria:equilibria.length});
 }
 return {format:'VLSI.diode-feedback-result/1',conditions,
  units:{supplyV:'V',diodeV:'V',currentA:'A',powerW:'W',temperatureK:'K',thermalResistanceKW:'K/W',balanceK:'K'},
  maxTemperatureK,sweep,rows};
}
