'use strict';

function readPiezoresistiveBridge(raw){
 if(typeof raw!=='string'||raw.length>48000)throw Error('size');
 const p=JSON.parse(raw);
 if(p?.format!=='VLSI.piezoresistive-bridge/1')throw Error('format');
 function field(value,min,max,key){
  if(!Number.isFinite(value)||value<min||value>max)throw Error(key);
  return value;
 }
 const supplyV=field(p.supplyV,0,100,'supplyV');
 const crystalAngleDeg=field(p.crystalAngleDeg,-360,360,'crystalAngleDeg');
 if(!Array.isArray(p.response)||p.response.length!==3)throw Error('response');
 const response=p.response.map((row,i)=>{
  if(!Array.isArray(row)||row.length!==3)throw Error('response.'+i);
  return row.map((v,j)=>field(v,-1e4,1e4,'response.'+i+'.'+j));
 });
 function axis(values,key){
  if(!Array.isArray(values)||values.length<2||values.length>32)throw Error(key);
  return values.map((v,i)=>{
   const x=field(v,-1e6,1e6,key+'.'+i);
   if(i&&x-values[i-1]<1e-6)throw Error(key+'.'+i);
   return x;
  });
 }
 const xUm=axis(p.field?.xUm,'field.xUm'),yUm=axis(p.field?.yUm,'field.yUm');
 if(!Array.isArray(p.field.strain)||p.field.strain.length!==yUm.length)throw Error('field.strain');
 const strain=p.field.strain.map((row,i)=>{
  const key='field.strain.'+i;
  if(!Array.isArray(row)||row.length!==xUm.length)throw Error(key);
  return row.map((cell,j)=>{
   const id=key+'.'+j;
   if(!Array.isArray(cell)||cell.length!==3)throw Error(id);
   return cell.map((v,k)=>field(v,-.02,.02,id+'.'+k));
  });
 });
 if(!Array.isArray(p.arms)||p.arms.length!==4)throw Error('arms');
 const arms=p.arms.map((arm,i)=>{
  const key='arms.'+i;
  return {resistanceOhm:field(arm?.resistanceOhm,.001,1e10,key+'.resistanceOhm'),
   xUm:field(arm?.xUm,xUm[0],xUm.at(-1),key+'.xUm'),
   yUm:field(arm?.yUm,yUm[0],yUm.at(-1),key+'.yUm'),
   lengthUm:field(arm?.lengthUm,.001,2e6,key+'.lengthUm'),
   angleDeg:field(arm?.angleDeg,-360,360,key+'.angleDeg')};
 });
 return {format:p.format,supplyV,crystalAngleDeg,response,field:{xUm,yUm,strain},arms};
}

function solvePiezoresistiveBridge(raw){
 const conditions=readPiezoresistiveBridge(raw),{supplyV,crystalAngleDeg,response,field:{xUm,yUm,strain},arms}=conditions;
 const rad=Math.PI/180,c=Math.cos(crystalAngleDeg*rad),s=Math.sin(crystalAngleDeg*rad);
 const limit=.1;
 function bracket(axis,x){
  let lo=0,hi=axis.length-1;
  while(hi-lo>1){
   const i=(hi+lo)>>1;
   if(x<axis[i])hi=i;else lo=i;
  }
  return lo;
 }
 function at(x,y){
  const i=bracket(xUm,x),j=bracket(yUm,y);
  const u=(x-xUm[i])/(xUm[i+1]-xUm[i]),v=(y-yUm[j])/(yUm[j+1]-yUm[j]);
  return strain[j][i].map((e,k)=>(1-v)*(e*(1-u)+strain[j][i+1][k]*u)+
   v*(strain[j+1][i][k]*(1-u)+strain[j+1][i+1][k]*u));
 }
 function average(arm,i){
  const a=arm.angleDeg*rad,dx=arm.lengthUm*Math.cos(a)/2,dy=arm.lengthUm*Math.sin(a)/2;
  const x=arm.xUm,y=arm.yUm;
  if(x-Math.abs(dx)<xUm[0]-1e-9||x+Math.abs(dx)>xUm.at(-1)+1e-9||
     y-Math.abs(dy)<yUm[0]-1e-9||y+Math.abs(dy)>yUm.at(-1)+1e-9)throw Error('arms.'+i+'.trace');
  const cuts=[-1,1];
  for(const [axis,mid,half] of [[xUm,x,dx],[yUm,y,dy]]){
   if(!half)continue;
   for(const v of axis){
    const t=(v-mid)/half;
    if(t>-1&&t<1)cuts.push(t);
   }
  }
  cuts.sort((a,b)=>a-b);
  const sums=[0,0,0];
  for(let j=1;j<cuts.length;j++){
   const width=cuts[j]-cuts[j-1],mid=(cuts[j]+cuts[j-1])/2,offset=width/(2*Math.sqrt(3));
   for(const t of [mid-offset,mid+offset]){
    const e=at(x+t*dx,y+t*dy);
    for(let k=0;k<3;k++)sums[k]+=width*e[k]/4;
   }
  }
  return sums;
 }
 function tensor([ex,ey,gamma]){
  const local=[c*c*ex+s*s*ey+c*s*gamma,s*s*ex+c*c*ey-c*s*gamma,2*c*s*(ey-ex)+(c*c-s*s)*gamma];
  return response.map(row=>row.reduce((sum,v,i)=>sum+v*local[i],0));
 }
 function project([xx,yy,xy],angle){
  const a=(angle-crystalAngleDeg)*rad,u=Math.cos(a),v=Math.sin(a);
  return u*u*xx+v*v*yy+2*u*v*xy;
 }
 const tensors=[];
 const rows=arms.map((arm,i)=>{
  const [exx,eyy,gxy]=average(arm,i),k=tensor([exx,eyy,gxy]);
  tensors.push(k);
  const fractionalChange=project(k,arm.angleDeg);
  if(Math.abs(fractionalChange)>limit)throw Error('arms.'+i+'.response');
  return {arm:i+1,...arm,exx,eyy,gxy,fractionalChange,loadedOhm:arm.resistanceOhm*(1+fractionalChange)};
 });
 function divider(top,bottom){
  const f=bottom.resistanceOhm/(top.resistanceOhm+bottom.resistanceOhm);
  const a=top.fractionalChange,b=bottom.fractionalChange;
  return {zero:f,change:f*(1-f)*(b-a)/(1+(1-f)*a+f*b)};
 }
 const left=divider(rows[0],rows[1]),right=divider(rows[2],rows[3]);
 const baselineV=supplyV*(left.zero-right.zero),signalV=supplyV*(left.change-right.change);
 const orientation=Array.from({length:91},(_,i)=>({angleDeg:2*i,
  fractionalChanges:tensors.map(k=>project(k,2*i))}));
 return {format:'VLSI.piezoresistive-result/1',conditions,
  frame:{crystalAngleDeg,strainOrder:['xx','yy','engineering_xy'],responseOrder:['xx','yy','tensor_xy'],
   armOrder:['left-top','left-bottom','right-top','right-bottom'],output:'left minus right',orientationField:'fixed-per-arm-average'},
  units:{lengthUm:'um',angleDeg:'deg',strain:'1',fractionalChange:'1',resistanceOhm:'ohm',signalV:'V'},
  baselineV,signalV,outputV:baselineV+signalV,orientation,rows};
}
