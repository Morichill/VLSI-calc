'use strict';

// Gmsh linear cells. Each face is wound outwards for a positive Jacobian.
const assemblyTypes={
 tet4:{type:4,size:4,faces:[[0,2,1],[0,1,3],[1,2,3],[2,0,3]]},
 prism6:{type:6,size:6,faces:[[0,2,1],[3,4,5],[0,1,4,3],[1,2,5,4],[2,0,3,5]]}
};
function assemblyVolume(points){
 const sub=(p,q)=>p.map((x,i)=>x-q[i]);
 const det=([a,b,c],[d,e,f],[g,h,i])=>a*(e*i-f*h)-b*(d*i-f*g)+c*(d*h-e*g);
 const [a,b,c,d,e,f]=points;
 const u=sub(b,a),v=sub(c,a);
 if(points.length===4){
  const minimum=det(u,v,sub(d,a));
  return {volume:minimum/6,minimum};
 }
 // In a wedge J is affine on each triangular slice and quadratic in height.
 // Its minimum is on a vertical edge. Simpson integration is exact here.
 const du=sub(sub(e,d),u),dv=sub(sub(f,d),v);
 let minimum=Infinity,volume=0;
 for(let i=0;i<3;i++){
  const w=sub(points[i+3],points[i]);
  const A=det(du,dv,w),B=det(du,v,w)+det(u,dv,w),C=det(u,v,w);
  const at=t=>(A*t+B)*t+C;
  minimum=Math.min(minimum,C,at(1));
  if(A>0&&B<0&&-B<2*A)minimum=Math.min(minimum,at(-B/(2*A)));
  volume+=(C+4*at(.5)+at(1))/36;
 }
 return {volume,minimum};
}

