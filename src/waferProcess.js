'use strict';
// A material mesh is indexed in the notch frame, independent of the display rotation.
const waferProcess=(()=>{
 const N=6,M=12,count=1+N*M,pi=Math.PI;
 const check=(ok,message)=>{if(!ok)throw new RangeError(message||'Проверьте параметры|Check parameters|检查参数')};
 const units=[
  ['mg/kg','mg/kg','mg/kg','mg/kg','mg/kg','mg/kg','mg/kg','mg/m²','mg/kg','mg'],
  ['K/mm','mm','°','mm','%','mm/s','mm','mm/min','mg/kg','mg/kg'],
  ['cm⁻³','cm⁻³','nm','cm⁻³','µm','µm','cm⁻²','cm⁻²','%','cm⁻²'],
  ['mm','°','µm','µm','µm','µm','nm','µm','nm','µm'],
  ['nm','nm','µε','MPa','%','m⁻¹','m² K/W','%','µm','Ω cm']
 ];
 const basis=unit=>['mg/m²','cm⁻²','m² K/W'].includes(unit)?'surface':'bulk';
 const unitError='Несовместимые единицы или сетка|Unit or mesh mismatch|单位或网格不匹配';
 function rotate(x,y,deg){
  const a=deg*pi/180;
  return [x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)];
 }
 function mesh(d,angle){
  const R=d/2,step=R/(N+.5);
  return Array.from({length:count},(_,i)=>{
   const ring=Math.ceil(i/M),sector=i?(i-1)%M:0,r=ring*step,a=sector*2*pi/M;
   const [x,y]=rotate(r*Math.cos(a),r*Math.sin(a),angle);
   const inner=Math.max(0,r-step/2),outer=r+step/2;
   return {i,ring,sector,x,y,r,inner,outer,area:pi*(outer**2-inner**2)/(ring?M:1)};
  });
 }
 function weighted(grid,values,weight=z=>z.area){
  let sum=0,w=0;
  for(const z of grid){const a=weight(z);sum+=a*values[z.i];w+=a}
  return w?sum/w:0;
 }
 function profiles(values,sector=0){
  const line=a=>Array.from({length:2*N+1},(_,i)=>{
   const r=Math.abs(i-N);
   return values[r?1+(r-1)*M+(a+(i<N?M/2:0))%M:0];
  });
  return [line(sector),line(sector+M/4)];
 }
 function parseTable(text){
  const pairs=text.trim().split(/\r?\n/).map(s=>s.trim().split(/[,;\s]+/).map(Number));
  check(pairs.length>=2&&pairs.every(([x,y,...rest],i)=>!rest.length&&Number.isFinite(x)&&Number.isFinite(y)&&x>0&&y>0&&(!i||x>pairs[i-1][0])),
   'Таблица требует возрастающие K и множители > 0|Increasing K and positive factors required|温度须递增，系数为正');
  return pairs;
 }
 function table(pairs,T){
  if(T<pairs[0][0]||T>pairs.at(-1)[0])return {factor:T<pairs[0][0]?pairs[0][1]:pairs.at(-1)[1],warning:true};
  const i=pairs.findIndex(([x],j)=>j&&x>=T),[a,b]=pairs[i-1],[c,d]=pairs[i];
  return {factor:b+(d-b)*(T-a)/(c-a),warning:false};
 }
 function read(input){
  const state=typeof input==='string'?JSON.parse(input):input;
  const array=v=>Array.isArray(v)&&v.length===count&&v.every(Number.isFinite);
  check(state?.format==='VLSI-wafer/1'&&state.mesh==='polar-6x12'&&state.lengthUnit==='mm'&&
   Number.isFinite(state.d)&&state.d>0&&Number.isFinite(state.notch)&&array(state.depth)&&state.depth.every(v=>v>0)&&
   state.fields&&typeof state.fields==='object'&&!Array.isArray(state.fields)&&Number.isInteger(state.steps)&&state.steps>=0,unitError);
  for(const [key,f] of Object.entries(state.fields)){
   const unit=units[Math.floor(+key/10)]?.[+key%10];
   check(String(+key)===key&&unit&&f.unit===unit&&f.basis===basis(unit)&&array(f.values),unitError);
  }
  return state;
 }
 // Free laminate. The resultant in-plane force and bending moment both vanish.
 function laminate(h1,h2,E1,E2,misfit){
  const A=E1*h1+E2*h2,B=(E2*h2*h2-E1*h1*h1)/2,D=(E1*h1**3+E2*h2**3)/3;
  const F=E2*h2*misfit,H=F*h2/2;
  const strain=(F*D-H*B)/(A*D-B*B),curvature=(A*H-B*F)/(A*D-B*B);
  return {strain,curvature,stress:E2*(strain+curvature*h2/2-misfit)};
 }
 // One conservative finite-volume smoothing step. No flux crosses the outer edge.
 function diffuse(grid,field,fraction){
  const out=field.slice();
  function pair(i,j){
   const q=fraction*Math.min(grid[i].area,grid[j].area)*(field[i]-field[j])/M;
   out[i]-=q/grid[i].area;out[j]+=q/grid[j].area;
  }
  for(const z of grid)if(z.ring){
   pair(z.i,z.ring===1?0:z.i-M);
   pair(z.i,z.sector===M-1?z.i+1-M:z.i+1);
  }
  return out;
 }
 function prepare(group,p){
  const mode=Number(p.mode),key=10*group+mode,unit=units[group][mode];
  check(Number.isInteger(mode)&&mode>=0&&mode<10&&Number.isInteger(p.seed));
  const old=p.prior?read(p.prior):null,d=old?.d??p.d,notch=old?.notch??p.notch;
  check(p.edge<d/2&&Number.isInteger(p.spot)&&p.spot>=-1&&p.spot<count);
  const grid=mesh(d,notch),depth=old?.depth||Array(count).fill(p.h),area=pi*(d/2)**2;
  const weights=grid.map(z=>z.area*depth[z.i]),volume=weights.reduce((a,b)=>a+b,0);
  let seed=p.seed>>>0;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  const pairs=parseTable(p.curve),factor=table(pairs,p.T);
  // Mean kinetic multiplier for a linear cooling ramp, exact for piecewise linear data.
  if(group===2&&p.cool!==p.T){
   check(p.cool<=p.T,'Охлаждение требует T₂ ≤ T|Cooling requires T₂ ≤ T|冷却要求 T₂ ≤ T');
   const knots=[[p.cool,table(pairs,p.cool).factor],...pairs.filter(([T])=>T>p.cool&&T<p.T),[p.T,factor.factor]];
   let integral=0;
   for(let i=1;i<knots.length;i++){
    const [x,y]=knots[i-1],[u,v]=knots[i];
    integral+=(y+v)*(u-x)/2;
   }
   factor.warning||=p.cool<pairs[0][0];
   factor.factor=integral/(p.T-p.cool);
  }
  const sourceKey=p.from?.trim()||String(key);
  const source=old?.fields[sourceKey];
  if(sourceKey!==String(key))check(source&&source.unit===unit&&source.basis===basis(unit),unitError);
  const initial=source?.values||grid.map(z=>p.initial*(1+p.scatter*(2*random()-1)/100)*(z.i===p.spot?p.spike:1));
  const flux=grid.map(z=>factor.factor*(1+p.radial*(z.r/(d/2))**2/100));
  const weight=z=>group===0&&mode!==7?weights[z.i]:z.area;
  return {group,mode,key,p,old,unit,d,notch,grid,depth,area,weights,volume,initial,flux,weight,warning:factor.warning};
 }
 function solve(ctx,time,scale=1){
  const {p,grid,depth,area,volume,initial,flux,mode:m,group:g,weight}=ctx;
  let input=0,product=0,waste=0,removed=0;
  const extra=[],height=depth.slice(),start=initial.map(v=>v*scale);
  const field=g===2?diffuse(grid,start,1-Math.exp(-p.mix*time)):start;
  const values=grid.map(z=>{
   const i=z.i,v=field[i],h=depth[i],t=time*flux[i];
   if(g===0){
    // Concentration per kg of carrier, areal loading or total batch dose.
    const quantity=m===7?z.area*1e-6:m===9?z.area/area:z.area*h*p.rho*1e-9;
    const retained=v*Math.exp(-p.rate*t);
    const supplied=p.feed*t;
    const y=retained+(p.rate?p.feed*(-Math.expm1(-p.rate*t))/p.rate:supplied);
    input+=(v+supplied)*quantity;product+=y*quantity;waste+=(v+supplied-y)*quantity;
    return y;
   }
   if(g===1){
    const gradient=p.gradient*flux[i],speed=Math.max(0,(p.kappa*gradient*1000-p.loss)*60000/(p.latent*1e9));
    const length=speed*time,f=length/h;
    check(f<1,'Фронт вышел из заготовки. Снизьте время или градиент.|Front exceeds charge. Reduce duration or gradient.|生长前沿超出原料范围');
    const k=p.partition+(1-p.partition)*p.mix;
    const liquid=p.tracer*(1-f)**(k-1),solid=k*liquid;
    extra.push(m===7?{speed,f}:{speed,f,liquid,solid,k});
    if(!time)return v;
    const a=1-Math.exp(-t/p.relax);
    switch(m){
     case 0:return v+(gradient-v)*a;
     case 1:return v*Math.exp(-length/p.zone);
     case 2:return v+(Math.atan2(p.side,speed)*180/pi-v)*a;
     case 3:return v+2*(speed-p.pull)*time*p.side/Math.max(.001,p.pull);
     case 4:return v*(1-f);
     case 5:return v+(p.side*Math.sqrt(gradient*h)-v)*a;
     case 6:return v+(speed-p.pull)*time;
     case 7:return v+(speed-v)*a;
     case 8:return v*(1-f)**(k-1);
     case 9:return v+solid-k*p.tracer;
    }
   }
   if(g===2){
    // Reduced kinetic closures for the selected observable during cooling.
    const dose=p.rate*t,eq=p.equilibrium,decay=Math.exp(-dose);
    switch(m){
     case 0:case 1:case 3:case 6:case 9:return eq+(v-eq)*decay;
     case 2:return Math.sqrt(v*v+eq*eq*dose);
     case 4:case 5:return Math.sqrt(v*v+2*eq*eq*dose);
     case 7:return v/(1+v*dose/Math.max(eq,1e-30));
     case 8:return v*decay;
    }
   }
   if(g===3){
    const cut=p.preston*p.pressure*p.velocity*t;
    check(cut<h*1000,'Снятие больше толщины|Removal exceeds thickness|去除量超过厚度');
    height[i]=h-cut/1000;removed+=z.area*cut/1000;
    const smooth=Math.exp(-cut/p.finish);
    switch(m){
     case 0:return Math.max(0,v-cut/1000);
     case 1:return v+Math.atan2(cut/1000,z.outer)*180/pi;
     case 2:return v+2*cut;
     case 3:case 4:case 7:return Math.max(0,v-cut);
     case 5:return v+cut;
     case 6:case 8:return p.floor+(v-p.floor)*smooth;
     case 9:return v+p.strain*1e-6*z.r*z.r*500/height[i];
    }
   }
   const a=1-Math.exp(-t/p.relax);
   const mismatch=(p.cteFilm-p.cteBase)*1e-6*(p.T-p.reference)*a;
   const pair=laminate(h*1e-3,p.film*1e-9,p.baseE*1e9,p.filmE*1e9,mismatch);
   extra.push(pair);
   switch(m){
    case 0:case 1:return v*(1-p.poisson*pair.stress/(p.filmE*1e9));
    case 2:return v+pair.strain*1e6;
    case 3:return v+pair.stress*1e-6;
    case 4:return v+(100-v)*a;
    case 5:return v+pair.curvature;
    case 6:return v+p.film*1e-9/p.conductivity*a;
    case 7:return v*(1-a);
    case 8:return v+p.transfer*t;
    case 9:return v*Math.exp(p.gauge*pair.strain);
   }
  });
  if(!time)values.splice(0,values.length,...start);
  check(values.every(Number.isFinite)&&(!(g===1&&m===6)||values.every(v=>v>=0)));
  const mean=weighted(grid,values,weight);
  return {time,values,height,mean,input,product,waste,removed,extra};
 }
 function run(group,p){
  const c=prepare(group,p);
  const {grid,area,volume,weight,d,unit,notch,key,old}=c;
  const r=solve(c,p.minutes),R=d/2;
  const delta=r.values.map(x=>x-r.mean);
  const peak=delta.reduce((a,x,i)=>Math.abs(x)>Math.abs(delta[a])?i:a,0);
  const core=z=>z.ring<=3?weight(z):0,edge=z=>z.ring>3?weight(z):0;
  const coreShare=grid.reduce((a,z)=>a+core(z),0)/grid.reduce((a,z)=>a+weight(z),0);
  const use=(R-p.edge)**2/(R*R);
  const usable=weighted(grid,r.values,z=>weight(z)*Math.max(0,Math.min(z.outer,R-p.edge)**2-z.inner**2)/(z.outer**2-z.inner**2));
  const low=solve(c,p.minutes,1-p.uncertainty/100).mean,high=solve(c,p.minutes,1+p.uncertainty/100).mean;
  const series=Array.from({length:41},(_,i)=>{
   const time=p.minutes*i/40,s=i===40?r:solve(c,time);
   return {time,mean:s.mean};
  });
  const target=p.goal==='manual'?p.target:r.mean;
  const tol=Math.max(Math.abs(target),1e-12)*p.tolerance/100;
  const inside=v=>Math.abs(v-target)<=tol;
  for(const sample of series){sample.upper=target+tol;sample.lower=target-tol}
  const windows=[];
  // A narrow manual band can fall entirely between two time samples.
  const scan=[series[0]];
  for(let i=1;i<series.length;i++){
   const prev=series[i-1],next=series[i];
   if(!inside(prev.mean)&&!inside(next.mean)&&(prev.mean-target)*(next.mean-target)<0){
    let a=prev.time,b=next.time;
    for(let k=0;k<52;k++){
     const time=(a+b)/2,mean=solve(c,time).mean;
     if(inside(mean)){scan.push({time,mean});break}
     if((mean-target)*(prev.mean-target)>0)a=time;else b=time;
    }
   }
   scan.push(next);
  }
  // Bracket each observed transition, returning the in-tolerance endpoint.
  let left=inside(scan[0].mean)?0:null;
  for(let i=1;i<scan.length;i++){
   const prev=scan[i-1],next=scan[i];
   if(inside(prev.mean)===inside(next.mean))continue;
   let a=prev.time,b=next.time;
   for(let j=0;j<43;j++){
    const mid=(a+b)/2;
    if(inside(solve(c,mid).mean)===inside(prev.mean))a=mid;else b=mid;
   }
   if(left===null)left=b;
   else{windows.push([left,a]);left=null}
  }
  if(left!==null)windows.push([left,p.minutes]);
  const passport={format:'VLSI-wafer/1',mesh:'polar-6x12',lengthUnit:'mm',d,notch,steps:(old?.steps||0)+1,
   depth:r.height,fields:{...old?.fields,[key]:{unit,basis:basis(unit),values:r.values}}};
  const rows=grid.map(z=>({cell:z.i,x_mm:z.x,y_mm:z.y,area_mm2:z.area,depth_mm:r.height[z.i],
    before:c.initial[z.i],after:r.values[z.i],delta:delta[z.i],...r.extra[z.i]}));
  return {rows,series,windows,target,tol,passport,unit,warning:c.warning,mean:r.mean,peak,area,volume,
   coreShare,core:weighted(grid,r.values,core),rim:weighted(grid,r.values,edge),use,usable,low,high,
   inputMg:r.input,productMg:r.product,wasteMg:r.waste,removed:r.removed,delta,
   profiles:profiles(r.values),step:d/(2*N+1)};
 }
 return {run,read,prepare,solve,profile:profiles,mesh,rotate,units,laminate,diffuse};
})();
