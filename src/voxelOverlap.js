'use strict';

const voxelBoxFaces=[
 [0,2,6,4],[1,5,7,3],[0,4,5,1],
 [2,3,7,6],[0,1,3,2],[4,6,7,5]
];

function voxelRotation(anglesDeg){
 const [rx,ry,rz]=anglesDeg.map(deg=>deg*Math.PI/180);
 const [cx,cy,cz]=[rx,ry,rz].map(Math.cos);
 const [sx,sy,sz]=[rx,ry,rz].map(Math.sin);
 // Local roll, then pitch, then yaw. Coordinates are relative to the box center.
 return [
  [cz*cy,cz*sy*sx-sz*cx,cz*sy*cx+sz*sx],
  [sz*cy,sz*sy*sx+cz*cx,sz*sy*cx-cz*sx],
  [-sy,cy*sx,cy*cx]
 ];
}

function orientedVoxelBox(size,anglesDeg){
 const matrix=voxelRotation(anglesDeg);
 const vertices=Array.from({length:8},(_,i)=>{
  const [x,y,z]=size.map((length,axis)=>length*((i&(1<<axis))?0.5:-0.5));
  return matrix.map(([a,b,c])=>a*x+b*y+c*z);
 });
 const limits=[0,1,2].map(axis=>{
  const values=vertices.map(v=>v[axis]);
  return [Math.min(...values),Math.max(...values)];
 });
 return {faces:voxelBoxFaces.map(face=>face.map(i=>vertices[i])),limits,matrix};
}

function clipVoxelFaces(faces,axis,limit,keepGreater){
 const inside=v=>keepGreater?v[axis]>=limit:v[axis]<=limit;
 const clipped=[],cap=new Map();
 for(const face of faces){
  const next=[];
  let a=face.at(-1),aInside=inside(a);
  for(const b of face){
   const bInside=inside(b);
   if(aInside!==bInside){
    // Use the same endpoint order for a shared edge in either face.
    const [left,right]=a[axis]<b[axis]?[a,b]:[b,a];
    const t=(limit-left[axis])/(right[axis]-left[axis]);
    const v=t===0?left:t===1?right:left.map((value,i)=>i===axis?limit:value+t*(right[i]-value));
    if(next.at(-1)!==v)next.push(v);
    cap.set(v.join(','),v);
   }
   if(bInside&&next.at(-1)!==b)next.push(b);
   a=b;aInside=bInside;
  }
  if(next.length>1&&next[0]===next.at(-1))next.pop();
  if(next.length>=3)clipped.push(next);
 }
 if(cap.size>=3){
  const [u,v]=[0,1,2].filter(i=>i!==axis),boundary=[...cap.values()];
  const mean=k=>boundary.reduce((sum,p)=>sum+p[k],0)/boundary.length;
  const x=mean(u),y=mean(v);
  const angle=p=>Math.atan2(p[v]-y,p[u]-x);
  boundary.sort((a,b)=>angle(a)-angle(b));
  clipped.push(boundary);
 }
 return clipped;
}

function voxelPolyhedronVolume(faces){
 if(faces.length<4)return 0;
 const center=[0,0,0];
 let count=0;
 for(const face of faces){
  for(const p of face){
   center[0]+=p[0];center[1]+=p[1];center[2]+=p[2];count++;
  }
 }
 const [x,y,z]=center.map(v=>v/count);
 let sum=0;
 for(const [a,...rest] of faces){
  const ax=a[0]-x,ay=a[1]-y,az=a[2]-z;
  for(let i=1;i<rest.length;i++){
   const [b,c]=[rest[i-1],rest[i]];
   const bx=b[0]-x,by=b[1]-y,bz=b[2]-z,cx=c[0]-x,cy=c[1]-y,cz=c[2]-z;
   // A convex polyhedron is a union of tetrahedra from an interior center.
   sum+=Math.abs(ax*(by*cz-bz*cy)+ay*(bz*cx-bx*cz)+az*(bx*cy-by*cx));
  }
 }
 return sum/6;
}

function clipVoxelInterval(faces,axis,[lo,hi],[boxLo,boxHi]){
 if(!faces.length||boxHi<=lo||boxLo>=hi)return [];
 if(lo>boxLo)faces=clipVoxelFaces(faces,axis,lo,true);
 if(faces.length&&hi<boxHi)faces=clipVoxelFaces(faces,axis,hi,false);
 return faces;
}

if(typeof module!=='undefined')module.exports={voxelRotation,orientedVoxelBox,clipVoxelInterval,voxelPolyhedronVolume};