function checkMeshAssembly(raw){
 const check=(ok,key)=>{if(!ok)throw new RangeError(key)};
 check(typeof raw==='string'&&raw.length<=48000,'size');
 let spec;
 try{spec=JSON.parse(raw)}catch{throw new RangeError('JSON')}
 if(spec?.format==='VLSI.mesh-assembly-result/1')spec=spec.conditions;
 check(spec?.format==='VLSI.mesh-assembly/1','format');
 check(['um','nm','mm','m'].includes(spec.unit),'unit');
 check(spec.order==='gmsh-1','order');
 const {nodes,cells,materials,surfaces}=spec;
 for(const key of ['nodes','cells','materials','surfaces'])check(Array.isArray(spec[key])&&spec[key].length,key);
 const coordinates=new Set();
 nodes.forEach((point,i)=>{
  check(Array.isArray(point)&&point.length===3&&point.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e9),'nodes['+i+']');
  check(!coordinates.has(point.join()),'nodes['+i+'] duplicate');
  coordinates.add(point.join());
 });
 const materialTags=new Set();
 for(const [key,groups] of [['materials',materials],['surfaces',surfaces]]){
  const tags=key==='materials'?materialTags:new Set(),names=new Set();
  groups.forEach((g,i)=>{
   const path=key+'['+i+']';
   check(Number.isInteger(g?.tag)&&g.tag>0&&g.tag<=2147483647&&!tags.has(g.tag),path+'.tag');
   check(typeof g.name==='string'&&/^[^"\\\x00-\x1f\x7f]{1,80}$/.test(g.name)&&g.name.trim()===g.name&&!names.has(g.name),path+'.name');
   tags.add(g.tag);names.add(g.name);
  });
 }
 function vertices(ids,sizes,path){
  check(Array.isArray(ids)&&sizes.includes(ids.length)&&new Set(ids).size===ids.length&&
   ids.every(n=>Number.isInteger(n)&&n>=1&&n<=nodes.length),path+'.vertices');
 }
 const keyOf=ids=>ids.slice().sort((a,b)=>a-b).join(',');
 function sameCycle(a,b){
  const start=b.indexOf(a[0]);
  return a.every((v,i)=>v===b[(start+i)%b.length]);
 }
 const faces=new Map(),used=new Set(),cellKeys=new Set(),issues=[],rows=[];
 const report=(kind,ids,owners)=>issues.push({kind,vertices:ids.join(' '),cells:owners.map(x=>x.cell).join(' ')});
 cells.forEach((cell,i)=>{
  const path='cells['+i+']';
  check(typeof cell?.type==='string'&&Object.hasOwn(assemblyTypes,cell.type),path+'.type');
  const shape=assemblyTypes[cell.type],ids=cell.vertices;
  check(materialTags.has(cell.material),path+'.material');
  vertices(ids,[shape.size],path);
  for(const n of ids)used.add(n);
  const {volume,minimum}=assemblyVolume(ids.map(n=>nodes[n-1]));
  const status=cellKeys.has(keyOf(ids))?'duplicate':minimum<0?'inverted':minimum===0?'degenerate':'ok';
  cellKeys.add(keyOf(ids));
  rows.push({cell:i+1,type:cell.type,material:cell.material,volume,minimumJacobian:minimum,status});
  for(const face of shape.faces){
   const winding=face.map(j=>ids[j]),key=keyOf(winding);
   if(!faces.has(key))faces.set(key,[]);
   faces.get(key).push({cell:i+1,material:cell.material,winding});
  }
 });
 check(used.size===nodes.length,'nodes unused');
 for(const tag of materialTags)check(cells.some(c=>c.material===tag),'materials unused '+tag);
 const declared=new Map();
 surfaces.forEach((s,i)=>{
  const path='surfaces['+i+']';
  check(Array.isArray(s.materials)&&[1,2].includes(s.materials.length)&&s.materials.every(id=>materialTags.has(id))&&
   new Set(s.materials).size===s.materials.length,path+'.materials');
  check(Array.isArray(s.faces)&&s.faces.length,path+'.faces');
  s.faces.forEach((ids,j)=>{
   vertices(ids,[3,4],path+'.faces['+j+']');
   const key=keyOf(ids),owners=faces.get(key)||[];
   if(declared.has(key))report('repeated',ids,owners);
   declared.set(key,s.tag);
   const from=owners.find(o=>o.material===s.materials[0]);
   if(!owners.length)report('orphan',ids,owners);
   else if(keyOf(owners.map(o=>o.material))!==keyOf(s.materials))report('mismatch',ids,owners);
   else if(!sameCycle(ids,from.winding))report('winding',ids,owners);
  });
 });
 let adjacent=0;
 for(const [key,owners] of faces){
  const [a,b]=owners;
  if(owners.length>2){report('nonmanifold',a.winding,owners);continue}
  if(b){
   adjacent++;
   if(!sameCycle(a.winding,b.winding.slice().reverse()))report('orientation',a.winding,owners);
  }
  if((!b||a.material!==b.material)&&!declared.has(key))report('gap',a.winding,owners);
 }
 const valid=!issues.length&&rows.every(r=>r.status==='ok');
 return {format:'VLSI.mesh-assembly-result/1',conditions:spec,volumeUnit:spec.unit+'³',valid,adjacent,issues,rows,
  totalVolume:valid?rows.reduce((s,r)=>s+r.volume,0):null};
}

function assemblyMSH(result){
 if(!result.valid)throw new RangeError('mesh');
 const {nodes,cells,materials,surfaces,unit}=result.conditions;
 const names=[...materials.map(g=>[3,g.tag,g.name]),...surfaces.map(g=>[2,g.tag,g.name])];
 const elements=[];
 for(const s of surfaces)for(const id of s.faces)elements.push({tag:s.tag,type:id.length===3?2:3,id});
 for(const c of cells)elements.push({tag:c.material,type:assemblyTypes[c.type].type,id:c.vertices});
 const groups=new Map();
 for(const {type,tag} of elements)groups.set(type+':'+tag,[type,tag]);
 const text=gmshText({nodes,elements},names,groups.values());
 return text+'$Comments\nlengthUnit='+unit+'\norder=gmsh-1\n$EndComments\n';
}
