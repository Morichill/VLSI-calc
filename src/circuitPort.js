'use strict';

function renormalizeCircuitPort(matrix,ports,key){
 if(ports.every(p=>p.referenceOhm===p.targetOhm))return matrix;
 const add=([a,b],[c,d])=>[a+c,b+d];
 const subtract=([a,b],[c,d])=>[a-c,b-d];
 const scale=([a,b],v)=>[a*v,b*v];
 const multiply=([a,b],[c,d])=>[a*c-b*d,a*d+b*c];
 const divide=([a,b],[c,d])=>scale(multiply([a,b],[c,-d]),1/(c*c+d*d));
 const coefficients=ports.map(({referenceOhm,targetOhm})=>{
  const ratio=Math.sqrt(referenceOhm/targetOhm);
  return {direct:(ratio+1/ratio)*.5,cross:(ratio-1/ratio)*.5};
 });
 const transform=(identityTerm,matrixTerm)=>matrix.map((value,i)=>{
  const coeff=coefficients[i%2],diagonal=i===0||i===3;
  return add(scale(value,coeff[matrixTerm]),[diagonal?coeff[identityTerm]:0,0]);
 });
 // Matrices use column order S11, S21, S12, S22. B' = N a and A' = M a.
 const [a,c,b,d]=transform('direct','cross');
 const det=subtract(multiply(a,d),multiply(b,c));
 const size=Math.max(...[a,b,c,d].map(v=>Math.hypot(...v)));
 if(Math.hypot(...det)<=1e-12*size*size)throw new RangeError(key+' impedance transformation');
 const [e,g,f,h]=transform('cross','direct');
 return [
  subtract(multiply(e,d),multiply(f,c)),
  subtract(multiply(g,d),multiply(h,c)),
  subtract(multiply(f,a),multiply(e,b)),
  subtract(multiply(h,a),multiply(g,b))
 ].map(v=>divide(v,det));
}

function solveCircuitPort(raw){
 let input;
 if(typeof raw!=='string'||raw.length>48000)throw new RangeError('size');
 try{input=JSON.parse(raw)}catch{throw new RangeError('JSON')}
 if(input?.format!=='VLSI.circuit-port/1')throw new RangeError('format');
 const units=(key,values)=>{
  const unit=input[key];
  if(typeof unit!=='string'||!Object.hasOwn(values,unit))throw new RangeError(key);
  return values[unit];
 };
 const fScale=units('frequencyUnit',{Hz:1,kHz:1e3,MHz:1e6,GHz:1e9});
 const xScale=units('lengthUnit',{m:1,mm:1e-3,um:1e-6});
 const number=(v,min,max,key)=>{
  if(!Number.isFinite(v)||v<min||v>max)throw new RangeError(key);
  return v;
 };
 const commonPlaneM=number(input.commonPlane,-1e9,1e9,'commonPlane')*xScale;
 if(!Array.isArray(input.ports)||input.ports.length!==2)throw new RangeError('ports');
 const ports=input.ports.map((p,i)=>{
  const key='ports['+i+'].';
  const referenceOhm=number(p?.referenceOhm,1e-3,1e6,key+'referenceOhm');
  const targetOhm=number(p.targetOhm,1e-3,1e6,key+'targetOhm');
  const planeM=number(p.plane,-1e9,1e9,key+'plane')*xScale;
  const velocityMps=number(p.velocityMps,1,299792458,key+'velocityMps');
  const orientation=p.orientation;
  if(orientation!==1&&orientation!==-1)throw new RangeError(key+'orientation');
  return {referenceOhm,targetOhm,planeM,orientation,velocityMps,
   delayS:orientation*(commonPlaneM-planeM)/velocityMps};
 });
 if(!Array.isArray(input.samples)||input.samples.length<1||input.samples.length>500)throw new RangeError('samples');
 const axis=['S11','S21','S12','S22'];
 const limits={outsideCircle:false,nonreciprocal:false};
 let last=-1,reciprocityError=0;
 const rows=input.samples.map((sample,i)=>{
  const key='samples['+i+']';
  const frequencyHz=number(sample?.frequency,0,1e15/fScale,key+'.frequency')*fScale;
  if(frequencyHz<=last)throw new RangeError(key+'.frequency order');
  last=frequencyHz;
  if(!Array.isArray(sample.s)||sample.s.length!==4)throw new RangeError(key+'.s');
  const [p1,p2]=ports.map(p=>number(2*Math.PI*frequencyHz*p.delayS,-1e7,1e7,key+' phase'));
  const phases=[-2*p1,-(p1+p2),-(p1+p2),-2*p2];
  const translated=sample.s.map((pair,j)=>{
   if(!Array.isArray(pair)||pair.length!==2)throw new RangeError(key+'.'+axis[j]);
   const re=number(pair[0],-1e4,1e4,key+'.'+axis[j]);
   const im=number(pair[1],-1e4,1e4,key+'.'+axis[j]);
   const phase=phases[j];
   const cos=Math.cos(phase),sin=Math.sin(phase);
   return [re*cos-im*sin,re*sin+im*cos];
  });
  const out=renormalizeCircuitPort(translated,ports,key);
  const error=Math.hypot(out[1][0]-out[2][0],out[1][1]-out[2][1]);
  reciprocityError=Math.max(reciprocityError,error);
  limits.nonreciprocal ||= error>1e-9*Math.max(1,Math.hypot(...out[1]),Math.hypot(...out[2]));
  limits.outsideCircle ||= Math.hypot(...out[0])>1+1e-9||Math.hypot(...out[3])>1+1e-9;
  const row={frequencyHz};
  out.forEach(([re,im],j)=>{
   row[axis[j]+'Re']=re;
   row[axis[j]+'Im']=im;
  });
  return row;
 });
 return {format:'VLSI.circuit-port-result/1',ports,commonPlaneM,reciprocityError,limits,rows};
}

function circuitPortTouchstone(result){
 const {ports,commonPlaneM,rows}=result;
 return [
  '[Version] 2.0',
  '! VLSI Studio common reference plane (m): '+commonPlaneM,
  '! Signed one-way delay per port (s): '+ports.map(p=>p.delayS).join(' '),
  '# Hz S RI R '+ports[0].targetOhm,
  '[Number of Ports] 2',
  '[Two-Port Data Order] 21_12',
  '[Number of Frequencies] '+rows.length,
  '[Reference] '+ports.map(p=>p.targetOhm).join(' '),
  '[Matrix Format] Full',
  '[Network Data]',
  ...rows.map(row=>Object.values(row).join(' ')),
  '[End]',
  ''
 ].join('\n');
}

if(typeof module!=='undefined'&&module.exports)module.exports={solveCircuitPort,circuitPortTouchstone};
