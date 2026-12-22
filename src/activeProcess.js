'use strict';
// Finite-volume strip across a relief. Extensive quantities are stored per unit area.
const activeProcess=(()=>{
 const check=labCheck,range=(n,f)=>Array.from({length:n},(_,i)=>f(i));
 const sum=a=>a.reduce((s,x)=>s+x,0);
 const format='VLSI-active/1',nz=32,dz=5,ny=8;
 const fields=['cover','bath','film','dose','active','temperature','budget','hot','peak','phase','stress','height','a','b','c'];
 function valid(c){
  check(fields.every(k=>Number.isFinite(c[k])&&Math.abs(c[k])<1e25));
  check(['phase','cover','a','b','c'].every(k=>c[k]>=0&&c[k]<=1));
  check(c.film>=0&&c.dose>=c.active&&c.active>=0&&c.temperature>0&&c.bath>=0);
  check(['Si','SiC','SiO2'].includes(c.material)&&['100','111'].includes(c.face)&&
    typeof c.open==='boolean'&&typeof c.contact==='string'&&typeof c.interface==='string');
  check(c.material!=='SiO2'||c.phase===0);
  return c;
 }
 function coefficient(c){
  return ({Si:1,SiC:.58,SiO2:.34})[c.material]*(c.face==='111'?.79:1);
 }
 function initial(p){
  check(Number.isInteger(p.cut));
  const doc=p.data?JSON.parse(p.data):null;
  if(doc?.format===format){
   check(doc.cells.length>1&&doc.cells.length<=256);
   let pos=0;
   for(const c of doc.cells){
    check(c.l===pos&&c.r>pos&&c.r<=1e6);pos=c.r;valid(c);
   }
   return doc.cells;
  }
  let mask,dx=p.dx;
  if(doc){
   check(doc.format==='VLSI-relief/1'&&doc.unit==='nm'&&Number.isFinite(doc.dx)&&doc.dx>0&&doc.dx<=1e4);
   dx=doc.dx;
   mask=patternCore.raster(patternCore.bind(doc.layers,doc.layers[0].layer,1,dx));
  }
  return range(64,i=>{
   const open=mask?!mask[i+64*p.cut]:Math.abs(i-31.5)<16;
   return valid({l:i*dx,r:(i+1)*dx,open,face:p.face,material:p.material,
    contact:open?'gate':'mask',interface:p.material+'/film',height:open?0:p.maskHeight,
    cover:p.cover,bath:0,film:p.film,dose:0,active:0,temperature:300,budget:0,hot:0,
    peak:300,phase:0,stress:0,a:p.a,b:p.b,c:p.c});
  });
 }
 // Integrate overlaps, preserving discontinuities of face, material and boundary labels.
 function remap(src,kind){
  const length=src.at(-1).r,edges=new Set(range(33,i=>length*i/32));
  for(let i=1;i<src.length;i++){
   const a=src[i-1],b=src[i];
   if(['material','open','face','contact','interface'].some(k=>a[k]!==b[k])||
     Math.abs(a.height-b.height)>1||Math.abs(a.cover-b.cover)>.05||Math.abs(a.active-b.active)>1e10){
    for(const x of edges)if(Math.abs(x-b.l)<length*1e-12)edges.delete(x);
    edges.add(b.l);
    if(kind==='auto')for(let j=-4;j<=4;j++){
     const x=b.l+j*length/128;
     if(x>0&&x<length)edges.add(x);
    }
   }
  }
  if(kind==='fine')for(let i=1;i<128;i++)edges.add(i*length/128);
  const x=[...edges].sort((a,b)=>a-b).filter((v,j,a)=>!j||v-a[j-1]>length*1e-12);
  check(x.length<=257);
  return x.slice(1).map((r,i)=>{
   const l=x[i],part=src.filter(c=>c.l<r&&c.r>l),out={...part[0],l,r};
   if(part.length>1)for(const k of fields){
    const value=sum(part.map(c=>c[k]*(Math.min(c.r,r)-Math.max(c.l,l))))/(r-l);
    out[k]=Math.max(Math.min(...part.map(c=>c[k])),Math.min(Math.max(...part.map(c=>c[k])),value));
   }
   return valid(out);
  });
 }
 function balance(left,right,source,k){
  const flux=k*(left-right);
  return {incoming:flux,outgoing:flux+source};
 }
 function step(c,p,g,i,stage,dt,weight=+c.open){
  const T=stage.T,J=c.open?stage.flux:0,f=coefficient(c);
  const k=p.rate*f*Math.exp(Math.min(4,p.Ea*11604.5*(1/900-1/T)));
  const d={...c};
  if(g===0){
   const uptake=J*(1-c.cover)+c.bath*(1-c.cover)*p.exchange;
   const removed=k*c.cover;
   d.cover+=dt*(uptake-removed);
   d.bath+=dt*(removed-c.bath*(1-c.cover)*p.exchange);
   d.film+=dt*J*(1-c.cover)*p.growth;
  }
  if(g===1){
   const kept=stage.flux*p.dose*weight;
   d.dose+=dt*kept;
   d.active+=dt*k*(c.dose-c.active);
  }
  if(g===2){
   const growth=p.growth*J*f*Math.exp(-Math.abs(c.stress)/1000);
   d.film+=dt*growth;
   d.height+=dt*growth*p.expansion;
   d.stress+=dt*(growth*(p.expansion-1)*100-k*c.stress);
  }
  if(g===3){
   const ab=balance(c.a,c.b,J*(1-c.b),k),bc=balance(c.b,c.c,0,k);
   d.a-=ab.incoming*dt;
   d.b+=(ab.outgoing-bc.incoming)*dt;
   d.c+=bc.outgoing*dt;
   d.film+=J*dt*p.growth*f;
  }
  if(g===4){
   const radial=1-p.rolloff*((c.l+c.r)/p.length-1)**2;
   const target=300+(T-300)*radial+J*100;
   d.temperature+=(target-c.temperature)*dt*f/p.tau;
   const local=p.rate*f*Math.exp(Math.min(5,p.Ea*11604.5*(1/900-1/c.temperature)));
   d.budget+=dt*local;
   d.peak=Math.max(c.peak,d.temperature);
   d.hot+=dt*((c.temperature>=p.threshold)===(d.temperature>=p.threshold)?
    +(c.temperature>=p.threshold):(Math.max(c.temperature,d.temperature)-p.threshold)/Math.abs(d.temperature-c.temperature));
   if(c.material!=='SiO2')d.phase+=dt*local*(1-c.phase);
   d.stress+=.35*(d.temperature-c.temperature)-dt*local*c.stress;
  }
  return d;
 }
 function stable(c,d,p){
  const delta=Math.max(...['a','b','c','phase','cover'].map(k=>Math.abs(d[k]-c[k])),
   Math.abs(d.temperature-c.temperature)/2000,Math.abs(d.height-c.height)/100,
   Math.abs(d.active-c.active)/Math.max(1,p.dose,c.dose),Math.abs(d.dose-c.dose)/Math.max(1,p.dose,c.dose),Math.abs(d.stress-c.stress)/1000);
  return delta<=p.limit&&d.active<=d.dose&&d.bath>=0&&d.temperature>0&&
   ['a','b','c','phase','cover'].every(k=>d[k]>=0&&d[k]<=1)&&
   (c.active===c.dose||d.active<=c.dose+1e-10);
 }
 // Each exposed source sends a normalized Gaussian to receiving volumes.
 // Lateral straggle can populate the region under a mask without incident flux there.
 function scatter(cells,sigma){
  const weights=cells.map(()=>0);
  for(const s of cells)if(s.open){
   const w=cells.map(c=>(c.r-c.l)*Math.exp(-.5*((c.l+c.r-s.l-s.r)/(2*sigma))**2));
   const norm=sum(w);
   cells.forEach((c,j)=>weights[j]+=coefficient(s)*(s.r-s.l)*w[j]/norm/(c.r-c.l));
  }
  return weights;
 }
 function evolve(base,p,g,i,mult){
  let cells=base.map(c=>({...c})),time=0,rejected=0,steps=0;
  const weights=g===1?scatter(base,p.sigma):null;
  const frames=[{time,cells}],schedule=[{T:p.T1,flux:p.J1,end:p.t1},{T:p.T2,flux:p.J2*mult,end:p.t1+p.t2}];
  for(const [j,s] of schedule.entries()){
   if(j===1&&g===0)cells=cells.map(c=>({...c,bath:c.bath*p.carry}));
   let dt=Math.min(1,s.end-time);
   while(time<s.end){
    check(++steps<=5000,'Уменьшите время или скорость|Reduce time or rate|请缩短时间或降低速率');
    dt=Math.min(dt,s.end-time);
    const next=cells.map((c,j)=>step(c,p,g,i,s,dt,weights?.[j]));
    if(!next.every((d,n)=>stable(cells[n],d,p))){
     dt/=2;rejected++;continue;
    }
    cells=next;time=dt===s.end-time?s.end:time+dt;dt=Math.min(1,dt*1.5);
   }
   frames.push({time,cells});
  }
  return {frames,rejected,schedule};
 }
 // Normalized truncated depth distribution with a lateral projected-range shift.
 function volume(c,p,i){
  const retained=[],activated=[];
  for(let y=0;y<ny;y++){
   const rp=p.rp+(y-3.5)*p.tilt;
   const w=range(nz,j=>Math.exp(-.5*(((j+.5)*dz-rp)/p.sigma)**2));
   const norm=sum(w)*dz*1e-7;
   check(norm>0);
   retained.push(w.map(v=>c.dose*(v/norm)));
   activated.push(w.map(v=>c.active*(v/norm)));
  }
  return {retained,activated};
 }
 // Fixed-charge Poisson equation for one vertical column with two Dirichlet contacts.
 function poisson(n,eps,bias){
  const h=dz*1e-7;
  const rhs=n.map(x=>1.602176634e-19*x*h*h/(eps*8.8541878128e-14));
  rhs[0]+=bias;
  const diag=Array(n.length).fill(2);
  for(let j=1;j<n.length;j++){
   diag[j]-=1/diag[j-1];rhs[j]+=rhs[j-1]/diag[j-1];
  }
  for(let j=n.length-1;j>=0;j--)rhs[j]=(rhs[j]+(rhs[j+1]||0))/diag[j];
  return rhs;
 }
 function device(doc,p,i){
  check(doc.format===format);
  return doc.cells.map(c=>{
   valid(c);
   const v=volume(c,p,i);
   const potential=poisson(v.activated[4].map(x=>c.material==='SiO2'?0:p.sign*(x-p.background)),
    {Si:11.7,SiC:9.7,SiO2:3.9}[c.material],c.contact==='gate'?p.bias:0);
   return {x:(c.l+c.r)/2,contact:c.contact,interface:c.interface,potential};
  });
 }
 function measure(c,p,g,i,cells,j){
  const x=(c.l+c.r)/2,w=c.r-c.l,t=c.film,h=c.height,u=c.cover;
  const near=cells[Math.max(0,j-1)],far=cells[Math.min(j+1,cells.length-1)];
  const slope=(far.height-near.height)/((far.r+far.l-near.r-near.l)/2||1);
  if(g===0)return [u*p.sites,t,Math.acos(.8-1.6*u)*180/Math.PI,100*u,u,u*p.sites,u*p.sites,u,c.bath*p.sites,u*p.sites][i];
  if(g===1){
   const z=volume(c,p,i).activated[4],peak=Math.max(...z),idx=z.findLastIndex(n=>n>p.background);
   const lateral=c.open?0:Math.min(p.length,...cells.filter(a=>a.open).map(a=>Math.min(Math.abs(x-a.l),Math.abs(x-a.r))));
   const den=sum(z),avg=den?sum(z.map((v,k)=>v*(k+.5)*dz))/den:0;
   const spread=den?Math.sqrt(sum(z.map((v,k)=>v*((k+.5)*dz-avg)**2))/den):0;
   return [(idx+1)*dz,1/(1.602176634e-19*p.mobility*(c.active+p.background*dz*nz*1e-7)),
    peak?(z.indexOf(peak)+.5)*dz:0,peak,1.602176634e-19*c.active,
    idx>=0?lateral:0,idx>=0?Math.min(lateral,p.maskHeight):0,
    c.dose?c.active/c.dose:0,spread,
    Math.max(...z.slice(1).map((v,k)=>Math.abs(v-z[k])))/dz][i];
  }
  if(g===2){
   const gap=Math.max(0,p.span-2*t),curvature=Math.abs(far.height-2*h+near.height)/(w*w);
   return [t*Math.sqrt(p.expansion),gap/p.span,gap*Math.max(0,p.maskHeight-t),
    t*(1-1/Math.sqrt(1+slope*slope)),h,Math.min(t,p.span/2),
    c.stress*p.span*p.span/(8*150000*Math.max(.1,t)),gap/2,
    curvature?Math.min(p.span,Math.pow(1+slope*slope,1.5)/curvature):p.span,gap][i];
  }
  if(g===3){
   const b=c.b;
   return [t*3.9/p.eps,b*p.sites,4.05+b*.9,t*(1-b),b,t,b*p.sites,b,t,b][i];
  }
  const penetration=Math.sqrt(c.budget)*p.span;
  return [Math.abs(far.temperature-near.temperature)/((far.r+far.l-near.r-near.l)/2||1),
    c.peak,c.hot,penetration,c.peak>1687?penetration*(1-1687/c.peak):0,
    1-c.phase,.44*p.growth*c.budget,c.phase,c.phase,c.stress][i];
 }
 function run(g,params){
  check(params.background>0);
  const src=initial(params),base=remap(src,params.grid);
  const previous=params.data?JSON.parse(params.data).implant:null;
  const p={...params,length:base.at(-1).r,sign:Number(params.sign)},i=Number(p.mode);
  if(previous&&g!==1){
   for(const k of ['sign','rp','sigma','tilt'])p[k]=previous[k];
   check([1,-1].includes(p.sign)&&[p.rp,p.sigma,p.tilt].every(Number.isFinite)&&p.rp>=15&&p.rp<=140&&p.sigma>=2&&p.sigma<=60&&Math.abs(p.tilt)<=3);
  }
  const implant={sign:p.sign,rp:p.rp,sigma:p.sigma,tilt:p.tilt};
  const main=evolve(base,p,g,i,1),alt=evolve(base,p,g,i,p.branch);
  const profile=cells=>cells.map((c,j)=>measure(c,p,g,i,cells,j));
  const values=main.frames.map(f=>profile(f.cells)),other=profile(alt.frames[2].cells);
  const cells=main.frames[2].cells;
  const rows=cells.map((c,j)=>({x:(c.l+c.r)/2,start:values[0][j],first:values[1][j],end:values[2][j],
   delta1:values[1][j]-values[0][j],delta2:values[2][j]-values[1][j],branch:other[j],height:c.height}));
  const all=values.flat().concat(other),scale=[Math.min(...all),Math.max(...all)];
  const residuals=p.points?p.points.split(/\r?\n/).map(line=>{
   const [x,value,set,...rest]=line.trim().split(/[ ,;\t]+/);
   check(!rest.length&&['train','test'].includes(set)&&Number.isFinite(+value)&&+x>=0&&+x<=p.length);
   const j=cells.findIndex(c=>+x<c.r||c.r===p.length);
   return {x:+x,value:+value,set,error:rows[j].end-Number(value)};
  }):[];
  const violation=rows.find(r=>Math.abs(r.end-p.target)>p.tolerance)?.x??null;
  const structure={format,cells,implant};
  const result={rows,scale,residuals,violation,structure,alternative:{format,implant,cells:alt.frames[2].cells},
   times:main.frames.map(f=>f.time),schedule:main.schedule,rejected:main.rejected,
   solver:device(structure,p,i)};
  if(g===1)result.map3D={dz,ny,nz,columns:cells.map(c=>volume(c,p,i))};
  return result;
 }
 return {scatter,initial,valid,coefficient,remap,balance,step,evolve,volume,device,poisson,run};
})();
