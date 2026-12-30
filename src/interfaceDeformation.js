'use strict';

function interfaceDistance(a,b){
 return Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
}

function locateInterfaceNode(registeredXYUm,node,triangles,field){
 const [x,y]=registeredXYUm;
 const tolerance=1e-9;
 const key='region.points['+node+']';
 let match;
 for(const [triangle,{nodes,ax,ay,ux,uy,vx,vy,det}] of triangles.entries()){
  const dx=x-ax,dy=y-ay;
  const b=(dx*vy-dy*vx)/det,c=(ux*dy-uy*dx)/det,a=1-b-c;
  if(Math.min(a,b,c)<-tolerance)continue;
  const weights=[a,b,c].map(w=>Math.max(0,w)),total=weights[0]+weights[1]+weights[2];
  const barycentric=weights.map(w=>w/total);
  const deltaUm=field[nodes[0]].map((v,j)=>v*barycentric[0]+field[nodes[1]][j]*barycentric[1]+field[nodes[2]][j]*barycentric[2]);
  const interior=Math.min(a,b,c)>tolerance;
  if(!match)match={node,registeredXYUm,triangle,barycentric,deltaUm,interior};
  else{
   const scale=Math.max(1,...deltaUm.map(Math.abs),...match.deltaUm.map(Math.abs));
   if(interior||match.interior||interfaceDistance(deltaUm,match.deltaUm)>tolerance*scale)throw new RangeError(key+' ambiguous');
  }
 }
 if(!match)throw new RangeError(key+' outside surface');
 const {interior,...entry}=match;
 return entry;
}

function solveInterfaceDeformation(raw){
 if(typeof raw!=='string'||raw.length>48000)throw new RangeError('size');
 let spec;
 try{spec=JSON.parse(raw)}catch{throw new RangeError('JSON')}
 if(spec?.format==='VLSI.interface-deformation-result/1')spec=spec.conditions;
 if(spec?.format!=='VLSI.interface-deformation/1')throw new RangeError('format');
 const scales={nm:1e-3,um:1,mm:1e3,m:1e6};
 const scale=key=>{
  const unit=spec[key];
  if(typeof unit!=='string'||!Object.hasOwn(scales,unit))throw new RangeError(key);
  return scales[unit];
 };
 const coordinates=scale('coordinateUnit'),displacements=scale('displacementUnit');
 const vector=(v,n,key,factor)=>{
  if(!Array.isArray(v)||v.length!==n||v.some(x=>!Number.isFinite(x)||Math.abs(x*factor)>1e8))
   throw new RangeError(key);
  return v.map(x=>x*factor);
 };
 const list=(v,min,max,key)=>{
  if(!Array.isArray(v)||v.length<min||v.length>max)throw new RangeError(key);
  return v;
 };
 const indices=(v,n,count,key)=>{
  if(!Array.isArray(v)||v.length!==n||new Set(v).size!==n||
     v.some(i=>!Number.isInteger(i)||i<0||i>=count))throw new RangeError(key);
  return v;
 };
 if(spec.registration?.method!=='project-xy')throw new RangeError('registration.method');
 const [offsetX,offsetY]=vector(spec.registration.offset,2,'registration.offset',coordinates);
 const domain=spec.surface,region=spec.region;
 const surface=list(domain?.points,3,640,'surface.points').map((p,i)=>vector(p,2,'surface.points['+i+']',coordinates));
 const field=list(domain.displacement,surface.length,surface.length,'surface.displacement')
  .map((p,i)=>vector(p,3,'surface.displacement['+i+']',displacements));
 const triangles=list(domain.triangles,1,640,'surface.triangles').map((face,i)=>{
  const nodes=indices(face,3,surface.length,'surface.triangles['+i+']');
  const [[ax,ay],[bx,by],[cx,cy]]=nodes.map(j=>surface[j]);
  const ux=bx-ax,uy=by-ay,vx=cx-ax,vy=cy-ay;
  const det=ux*vy-uy*vx;
  if(Math.abs(det)<=1e-12*Math.max(ux*ux+uy*uy,vx*vx+vy*vy,(cx-bx)**2+(cy-by)**2))
   throw new RangeError('surface.triangles['+i+'] degenerate');
  return {nodes,ax,ay,ux,uy,vx,vy,det};
 });
 const rest=list(region?.points,3,640,'region.points').map((p,i)=>vector(p,3,'region.points['+i+']',coordinates));
 const connectivity=list(region.triangles,1,640,'region.triangles')
  .map((face,i)=>indices(face,3,rest.length,'region.triangles['+i+']'));
 const thicknessPairs=list(region.thicknessPairs,1,320,'region.thicknessPairs')
  .map((pair,i)=>indices(pair,2,rest.length,'region.thicknessPairs['+i+']'));
 const journal=rest.map(([x,y],node)=>locateInterfaceNode([x+offsetX,y+offsetY],node,triangles,field));
 const deformed=rest.map((point,i)=>point.map((v,j)=>v+journal[i].deltaUm[j]));
 function validateFaces(points,suffix){
  for(const [i,[ia,ib,ic]] of connectivity.entries()){
   const [a,b,c]=[points[ia],points[ib],points[ic]];
   const [u,v,w]=b.map((x,j)=>x-a[j]),[p,q,r]=c.map((x,j)=>x-a[j]);
   const area=Math.hypot(v*r-w*q,w*p-u*r,u*q-v*p);
   if(area<=1e-12*Math.max(interfaceDistance(a,b),interfaceDistance(a,c),interfaceDistance(b,c))**2)
    throw new RangeError('region.triangles['+i+'] '+suffix);
  }
 }
 validateFaces(rest,'degenerate');
 validateFaces(deformed,'collapsed');
 const rows=thicknessPairs.map(([a,b],pair)=>{
  const beforeUm=interfaceDistance(rest[a],rest[b]),afterUm=interfaceDistance(deformed[a],deformed[b]);
  if(beforeUm===0||afterUm===0)throw new RangeError('region.thicknessPairs['+pair+'] collapsed');
  return {pair,a,b,beforeUm,afterUm,changeUm:afterUm-beforeUm};
 });
 return {format:'VLSI.interface-deformation-result/1',conditions:spec,coordinateUnit:'um',
  mesh:{points:deformed,triangles:connectivity},originalPoints:rest,journal,rows,
  maximumDisplacementUm:Math.max(...journal.map(j=>Math.hypot(...j.deltaUm))),
  maximumThicknessChangeUm:Math.max(...rows.map(p=>Math.abs(p.changeUm)))};
}

if(typeof module!=='undefined'&&module.exports)module.exports={solveInterfaceDeformation};
