'use strict';
// Energies in MeV, coordinates in microns. One history represents w incident particles.
const radPath=(()=>{
 const ok=labCheck,{grid,sum}=qualStats;
 const kinds=['gamma','xray','electron','proton','alpha','ion','neutron','mixed','uv','laser'];
 const nominal=[1.25,.06,1,10,5,50,2,5,.000004,.000002];
 const ranges=[[.001,100],[.001,.5],[.001,100],[.01,1000],[.01,100],[.1,10000],[1e-10,100],[1e-10,10000],[3e-6,1e-5],[1e-6,1e-5]];
 const units={energy:'MeV',position:'um',time:'s',mass:'kg',weight:'particles'};
 function table(text,n,max){
  const lines=text.trim().split(/\r?\n/);ok(lines.length<=max);
  return lines.map(line=>{
   const a=line.split(',').map(s=>s.trim());
   ok(a.length===n&&a.every(s=>s&&Number.isFinite(+s)));return a.map(Number);
  });
 }
 function spectrum(p,kind){
  const k=kinds.indexOf(kind),[lo,hi]=ranges[k];
  const scale={eV:1e-6,keV:.001,MeV:1}[p.unit];
  const bins=p.spectrum?table(p.spectrum,2,64).map(([v,w])=>[v*scale,w]):
   [1,3,6,7].includes(k)?[.5,1,1.5].map((v,i)=>[nominal[k]*v,i===1?2:1]):[[nominal[k],1]];
  const total=sum(bins.map(a=>a[1]));
  ok(Number.isFinite(total)&&total>0&&bins.every(([E,w],j)=>E>=lo*(1-1e-12)&&E<=hi*(1+1e-12)&&w>0&&(!j||E>bins[j-1][0])),
    kind+' · MeV ∈ ['+lo+', '+hi+']');
  return bins.map(([E,w])=>({E,weight:w/total}));
 }
 function source(p,g){
  const kind=p.kind==='auto'?kinds[g===0?+p.mode:g===1?[0,1,2,3,4,5,6,2,8,0][+p.mode]:g===3&&+p.mode===9?9:3]:p.kind;
  const area=p.side**2*1e-8,mass=area*p.depth*1e-4*p.rho*.001;
  const duration=p.profile==='pulse'?p.width*1e-9:p.seconds;
  const count=p.scale*(p.norm==='count'?1:p.norm==='fluence'?area:area*duration);
  const bins=spectrum(p,kind),events=[];
  ok(p.tracks||bins.length*p.blocks*p.rays<=8192);
  for(let block=0;!p.tracks&&block<p.blocks;block++){
   let x=(p.seed+Math.imul(block+1,0x9e3779b9))>>>0;
   const rand=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)+.5)/4294967296;
   for(const [bin,{E,weight}] of bins.entries()){
    for(let j=0;j<p.rays;j++){
     const az=2*Math.PI*rand(),cos=1-rand()*(1-Math.cos(p.angle*Math.PI/180));
     const slope=Math.sqrt(1-cos*cos)/cos,dx=slope*Math.cos(az),dy=slope*Math.sin(az);
     const X=p.side/2+p.offset+p.spot*(rand()-.5)+p.distance*dx;
     const Y=p.side/2+p.spot*(rand()-.5)+p.distance*dy;
     const species=kind==='mixed'?['electron','proton','gamma'][Math.floor(rand()*3)]:kind;
     events.push({id:block+'-'+bin+'-'+j,block,bin,E,species,x:X,y:Y,dx,dy,cos,t:duration*rand(),w:count*weight/(p.blocks*p.rays)});
    }
   }
  }
  return {kind,area,mass,bins,duration,count,events};
 }
 // An imported Geant4 step table describes the bare volume. Each history has
 // one incident energy, positive relative weight and one or more straight steps.
 function tracks(text,s,p){
  const lines=text.trim().split(/\r?\n/);
  ok(lines.shift()==='id,E_MeV,w,x0,y0,z0,x1,y1,z1,edep_MeV'&&lines.length<=4096);
  const grouped=new Map();
  for(const line of lines){
   const [id,...cols]=line.split(',');
   ok(/^[\w.-]{1,60}$/.test(id)&&cols.length===9&&cols.every(v=>v.trim()&&Number.isFinite(+v)));
   const [E,w,x,y,z,X,Y,Z,d]=cols.map(Number);
   ok(w>0&&[x,y,X,Y].every(a=>a>=0&&a<p.side)&&z>=0&&Z>=0&&Math.max(z,Z)<=p.depth&&d>=0);
   const bin=s.bins.findIndex(b=>Math.abs(b.E-E)<1e-9*b.E);ok(bin>=0);
   if(!grouped.has(id))grouped.set(id,{id,bin,E,w,x,y,steps:[],species:s.kind,cos:1,dx:0,dy:0});
   const a=grouped.get(id);ok(a.E===E&&a.w===w);a.steps.push({x,y,z,X,Y,Z,d});
  }
  s.events=[...grouped.values()];
  ok(s.events.length>0&&s.events.length<=2048&&s.kind!=='mixed');
  const weights=s.bins.map((b,i)=>sum(s.events.filter(a=>a.bin===i).map(a=>a.w)));
  ok(weights.every(v=>v>0&&Number.isFinite(v)));
  s.events.forEach((a,i)=>{
   ok(sum(a.steps.map(v=>v.d))<=a.E*(1+1e-12));
   a.w=s.count*s.bins[a.bin].weight*(a.w/weights[a.bin]);
   const first=a.steps[0],dz=first.Z-first.z;
   if(dz){a.dx=(first.X-first.x)/dz;a.dy=(first.Y-first.y)/dz;a.cos=1/Math.hypot(1,a.dx,a.dy)}
   a.t=(i+.5)*s.duration/s.events.length;a.block=i%p.blocks;
  });
 }
 function segments(a,p,visit){
  const cuts=[0,1];
  for(const [u,v,L] of [[a.x,a.X,p.side],[a.y,a.Y,p.side],[a.z,a.Z,p.depth]]){
   if(u===v)continue;
   for(let j=1;j<p.mesh;j++){
    const t=(L*j/p.mesh-u)/(v-u);
    if(t>0&&t<1)cuts.push(t);
   }
  }
  cuts.sort((a,b)=>a-b);
  const idx=(x,L)=>Math.max(0,Math.min(p.mesh-1,Math.floor(x*p.mesh/L)));
  for(let i=1;i<cuts.length;i++){
   const l=cuts[i-1],r=cuts[i];if(l===r)continue;
   const t=(l+r)/2;
   visit(idx(a.x+(a.X-a.x)*t,p.side)+p.mesh*idx(a.y+(a.Y-a.y)*t,p.side),
    idx(a.z+(a.Z-a.z)*t,p.depth),l,r);
  }
 }
 function layers(p){
  const list=p.layers?table(p.layers,2,32):[[p.screen,p.mu]];
  ok(list.every(([d,k])=>d>=0&&d<=1e6&&k>=0&&k<=1e4));return list;
 }
 function trace(a,p,stack,fast,deposit){
  const {E,x,y,dx,dy,cos,species}=a;
  let end=p.depth;
  if(x<0||y<0||x>=p.side||y>=p.side)end=0;
  for(const [u,v] of [[x,dx],[y,dy]])if(v)end=Math.min(end,(v>0?p.side-u:-u)/v);
  const charged=['electron','proton','alpha','ion'].includes(species);
  const model=p.mechanism==='auto'?(charged?'range':'attenuation'):p.mechanism;
  ok(charged===(model==='range'),'Проверьте механизм переноса|Check interaction model|检查相互作用模型');
  const transmission=Math.exp(-sum(stack.map(([d,k])=>d*k))/(fast?1:cos)*(E/p.reference)**(-p.slope));
  const inside=E*transmission;
  let loss=0,length=0;
  const add=(cell,z,d)=>{loss+=d;deposit(cell,z,d)};
  if(a.steps){
   for(const step of a.steps)segments(step,p,(cell,z,l,r)=>add(cell,z,step.d*transmission*(r-l)));
   length=sum(a.steps.map(b=>Math.hypot(b.X-b.x,b.Y-b.y,b.Z-b.z)));
  }else if(end>0&&inside>0){
   const range=p.range*(E/p.reference)**p.power;
   const max=charged?Math.min(end,range*cos):end;
   length=max/cos;
   const fraction=t=>charged?1-Math.max(0,1-length*t/range)**(1/p.power):-Math.expm1(-length*t*p.absorb);
   const total=inside*fraction(1);
   segments({x,y,z:0,X:x+dx*max,Y:y+dy*max,Z:max},p,(cell,z,l,r)=>
    add(cell,z,fast?total*(r-l):inside*(fraction(r)-fraction(l))));
  }
  return {hit:end>0,length,loss,shield:E-inside,escaped:Math.max(0,inside-loss),transmission};
 }
 return {source,tracks,trace,segments,layers,units,kinds};
})();
