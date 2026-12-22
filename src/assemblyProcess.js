'use strict';
// Mechanical units are mm, N and MPa. Thermal networks use K, W and seconds.
const assemblyProcess=(()=>{
 const ok=labCheck,arr=(n,f)=>Array.from({length:n},(_,i)=>f(i)),N=41;
 const sum=a=>a.reduce((s,v)=>s+v,0),mean=a=>sum(a)/a.length;
 const clip=x=>Math.min(1,Math.max(0,x)),sq=x=>x*x;
 const format='VLSI-assembly/1';
 // Temperature, E in MPa, expansion in ppm/K, k in W/(m K).
 const tables={
  Si:[[250,133000,2.2,170],[300,130000,2.6,148],[500,124000,3.8,85]],
  glass:[[250,73000,3.1,1.1],[300,72000,3.3,1.2],[500,68000,3.8,1.4]],
  Cu:[[250,125000,16,405],[300,120000,16.7,398],[500,110000,18,380]],
  epoxy:[[250,4500,36,.23],[300,3000,45,.22],[500,350,95,.19]],
  solder:[[250,54000,20,55],[300,45000,22,50],[500,12000,26,38]],
  AlN:[[250,320000,4,190],[300,310000,4.5,170],[500,290000,5,120]]
 };
 function property(name,T){
  const a=tables[name];ok(Array.isArray(a)&&Number.isFinite(T));
  const i=T<300?0:1,u=a[i],v=a[i+1],f=clip((T-u[0])/(v[0]-u[0]));
  const [E,alpha,k]=u.slice(1).map((x,j)=>x+(v[j+1]-x)*f);
  return {E,alpha:alpha*1e-6,k};
 }
 function transform([x,y,z],frame,back=false){
  const c=Math.cos(frame.angle),s=Math.sin(frame.angle);
  if(back){
   x-=frame.x;y-=frame.y;
   return [c*x+s*y,c*y-s*x,z-frame.z];
  }
  return [frame.x+c*x-s*y,frame.y+s*x+c*y,z+frame.z];
 }
 function prism(poly,h){
  ok(poly.length>=3&&h>0);
  const area=Math.abs(sum(poly.map(([x,y],j)=>{
   const [u,v]=poly[(j+1)%poly.length];return x*v-u*y;
  })))/2;
  ok(area>0);
  return {poly,h,area,volume:area*h};
 }
 function pairs(items){
  const seen=new Set();
  for(const [a,b] of items){
   const key=[a,b].sort().join('/');
   ok(a!==b&&!seen.has(key));seen.add(key);
  }
  return items;
 }
 function assembly(p,joint){
  const x=p.L/2,y=p.W/2,poly=[[-x,-y],[x,-y],[x,y],[-x,y]];
  let z=0;
  const root={x:p.X,y:p.Y,z:0,angle:p.angle*Math.PI/180};
  const layers=['base','joint','die'].map((id,j)=>{
   const h=[p.base,p.bond,p.die][j]*.001;
   const body={id,parent:'module',material:[p.baseMat,joint,'Si'][j],frame:{x:0,y:0,z,angle:0},...prism(poly,h)};
   z+=h;return body;
  });
  const links=pairs([['base.top','joint.bottom'],['joint.top','die.bottom']]);
  return {root,layers,links};
 }
 function project(cells,n=N){
  ok(Array.isArray(cells)&&cells.length>0&&cells.length<=1024);
  let length=0;
  for(const c of cells){
   ok(c.l===length&&Number.isFinite(c.r)&&c.r>length&&Number.isFinite(c.stress)&&Math.abs(c.stress)<=1e5&&Number.isFinite(c.temperature)&&c.temperature>0&&c.temperature<=5000);
   length=c.r;
  }
  return arr(n,j=>{
   const l=j*length/n,r=(j+1)*length/n;
   const weight=c=>Math.max(0,Math.min(c.r,r)-Math.max(c.l,l))/(r-l);
   return {l,r,stress:sum(cells.map(c=>weight(c)*c.stress)),temperature:sum(cells.map(c=>weight(c)*c.temperature))};
  });
 }
 // Exact integral of a circular void inside each strip of the bond plane.
 function voidMap(p){
  const r=p.radius;
  ok(Math.abs(p.cx)+r<=p.L/2&&Math.abs(p.cy)+r<=p.W/2);
  function integral(x){
   if(!r)return 0;
   const t=Math.max(-1,Math.min(1,(x-p.cx)/r));
   return r*r*(Math.asin(t)+t*Math.sqrt(Math.max(0,1-t*t)));
  }
  return arr(N,j=>{
   const dx=p.L/N,x=(j+.5-N/2)*dx,area=dx*p.W;
   const defect=integral(x+dx/2)-integral(x-dx/2);
   return {x,area,defect,contact:Math.max(0,area-defect)};
  });
 }
 // Composite strip with linear through-thickness strain. Solve force and moment balance.
 function plate(model,T,delta,stress){
  let A=0,B=0,D=0,F=0,M=0;
  for(const a of model.layers){
   const {E,alpha}=property(a.material,T),z=a.frame.z+a.h/2,e=E*a.h;
   const strain=alpha*delta-(a.id==='die'?stress/E:0);
   A+=e;B+=e*z;D+=e*(z*z+a.h*a.h/12);F+=e*strain;M+=e*strain*z;
  }
  return {curvature:(A*M-B*F)/(A*D-B*B),strain:(D*F-B*M)/(A*D-B*B),rigidity:D-B*B/A};
 }
 // Unilateral normal springs. The vertical offset is determined by the applied force.
 function contact(map,p,stiffness,force,curvature){
  const gap=map.map(a=>p.tilt*.001*a.x+.5*curvature*a.x*a.x);
  const area=sum(map.map(a=>a.contact));ok(area>0);
  let l=Math.min(...gap),r=Math.max(...gap)+force/(stiffness*area);
  for(let i=0;i<55;i++){
   const z=(l+r)/2;
   if(sum(map.map((a,j)=>a.contact*stiffness*Math.max(0,z-gap[j])))>force)r=z;else l=z;
  }
  const pressure=gap.map(g=>force?stiffness*Math.max(0,(l+r)/2-g):0);
  const wet=sum(map.map((a,j)=>pressure[j]>0?a.contact:0));
  const load=sum(map.map((a,j)=>pressure[j]*a.contact));
  return {pressure,wet,load,reaction:-load,offset:(l+r)/2};
 }
 function moisture(p,joint,initial=p.initialRH){
  const n=20,dt=p.time/60,h=p.bond*.001/n;
  const D=p.diffusion*Math.exp(.025*(p.T-300)),u=D*dt/(h*h);
  const off=Array(n).fill(-u),diag=arr(n,j=>1+u*(j===0?3:j===n-1?1:2));
  let field=Array(n).fill(initial),old=initial,stress=0;
  const history=[];
  for(let j=1;j<=60;j++){
   const rhs=field.slice();rhs[0]+=2*u*p.RH;
   field=phTri(off,diag,off,rhs);
   const rh=mean(field);
   stress=(stress+joint.E*p.swelling*(rh-old))/(1+dt/p.tau);
   old=rh;history.push({time:j*dt,rh,stress});
  }
  return {field,history,rh:old,stress};
 }
 function thermal(p,model,area,start){
  const [base,joint,die]=model.layers;
  const R=a=>a.h*1000/(property(a.material,p.T).k*area);
  const rb=R(joint),rt=R(base)+R(die),sink=1/(1/p.rBoard+1/p.rSink);
  const resistances=[rb,rt,sink],C=[p.cDie,p.cCase,p.cSink];
  const watts=p.power+p.boardPower,steady=[p.T+watts*(sink+rt)+p.power*rb,p.T+watts*(sink+rt),p.T+watts*sink];
  let temps=[start,p.T,p.T];
  const dt=p.time/80,G=resistances.map(x=>1/x);
  const history=[{time:0,die:start,base:p.T,sink:p.T,loss:0}];
  for(let j=1;j<=80;j++){
   const rhs=temps.map((t,i)=>C[i]*t/dt+[p.power,p.boardPower,G[2]*p.T][i]);
   const diag=C.map((c,i)=>c/dt+G[i]+(G[i-1]||0));
   const next=phTri([0,-G[0],-G[1]],diag,[-G[0],-G[1],0],rhs);
   const loss=(next[2]-p.T)*G[2],storage=sum(C.map((c,i)=>c*(next[i]-temps[i])/dt));
   history.push({time:dt*j,die:next[0],base:next[1],sink:next[2],loss,storage,error:watts-storage-loss});
   temps=next;
  }
  return {history,steady,rb,rt,sink,board:(steady[2]-p.T)/p.rBoard,cooler:(steady[2]-p.T)/p.rSink};
 }
 // Separate interpolation grids, shared temperature and displacement at the bond.
 function stack(p,model,area,curvature){
  let z=0,T=p.T,shift=0;
  return model.layers.map((body,j)=>{
   const prop=property(body.material,p.T),gradient=p.power*1000/(area*prop.k);
   const count=[12,5,8][j];
   const nodes=arr(count+1,i=>{
    const dz=body.h*i/count;
    return {z:z+dz,T:T+gradient*dz,u:shift+dz*(prop.alpha*(T-p.attach)-curvature*p.L/2)};
   });
   const last=nodes.at(-1);z=last.z;T=last.T;shift=last.u;
   return nodes;
  });
 }
 function quantile(values,f){
  ok(values.length>0&&values.every(Number.isFinite)&&f>=0&&f<=1);
  const x=values.slice().sort((a,b)=>a-b),k=f*(x.length-1),i=Math.floor(k);
  return x[i]+(x[Math.ceil(k)]-x[i])*(k-i);
 }
 function fields(p){
  if(!p.data)return project([{l:0,r:1,temperature:p.attach,stress:p.stress}]);
  const doc=JSON.parse(p.data);
  ok(doc.format==='VLSI-active/1','Нужна структура активных областей|Expected active-area structure|需要有源区结构');
  return project(doc.cells);
 }
 // Perfectly plastic shear slider in series with the elastic part of the joint.
 function shearStep(displacement,b,joint,limit,previous=0){
  const bound=b*limit/(joint.E/2.6);
  const elastic=Math.max(-bound,Math.min(bound,displacement-previous));
  return {elastic,residual:displacement-elastic,stress:elastic/b*joint.E/2.6};
 }
 function cooldown(p,model,map,start,initialStress,area){
  let permanent=0;
  const [base,joint,die]=model.layers;
  const steps=arr(17,i=>{
   const T=start+(p.T-start)*i/16;
   const [sub,bond,si]=model.layers.map(a=>property(a.material,T));
   const strip=plate(model,T,T-start,initialStress);
   const curvature=strip.curvature/(1+p.fixture*p.L**3/(48*p.W*strip.rigidity));
   const stiffness=1/(joint.h/bond.E+die.h/si.E+base.h/sub.E);
   const contactState=contact(map,p,stiffness,p.force,curvature);
   const displacement=(sub.alpha-si.alpha)*(T-start)*p.L/2;
   const slide=shearStep(displacement,joint.h,bond,p.yield,permanent);
   permanent=slide.residual;
   return {fraction:i/16,T,curvature,pressure:Math.max(...contactState.pressure),
    contactFraction:contactState.wet/area,load:contactState.load,...slide};
  });
  return steps;
 }
 function scenario(g,p,material,initial,full=false){
  const model=assembly(p,material),map=voidMap(p),area=sum(map.map(a=>a.contact));
  const A=p.L*p.W,voidFraction=clip(1-area/A);
  const joint=property(material,p.T),base=property(p.baseMat,p.T),die=property('Si',p.T);
  const stress=mean(initial.map(a=>a.stress)),start=mean(initial.map(a=>a.temperature));
  const delta=p.T-start,dh=p.die*.001,b=p.bond*.001;
  const wet=g===3?moisture(p,joint):null;
  const film=plate(model,p.T,delta,stress+(wet?.stress||0));
  const stiffness=1/(b/joint.E+dh/die.E+p.base*.001/base.E);
  const free=film.curvature;
  const freeSag=free*p.L*p.L/8;
  const ratio=1/(1+p.fixture*p.L**3/(48*p.W*film.rigidity));
  const fixed=free*ratio;
  const contactSolution=contact(map,p,stiffness,p.force,fixed);
  const {pressure,load,wet:bonded}=contactSolution;
  const peak=Math.max(...pressure);
  const mismatch=(base.alpha-die.alpha)*delta;
  const shear=mismatch*p.L/(2*b);
  const cooling=full?cooldown(p,model,map,start,stress,area):null;
  const {residual,elastic}=cooling?.at(-1)??shearStep(shear*b,b,joint,p.yield);
  const phases=[
   {operation:'place',temperature:start,fixture:false,force:0,curvature:0,residual:0},
   {operation:'clamp',temperature:start,fixture:true,force:p.force,curvature:0,residual:0},
   {operation:'cool',temperature:p.T,fixture:true,force:p.force,curvature:fixed,residual},
   {operation:'release',temperature:p.T,fixture:false,force:0,curvature:free,residual}
  ].map(a=>({...a,reaction:a.fixture?p.fixture*a.curvature*p.L*p.L/8:0}));
  const rows=map.map((a,j)=>{
   const dx=a.x,tilt=p.tilt*dx;
   const shape=(dx*dx-p.L*p.L/4)/2;
   return {x:dx,temperature:initial[j].temperature,stress:initial[j].stress,pressure:pressure[j],
    defect:a.defect/a.area,free:free*shape*1000+tilt,fixed:fixed*shape*1000+tilt,
    residual:residual*2*dx/p.L*1000,elastic:elastic*2*dx/p.L*1000};
  });
  const stackNodes=g===2?stack({...p,attach:start},model,area,free):null;
  const heatStart=p.data?start:p.T;
  const heat=g===4?thermal(p,model,area,heatStart):null;
  const strain=Math.abs(free)*dh/2,edge=Math.abs(stress)+die.E*strain;
  const theta=Math.abs(p.tilt)*.001;
  let metrics;
  if(g===0){
   const chip=Math.min(p.die,p.damage*Math.sqrt(1+edge/p.strength));
   metrics=[free*1000,chip,p.die,p.force/p.W,chip*(1+theta),
    2*Math.sqrt(p.diffusivity*p.exposure),p.roughness*(1+strain),p.peel*p.W*(1-voidFraction),
    Math.abs(freeSag*ratio)*1000,p.tilt];
  }else if(g===1){
   const compression=Math.min(.99,peak/joint.E),unbonded=clip(1-bonded/A);
   metrics=[clip(voidFraction),clip(voidFraction+(1-voidFraction)*p.porosity*Math.exp(-peak/p.strength)),
    p.bond*(1-compression),bonded,p.strength*bonded,p.force/(p.strength+peak),peak,
    p.bond*(1-compression),shear,unbonded];
  }else if(g===2){
   const top=stackNodes[2].at(-1);
   metrics=[p.via*Math.sqrt(Math.max(1,edge/p.strength)),edge,shear,
    Math.abs(freeSag)*1000,Math.abs(top.u)*1000,p.tilt,top.T,
    (film.strain+free*top.z)*p.L*1000,p.shrink*b*1000,Math.abs(top.u+theta*top.z)*1000];
  }else if(g===3){
   const cure=-Math.expm1(-p.cure*p.time),swelling=p.swelling*(wet.rh-p.initialRH);
   metrics=[p.L*voidFraction,cure,p.bond*(1+swelling),wet.stress,
    p.permeability*(p.RH-wet.rh)*area/b,clip(wet.rh*p.haze),Math.max(0,p.capacity-wet.rh*A*b),
    clip(voidFraction+Math.max(0,Math.abs(wet.stress)/p.strength-1)),wet.rh,p.shrink*cure-3*swelling];
  }else{
   const [dieT,baseT,sinkT]=heat.steady,P=p.power+p.boardPower;
   const goal=heatStart+.9*(dieT-heatStart);
   const crossing=heat.history.findIndex(a=>heatStart<=dieT?a.die>=goal:a.die<=goal);
   let t90=null;
   if(crossing===0)t90=0;
   if(crossing>0){
    const l=heat.history[crossing-1],r=heat.history[crossing];
    t90=l.time+(r.time-l.time)*(goal-l.die)/(r.die-l.die);
   }
   metrics=[heat.rb,dieT-baseT,P/area,baseT,heat.board/P,sinkT,p.T+heat.cooler/p.flow,
    Math.abs(p.tilt)*heat.cooler/p.flow*.001,p.L*1000/(area*heat.rt),t90];
  }
  const value=metrics[+p.mode];ok(value===null||Number.isFinite(value));
  return {value,material,model,rows,phases,cooling,load,contactSolution,free,fixed,elastic,residual,
   area,voidFraction,peak,stackNodes,wet,heat,initial,inputs:{start,force:p.force,T:p.T,tilt:p.tilt}};
 }
 function sensor(result,p){
  const body=result.model.layers.find(a=>a.id===p.surface);
  ok(body&&Math.abs(p.probeX)<=p.L/2&&Math.abs(p.probeY)<=p.W/2);
  const local=[p.probeX,p.probeY,body.h];
  const xyz=transform(transform(local,body.frame),result.model.root);
  const x=p.probeX;
  return {surface:body.id+'.top',local,xyz,displacement:result.free*(x*x-p.L*p.L/4)*500+p.tilt*x};
 }
 function samples(p){
  let seed=p.seed>>>0;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1}
  return arr(32,()=>({die:p.die*(1+rand()*p.tolerance/100),bond:p.bond*(1+rand()*p.tolerance/100),
   tilt:p.tilt+rand()*p.angleTol,force:p.force*(1+rand()*p.tolerance/100)}));
 }
 function run(g,p){
  ok(Number.isInteger(p.seed));
  const initial=fields(p);
  const A=scenario(g,p,p.matA,initial,true),B=scenario(g,p,p.matB,initial,true);
  const probe=sensor(A,p),draws=samples(p).map(v=>({...v,value:scenario(g,{...p,...v},p.matA,initial).value}));
  const observed=draws.map(a=>a.value).filter(x=>x!==null);
  const q95=observed.length===draws.length?quantile(observed,.95):null;
  const history={format,group:g,parameters:p,phases:A.phases,model:A.model,probe,draws,q95,residual:A.residual,
   cooling:A.cooling,temperatures:A.heat?.history,humidity:A.wet?.history};
  return {A,B,probe,draws,q95,history,rows:A.rows.map((a,j)=>({...a,alternative:B.rows[j].free}))};
 }
 return {shearStep,property,transform,prism,pairs,assembly,project,voidMap,plate,contact,moisture,thermal,stack,quantile,
  fields,scenario,sensor,samples,run};
})();
