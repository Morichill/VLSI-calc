'use strict';
// Dimensions in nm. Sheet resistance in ohms, contact resistivity in ohm µm².
const wireProcess=(()=>{
 const ok=labCheck,arr=(n,f)=>Array.from({length:n},(_,i)=>f(i));
 const sum=a=>a.reduce((s,x)=>s+x,0),avg=a=>sum(a)/a.length;
 const format='VLSI-wire/1',dims=['width','length','depth','pitch','gap'];
 function geometry(p){
  const n=p.n;
  ok(Number.isInteger(n)&&n>=3&&n<=7&&n%2===1&&Number.isInteger(p.pick)&&p.pick>=0&&p.pick<n*n);
  ok(Number.isInteger(p.site)&&p.site>=0&&p.site<n*n);
  ok(p.width>0&&p.length>0&&p.pitch>p.width&&p.depth>0&&p.gap>0&&p.void>=0&&p.void<1);
  const measured=p.profile?JSON.parse(p.profile):[];
  ok(Array.isArray(measured)&&(!measured.length||measured.length===n*n));
  const parts=arr(n*n,id=>{
   if(measured.length)ok(Array.isArray(measured[id])&&measured[id].length===2);
   const [w,t]=measured[id]||[p.width,p.depth];
   ok([w,t].every(Number.isFinite)&&w>0&&w<p.pitch&&t>0&&t<1e6);
   const x=(id%n+.5)*p.pitch,y=Math.floor(id/n)*(p.length+p.gap);
   const fraction=id===p.site?p.void:0,defect=w*t*fraction;
   const area=w*t-defect,insulator=(p.pitch-w)*t;
   // Rectangles [xmin,ymin,xmax,ymax]. V1 follows M1, M2 may be misregistered.
   const via=Math.min(w,p.length)*p.via,cy=y+p.length/2;
   const layers={M1:[x-w/2,y,x+w/2,y+p.length],V1:[x-via/2,cy-via/2,x+via/2,cy+via/2],
    M2:[x-w/2+p.offset,y,x+w/2+p.offset,y+p.length]};
   const overlap=contactArea(layers);
   ok(overlap>0,'Обрыв V1, полигон |Open via at polygon |通孔断开，编号 '.split('|').map(v=>v+id).join('|'));
   return {id,x,y,w,t,area,layers,overlap,insulator,defect,voidVolume:defect*p.length/4,
    net:p.net,levels:['M1','V1','M2'],polygon:[[x-w/2,y],[x+w/2,y],[x+w/2,y+p.length],[x-w/2,y+p.length]]};
  });
  for(const a of parts){
   const col=a.id%n,row=Math.floor(a.id/n);
   a.neighbors=parts.filter(b=>b!==a&&Math.abs(col-b.id%n)+Math.abs(row-Math.floor(b.id/n))===1).map(b=>b.id);
   a.density=(a.w+sum(a.neighbors.map(j=>parts[j].w)))/(5*p.pitch);
  }
  return parts;
 }
 function contactArea({M1,V1,M2}){
  if(!M1||!V1||!M2)return 0;
  const span=i=>Math.max(0,Math.min(M1[i+2],V1[i+2],M2[i+2])-Math.max(M1[i],V1[i],M2[i]));
  return span(0)*span(1);
 }
 function assemble(parts,p){
  const nodes=parts.flatMap(a=>['M1','M2'].map(layer=>({pin:layer+'.'+a.id,layer,net:a.net,id:a.id})));
  const edges=[];
  for(const a of parts){
   if(contactArea(a.layers)>0)edges.push({from:'M1.'+a.id,to:'M2.'+a.id,via:a.id,net:a.net});
   for(const k of a.neighbors)if(k>a.id){
    const layer=k===a.id+1?'M1.':'M2.';
    edges.push({from:layer+a.id,to:layer+k,net:a.net});
   }
  }
  return {nodes,edges,open:parts.filter(a=>!contactArea(a.layers)).map(a=>a.id)};
 }
 function audit(parts,p){
  return parts.length===p.n*p.n&&parts.every((a,j)=>contactArea(a.layers)===a.overlap&&a.id===j&&a.net===p.net&&a.levels.join('/')==='M1/V1/M2'&&
   Math.abs(a.area+a.insulator+a.defect-p.pitch*a.t)<=1e-8*p.pitch*a.t);
 }
 function mesh(p,a,outer=8){
  return [[0,.375,outer],[.375,.625,24],[.625,1,outer]].flatMap(([start,end,n],j)=>
    arr(n,k=>({x:(start+(k+.5)*(end-start)/n)*p.length,dx:p.length*(end-start)/n,
     area:j===1?a.area:a.w*a.t})));
 }
 function rho(p,T){const r=p.rho*(1+p.alpha*(T-300));ok(r>0);return r}
 // Exact transmission-line propagation within each constant section, open far end.
 function strip(p,a,T,outer){
  const cells=mesh(p,a,outer);
  let admittance=0;
  for(let j=cells.length-1;j>=0;j--){
   const c=cells[j],r=p.sheet/a.w+rho(p,T)/c.area,g=a.w/(p.rc*1e6);
   const y0=Math.sqrt(g/r),u=c.dx*Math.sqrt(r*g),t=Math.tanh(u);
   c.transfer=1/Math.sqrt(r*g);
   c.ratio=1/(Math.cosh(u)+admittance/y0*Math.sinh(u));
   admittance=y0*(admittance+y0*t)/(y0+admittance*t);
   c.Y=admittance;
  }
  const R=1/admittance;
  let v=p.current*R;
  cells.forEach((c,j)=>{
   const end=v*c.ratio;
   c.V=v;c.A=v*c.Y-end*(cells[j+1]?.Y||0);c.J=c.A*1e14/(a.w*c.dx);
   v=end;
  });
  return {R,cells};
 }
 // Fixed depth slices. Once a throat closes, deposition stops below that throat.
 function fill(p,a,T){
  const n=48,h=a.t/n,v=p.speed*Math.exp(p.activation*11604.5*(1/300-1/T));
  const side=v*p.side*(1+.25*a.density),times=arr(n,k=>(k+.5)/n);
  const stop=side>0?a.w/(2*side*(1+p.lip)):Infinity;
  const history=arr(17,j=>{
   const time=p.seconds*j/16,t=Math.min(time,stop),bottom=Math.min(a.t,t*v);
   const widths=times.map(z=>Math.max(0,a.w-2*side*t*(1+p.lip*(1-z))));
   const free=widths.map((w,k)=>w*Math.max(0,Math.min(h,a.t-bottom-k*h)));
   const volume=sum(free)*p.length;
   return {time,bottom,widths,closed:time>=stop,volume,porosity:volume/(a.t*a.w*p.length)};
  });
  const last=history.at(-1),sidewall=(a.w-last.widths.at(-1))/2;
  return {history,sidewall,voidVolume:last.closed?last.volume:0,seam:last.closed?a.t-last.bottom:0};
 }
 function cmp(p,a,T){
  const removal=p.speed*p.seconds*p.pressure*(1+p.loading*(a.density-.5))*Math.sqrt(T/300);
  const left=Math.max(0,a.t-removal),dish=Math.min(left,removal*a.w/(p.pitch+a.w));
  return {removal,left,dish,step:left-dish,eps:1+(p.eps-1)*(1-p.pores)};
 }
 function lineR(p,a,T){
  return sum(mesh(p,a).map(c=>rho(p,T)*c.dx/c.area));
 }
 // Four terminals (near/far on each conductor). Complex nodal Y, reciprocal pi sections.
 function ports(p,a,T,f){
  const w=2*Math.PI*f,l=p.length*1e-9,eps=8.8541878128e-12*p.eps;
  const delta=Math.sqrt(rho(p,T)*1e-9/(Math.PI*f*1.25663706212e-6))*1e9;
  const R=lineR(p,a,T)*Math.hypot(1,a.t/(2*delta));
  const L=2e-7*l*Math.log1p(2*p.length/(a.w+a.t)),C=eps*l*a.w/p.gap;
  const Cm=eps*l*a.t/(p.pitch-a.w),G=w*C*p.loss;
  const Y=arr(4,()=>arr(4,()=>[0,0]));
  function stamp(i,j,re,im){
   for(const [a,b,k] of [[i,i,1],[j,j,1],[i,j,-1],[j,i,-1]])if(a>=0&&b>=0){
    Y[a][b][0]+=k*re;Y[a][b][1]+=k*im;
   }
  }
  const d=R*R+(w*L)**2;
  for(const i of [0,2])stamp(i,i+1,R/d,-w*L/d);
  for(const i of [0,1,2,3])stamp(i,-1,G/2,w*C/2);
  for(const i of [0,1])stamp(i,i+2,w*Cm*p.loss/2,w*Cm/2);
  return {f,R,L,C,Cm,G,Y,net:a.net};
 }
 // Solve grounded nodal system by elimination, returning residuals for every node.
 function power(p,parts,T){
  const n=parts.length,load=parts.map(a=>p.current*(1+(a.id===p.site?p.extra:0)));
  let temp=parts.map(()=>T);
  for(let step=0;step<80;step++){
   const r=parts.map((a,j)=>lineR(p,a,temp[j])+p.rc*1e6/a.overlap);
   const mat=parts.map((a,j)=>{
    const row=Array(n+1).fill(0);
    row[n]=load[j];row[j]=j%p.n===0?1/r[j]:0;
    for(const k of a.neighbors){const g=2/(r[j]+r[k]);row[j]+=g;row[k]=-g}
    return row;
   });
   for(let j=0;j<n;j++){
    for(let i=j+1;i<n;i++)if(mat[i][j]){
     const factor=mat[i][j]/mat[j][j];
     for(let k=j;k<=n;k++)mat[i][k]-=factor*mat[j][k];
    }
   }
   const drop=Array(n).fill(0);
   for(let j=n-1;j>=0;j--){
    let b=mat[j][n];
    for(let k=j+1;k<n;k++)b-=drop[k]*mat[j][k];
    drop[j]=b/mat[j][j];
   }
   const nodes=parts.map((a,j)=>{
    const supply=j%p.n===0?drop[j]/r[j]:0;
    const currents=a.neighbors.map(k=>2*(drop[j]-drop[k])/(r[j]+r[k]));
    const heat=supply*supply*r[j]+sum(currents.map(x=>x*x*r[j]/2));
    return {drop:drop[j],supply,currents,heat,T:temp[j],residual:supply+sum(currents)-load[j]};
   });
   const change=nodes.map((a,j)=>T+p.thermal*a.heat-temp[j]);
   if(Math.max(...change.map(Math.abs))<1e-7)return nodes;
   temp=temp.map((t,j)=>t+.65*change[j]);
   ok(temp.every(t=>t<3000),'Перегрев сети|Grid overheated|电网过热');
  }
  ok(false,'Нет сходимости|No convergence|未收敛');
 }
 function evaluate(g,p,T,detail=false){
  const parts=geometry(p),i=+p.mode;
  ok(audit(parts,p));
  const graph=g===4?power(p,parts,T):null;
  const detailById=[];
  const values=parts.map(a=>{
   const area=a.w*p.length,idx=a.id;
   let values,data;
   if(g===0){
    data=strip(p,a,T);
    const {R,cells}=data,edge=cells[0],mean=p.current*1e14/area;
    values=[R*area*1e-6,edge.transfer,edge.J,
     8.617333262e-5*T*Math.log1p(p.richardson*T*T*area*1e-14/p.saturation),
     R-p.rc*1e6/area,a.overlap,p.current*R,p.thermal*p.current**2*R,edge.J/mean,R];
   }else if(g===1){
    data=fill(p,a,T);
    const end=data.history.at(-1),v=end.bottom/p.seconds;
    values=[data.sidewall/a.t,Math.max(0,p.seedMin-data.sidewall),end.bottom,v,
     1-Math.exp(-p.adsorb*p.seconds*a.w/(a.w+a.t)),p.bath/(1+p.adsorb*p.seconds*a.t/a.w),
     data.voidVolume,data.seam,(a.w-end.widths[0])/2,
     Math.sqrt(p.grain**2+p.speed*p.seconds*Math.exp(-p.activation*11604.5/T)*a.t)];
   }else if(g===2){
    data=cmp(p,a,T);
    const {removal,left,dish,step,eps}=data;
    values=[eps,Math.min(left,removal*p.pores),p.pores*left*(p.pitch-a.w)*p.length,
     +(step>=p.stop),step,dish,Math.min(a.t,removal),a.density,left-p.stop,left?0:area];
   }else if(g===3){
    data=ports(p,a,T,p.freq);
    const {R,L,C,Cm}=data,w=2*Math.PI*p.freq;
    values=[Cm,C,R*a.w/p.length,L,2*Math.sqrt(L/(C+2*Cm)),
     R*Cm*a.density,Cm/(C+Cm+p.shield*C),w*L/R,p.loss,
     p.alpha/(1+p.alpha*(T-300))];
   }else{
    data=graph[idx];
    const peak=Math.max(data.supply,...data.currents.map(Math.abs)),path=data.drop/(p.current*(1+(idx===p.site?p.extra:0)));
    const c=p.cap*1e-12,t=p.pulse*1e-9;
    values=[data.drop,peak,peak*1e14/a.area,Math.max(...data.currents)-Math.min(...data.currents),
     path,data.drop*(-Math.expm1(-t/(path*c))),p.voltage/path,data.drop,
     data.drop/Math.hypot(1,2*Math.PI*p.freq*path*c),data.T];
   }
   if(detail)detailById.push(data);
   ok(Number.isFinite(values[i]));
   return values[i];
  });
  return {parts,values,detailById};
 }
 function vary(p,key,factor){
  const changed={...p,[key]:p[key]*factor};
  if(p.profile&&(key==='depth'||key==='width')){
   const a=JSON.parse(p.profile);
   for(const pair of a)pair[key==='depth'?1:0]*=factor;
   changed.profile=JSON.stringify(a);
  }
  return changed;
 }
 function rank(g,p,h=.01){
  const f=(key,x)=>evaluate(g,vary(p,key,x),p.T).values[p.pick];
  return dims.map(key=>{
   let delta=key==='width'||key==='pitch'?Math.min(h,(p.pitch-Math.max(...geometry(p).map(a=>a.w)))/(2*p.pitch)):h;
   if(key==='width'||key==='length'){
    while(!feasible(vary(p,key,1-delta))&&delta>1e-8)delta*=.5;
    if(delta<=1e-8)return {key,slope:null};
   }
   return {key,slope:(f(key,1+delta)-f(key,1-delta))/(2*delta)};
  }).sort((a,b)=>Math.abs(b.slope)-Math.abs(a.slope));
 }
 function feasible(p){
  const measured=p.profile?JSON.parse(p.profile):[];
  return (measured.length?measured:[[p.width,p.depth]]).every(([w])=>
   w<p.pitch&&Math.abs(p.offset)<(w+Math.min(w,p.length)*p.via)/2);
 }
 function run(g,p){
  const {parts,values,detailById}=evaluate(g,p,p.T,true);
  const a=parts[p.pick],detail=detailById[p.pick],max=values.indexOf(Math.max(...values));
  const nominal=evaluate(g,{...p,profile:'',void:0,offset:0},p.T).values;
  const rows=arr(9,i=>{
   const T=300+(p.T-300)*i/8+(p.T===300?(i-4)*5:0);
   return {T,value:evaluate(g,p,T).values[p.pick],rho:rho(p,T)};
  });
  const variants=[];
  for(const key of dims)for(const d of [-1,1]){
   const factor=1+d*p.spread/100,v=vary(p,key,factor);
   if(v.width>=v.pitch||!feasible(v))continue;
   variants.push({key,factor,value:evaluate(g,v,p.T).values[p.pick]});
  }
  const extraction=parts.map(b=>({polygon:b.id,net:b.net,model:ports(p,b,p.T,p.freq)}));
  const spectrum=arr(9,j=>ports(p,a,p.T,p.freq*10**((j-4)*.5)));
  const aging={format,group:g,parameters:{...p},parts,selected:a.id,current:p.current,temperature:p.T,
   hot:g===4?detail.T:p.T,baseline:values[p.pick]};
  return {network:assemble(parts,p),parts,values,nominal,detail,rows,variants,max,extraction,spectrum,aging,sensitivity:rank(g,p)};
 }
 return {contactArea,assemble,geometry,audit,mesh,rho,strip,fill,cmp,lineR,ports,power,evaluate,vary,rank,run};
})();
