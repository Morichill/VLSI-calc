'use strict';

function solveSpectralCoating(raw,optics=nqOptics){
 if(typeof raw!=='string'||raw.length>48000)throw new RangeError('size');
 let input;
 try{input=JSON.parse(raw)}catch{throw new RangeError('JSON')}
 if(input?.format==='VLSI.spectral-coating-result/1')input=input.conditions;
 if(input?.format!=='VLSI.spectral-coating/1')throw new RangeError('format');
 const number=(v,min,max,key)=>{
  if(!Number.isFinite(v)||v<min||v>max)throw new RangeError(key);
  return v;
 };
 function range(key,min,max){
  const r=input[key];
  const start=number(r?.min,min,max,key+'.min'),end=number(r?.max,start,max,key+'.max');
  const count=number(r?.count,1,41,key+'.count');
  if(!Number.isInteger(count)||(count===1?start!==end:start===end))throw new RangeError(key+'.count');
  return Array.from({length:count},(_,i)=>i===count-1?end:start+(end-start)*i/(count-1));
 }
 const wavelengths=range('wavelengthNm',100,1e6),angles=range('angleDeg',0,85);
 if(wavelengths.length*angles.length>1024)throw new RangeError('grid size');
 const substrateN=number(input.substrateN,1,10,'substrateN');
 const {polarization,coherence}=input;
 if(!['s','p','unpolarized'].includes(polarization))throw new RangeError('polarization');
 if(!['coherent','phase-averaged'].includes(coherence))throw new RangeError('coherence');
 if(!Array.isArray(input.layers)||input.layers.length<1||input.layers.length>16)throw new RangeError('layers');
 const spacer=coherence==='phase-averaged'?input.averagedLayer:null;
 if(coherence==='phase-averaged'&&(!Number.isInteger(spacer)||spacer<0||spacer>=input.layers.length))
  throw new RangeError('averagedLayer');
 const stack=input.layers.map((layer,i)=>{
  const key='layers['+i+']',thickness=number(layer?.thicknessNm,1e-4,1e9,key+'.thicknessNm');
  if(layer.spectrum===undefined){
   const n=number(layer.n,1,20,key+'.n'),k=number(layer.k,0,20,key+'.k');
   if(i===spacer&&k!==0)throw new RangeError(key+'.k · averaged layer must be lossless');
   return ()=>[thickness,n,k];
  }
  if(layer.n!==undefined||layer.k!==undefined)throw new RangeError(key+'.spectrum');
  if(!Array.isArray(layer.spectrum)||layer.spectrum.length<2||layer.spectrum.length>200)
   throw new RangeError(key+'.spectrum');
  const knots=layer.spectrum.map((point,j)=>{
   const row=key+'.spectrum['+j+']';
   if(!Array.isArray(point)||point.length!==3)throw new RangeError(row);
   const [wave,n,k]=point;
   number(wave,100,1e6,row+'.wavelengthNm');
   if(j&&wave<=layer.spectrum[j-1][0])throw new RangeError(row+'.wavelengthNm order');
   number(n,1,20,row+'.n');
   number(k,0,i===spacer?0:20,row+'.k');
   return point;
  });
  if(wavelengths[0]<knots[0][0]||wavelengths.at(-1)>knots.at(-1)[0])throw new RangeError(key+'.spectrum coverage');
  return wave=>{
   const upper=knots.findIndex(point=>point[0]>=wave);
   if(upper===0)return [thickness,...knots[0].slice(1)];
   const [lo,n0,k0]=knots[upper-1],[hi,n1,k1]=knots[upper],fraction=(wave-lo)/(hi-lo);
   return [thickness,n0+(n1-n0)*fraction,k0+(k1-k0)*fraction];
  };
 });
 const films=wavelengths.map(wave=>stack.map(layer=>layer(wave)));
 const rows=angles.flatMap(angleDeg=>wavelengths.map((wavelengthNm,i)=>{
  const calc=pol=>optics(films[i],wavelengthNm,angleDeg,substrateN,pol,false,false,spacer);
  let {R,T,A}=calc(polarization==='p'?'p':'s');
  if(polarization==='unpolarized'){
   const p=calc('p');
   R=(R+p.R)/2;T=(T+p.T)/2;A=(A+p.A)/2;
  }
  const residual=R+T+A-1, tolerance=1e-8;
  if(![R,T,A,residual].every(Number.isFinite)||Math.min(R,T,A)<-tolerance||Math.abs(residual)>tolerance)
   throw new RangeError('optical balance · '+angleDeg+' °, '+wavelengthNm+' nm');
  return {angleDeg,wavelengthNm,R,T,A,residual};
 }));
 return {format:'VLSI.spectral-coating-result/1',conditions:input,units:{wavelengthNm:'nm',angleDeg:'deg',R:'1',T:'1',A:'1'},
  wavelengths,angles,rows,maximumBalanceError:Math.max(...rows.map(p=>Math.abs(p.residual)))};
}
