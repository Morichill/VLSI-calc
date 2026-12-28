'use strict';

function readContactNoise(raw){
 if(typeof raw!=='string'||raw.length>48000)throw Error('size');
 const p=JSON.parse(raw);
 if(p?.format!=='VLSI.contact-noise/1')throw Error('format');
 function field(value,min,max,key){
  if(!Number.isFinite(value)||value<min||value>max)throw Error(key);
  return value;
 }
 const temperatureK=field(p.temperatureK,100,900,'temperatureK');
 const biasV=field(p.biasV,-5000,5000,'biasV');
 if(!Array.isArray(p.spectrum)||p.spectrum.length<3||p.spectrum.length>600)throw Error('spectrum');
 const spectrum=p.spectrum.map((point,i)=>{
  const key='spectrum.'+i,f=field(point?.frequencyHz,1e-6,1e10,key+'.frequencyHz');
  if(i&&f<=p.spectrum[i-1].frequencyHz)throw Error(key+'.frequencyHz');
  return {frequencyHz:f,psdA2PerHz:field(point?.psdA2PerHz,0,1e12,key+'.psdA2PerHz')};
 });
 const low=spectrum[0].frequencyHz,high=spectrum.at(-1).frequencyHz;
 const minHz=field(p.band?.minHz,low,high,'band.minHz'),maxHz=field(p.band?.maxHz,minHz,high,'band.maxHz');
 if(maxHz-minHz<=1e-12*maxHz)throw Error('band.maxHz');
 const cornerHz=p.cornerHz==null?null:field(p.cornerHz,low,high,'cornerHz');
 return {format:p.format,temperatureK,biasV,band:{minHz,maxHz},cornerHz,spectrum};
}

function solveContactNoise(raw){
 const conditions=readContactNoise(raw);
 const {spectrum,band,cornerHz}=conditions;
 const values=spectrum.map(v=>v.psdA2PerHz),peak=Math.max(...values)||1;
 const f=spectrum.map(v=>v.frequencyHz);
 const lorentz=x=>cornerHz===null?0:1/(1+(x/cornerHz)**2);
 const columns=[f.map(()=>1),f.map(x=>1/x)];
 if(cornerHz!==null)columns.push(f.map(lorentz));
 const fit=fitNonnegativeColumns(columns,values.map(v=>v/peak),()=>Error('unresolved spectrum'));
 const [whiteA2PerHz,flickerAt1HzA2PerHz,lorentzPlateauA2PerHz=0]=fit.coefficients.map(v=>v*peak);
 const components={whiteA2PerHz,flickerAt1HzA2PerHz,lorentzPlateauA2PerHz};
 const rows=spectrum.map(({frequencyHz:x,psdA2PerHz})=>{
  const flickerA2PerHz=flickerAt1HzA2PerHz/x,lorentzA2PerHz=lorentzPlateauA2PerHz*lorentz(x);
  const fitA2PerHz=whiteA2PerHz+flickerA2PerHz+lorentzA2PerHz;
  return {frequencyHz:x,psdA2PerHz,fitA2PerHz,residualA2PerHz:psdA2PerHz-fitA2PerHz,
   whiteA2PerHz,flickerA2PerHz,lorentzA2PerHz};
 });
 const {minHz,maxHz}=band;
 function integrate(hi){
  const width=hi-minHz;
  const whiteA2=whiteA2PerHz*width,flickerA2=flickerAt1HzA2PerHz*Math.log1p(width/minHz);
  const lorentzA2=cornerHz===null?0:lorentzPlateauA2PerHz*cornerHz*
   Math.atan2(width/cornerHz,1+(hi/cornerHz)*(minHz/cornerHz));
  return {frequencyHz:hi,whiteA2,flickerA2,lorentzA2,totalA2:whiteA2+flickerA2+lorentzA2};
 }
 const integrated=integrate(maxHz);
 const cumulative=Array.from({length:81},(_,i)=>integrate(i===80?maxHz:minHz*(maxHz/minHz)**(i/80)));
 return {format:'VLSI.contact-noise-passport/1',conditions,
  units:{frequencyHz:'Hz',psdA2PerHz:'A^2/Hz',totalA2:'A^2',rmsA:'A',biasV:'V',temperatureK:'K'},
  components,integrated,rmsA:Math.sqrt(integrated.totalA2),
  rmseA2PerHz:peak*Math.sqrt(fit.sse/values.length),rows,cumulative};
}
