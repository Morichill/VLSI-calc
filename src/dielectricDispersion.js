'use strict';

function solveDielectricDispersion(raw,fit=fitNonnegativeColumns){
 if(typeof raw!=='string'||raw.length>48000)throw new RangeError('size');
 let input;
 try{input=JSON.parse(raw)}catch{throw new RangeError('JSON')}
 if(input?.format==='VLSI.dielectric-dispersion-result/1')input=input.conditions;
 if(input?.format!=='VLSI.dielectric-dispersion/1')throw new RangeError('format');
 const number=(v,min,max,key)=>{
  if(!Number.isFinite(v)||v<min||v>max)throw new RangeError(key);
  return v;
 };
 const material=input.material;
 if(typeof material!=='string'||!/^\s*[\p{L}\p{N}]/u.test(material)||material.length>80||/[\r\n]/.test(material))
  throw new RangeError('material');
 const temperatureK=number(input.temperatureK,1,1e5,'temperatureK');
 if(!Array.isArray(input.samples)||input.samples.length<3||input.samples.length>500)throw new RangeError('samples');
 const samples=input.samples.map((p,i)=>{
  const key='samples['+i+'].';
  const frequencyHz=number(p?.frequencyHz,1e-9,1e16,key+'frequencyHz');
  if(i&&frequencyHz<=input.samples[i-1].frequencyHz)throw new RangeError(key+'frequencyHz order');
  return {frequencyHz,epsilonReal:number(p.epsilonReal,-1e8,1e8,key+'epsilonReal'),
   epsilonImag:number(p.epsilonImag,-1e8,1e8,key+'epsilonImag')};
 });
 const minHz=number(input.band?.minHz,samples[0].frequencyHz,samples.at(-1).frequencyHz,'band.minHz');
 const maxHz=number(input.band?.maxHz,minHz,samples.at(-1).frequencyHz,'band.maxHz');
 if(maxHz-minHz<=1e-9*maxHz)throw new RangeError('band.maxHz');
 const included=samples.filter(p=>p.frequencyHz>=minHz&&p.frequencyHz<=maxHz);
 if(included.length<3)throw new RangeError('band.samples');
 const times=input.relaxationSeconds;
 if(!Array.isArray(times)||times.length<1||times.length>2)throw new RangeError('relaxationSeconds');
 times.forEach((v,i)=>{
  const cornerHz=1/(2*Math.PI*number(v,1e-18,1e9,'relaxationSeconds['+i+']'));
  if(cornerHz<minHz*(1-1e-12)||cornerHz>maxHz*(1+1e-12)||i&&v<=times[i-1])
   throw new RangeError('relaxationSeconds['+i+']');
 });
 const terms=(f,tau)=>{
  const x=2*Math.PI*f*tau,real=1/(1+x*x);
  return [real,-x*real];
 };
 const columns=[included.flatMap(()=>[1,0]),...times.map(tau=>included.flatMap(p=>terms(p.frequencyHz,tau)))];
 const values=included.flatMap(p=>[p.epsilonReal-1,p.epsilonImag]);
 const scale=Math.max(1,...values.map(Math.abs));
 const solved=fit(columns,values.map(v=>v/scale),()=>new RangeError('relaxationSeconds unresolved'));
 const [baseline,...strengths]=solved.coefficients.map(v=>v*scale);
 const epsilonInfinity=1+baseline;
 const poles=times.map((tauS,i)=>({tauS,deltaEpsilon:strengths[i]}));
 const evaluate=f=>{
  let real=epsilonInfinity,imag=0;
  for(const {tauS,deltaEpsilon} of poles){
   const [r,j]=terms(f,tauS);
   real+=deltaEpsilon*r;
   imag+=deltaEpsilon*j;
  }
  return [real,imag];
 };
 const rows=included.map(p=>{
  const [fitReal,fitImag]=evaluate(p.frequencyHz);
  return {...p,fitReal,fitImag,residualReal:p.epsilonReal-fitReal,residualImag:p.epsilonImag-fitImag};
 });
 const minimumLoss=Math.min(...Array.from({length:81},(_,i)=>-evaluate(minHz*(maxHz/minHz)**(i/80))[1]));
 const passive=epsilonInfinity>=1&&poles.every(p=>p.tauS>0&&p.deltaEpsilon>=0)&&minimumLoss>=0;
 const conditions={format:input.format,material:material.trim(),temperatureK,band:{minHz,maxHz},relaxationSeconds:times,samples};
 const parameters=poles.map((pole,i)=>({material:conditions.material,model:'Debye',convention:'exp(+iwt)',
  temperatureK,minHz,maxHz,epsilonInfinity,pole:i+1,...pole}));
 return {format:'VLSI.dielectric-dispersion-result/1',conditions,epsilonInfinity,poles,parameters,
  passive,minimumLoss,positiveImaginarySamples:included.filter(p=>p.epsilonImag>0).length,
  rmse:scale*Math.sqrt(solved.sse/values.length),rows};
}

if(typeof module!=='undefined'&&module.exports){
 const {fitNonnegativeColumns}=require('./nonnegativeFit');
 module.exports={solveDielectricDispersion:raw=>solveDielectricDispersion(raw,fitNonnegativeColumns)};
}
