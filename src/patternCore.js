'use strict';
// A 64 × 64 periodic imaging cell. All internal distances except wafer marks are pixels.
const patternCore=(()=>{
 const N=64,L=N*N,pi=Math.PI,clamp=x=>Math.min(1,Math.max(0,x));
 const check=(ok,msg)=>{if(!ok)throw new RangeError(msg||'Проверьте контур и параметры|Check contours and parameters|检查轮廓和参数')};
 const array=f=>Float64Array.from({length:L},(_,i)=>f(i%N,i>>6,i));
 const idx=(x,y)=>(x&63)+((y&63)<<6);
 const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
 const bits=(a,t=.5)=>a.map(v=>+(v>=t));
 const invert=a=>a.map(v=>1-v);
 function sample(a,x,y){
  const u=Math.floor(x),v=Math.floor(y),f=x-u,g=y-v;
  return (a[idx(u,v)]*(1-f)+a[idx(u+1,v)]*f)*(1-g)+(a[idx(u,v+1)]*(1-f)+a[idx(u+1,v+1)]*f)*g;
 }
 function shift(a,dx,dy=0){return array((x,y)=>sample(a,x-dx,y-dy))}
 function box(l,b,r,t){return [[l,b],[r,b],[r,t],[l,t]]}
 function demo(g,m){
  const line=box(24,8,40,56),pair=[box(12,10,26,54),box(38,10,52,54)];
  const grid=Array.from({length:9},(_,i)=>box(8+i%3*18,8+Math.floor(i/3)*18,20+i%3*18,20+Math.floor(i/3)*18));
  if(g===0)return [
   [5,17,29,41,53].map(x=>box(x,6,x+6,58)),[line],[[[12,10],[28,10],[28,32],[52,32],[52,52],[12,52]]],
   [box(7,22,47,42)],grid,[box(8,24,19,40),box(33,24,48,40)],pair,
   [line,box(12,12,15,52),box(49,12,52,52)],[[[26,8],[38,8],[38,26],[56,26],[56,38],[38,38],[38,56],[26,56],[26,38],[8,38],[8,26],[26,26]]],
   [box(4,21,32,41),box(32,23,60,43)]][m];
  if(g===4&&m===9)return [box(6,6,58,58),box(18,18,46,46).reverse()];
  if(g===4&&[5,6,7].includes(m)||g===3&&m===5)return grid;
  if(g===3&&[6,7,8,9].includes(m))return [box(14,8,24,56),box(40,8,50,56)];
  if(g===1&&m===5)return [box(8,6,17,58),box(28,6,37,58),box(47,6,56,58)];
  return g===2||g===1&&m===6?pair:[line];
 }
 function bind(doc,layer,scale,dx){
  const match=doc.filter(l=>l.layer===layer);
  check(match.length===1,'Слой отсутствует или назначен дважды|Layer missing or assigned twice|图层缺失或重复');
  const rings=match[0].rings;
  check(Array.isArray(rings)&&rings.length&&rings.reduce((s,r)=>s+r.length,0)<=12000);
  return rings.map(r=>{
   check(r.length>=3);
   return r.map(v=>{
    check(Array.isArray(v)&&v.length===2&&v.every(z=>Number.isFinite(z)&&Math.abs(z)<1e10));
    return v.map(z=>z/(scale*dx));
   });
  });
 }
 // Normalize the non-zero winding polygons and offset them on a 1/1000 pixel grid.
 function offset(rings,bias,round=false){
  const C=ClipperLib,c=new C.Clipper(2),paths=[],out=[];
  c.AddPaths(rings.map(r=>r.map(([x,y])=>({X:Math.round(1000*x),Y:Math.round(1000*y)}))),0,true);
  check(c.Execute(C.ClipType.ctUnion,paths,1,1));
  if(bias){
   const o=new C.ClipperOffset(2,30);
   o.AddPaths(paths,round?C.JoinType.jtRound:C.JoinType.jtMiter,C.EndType.etClosedPolygon);
   o.Execute(out,Math.round(1000*bias));
  }
  return (bias?out:paths).map(r=>r.map(v=>[v.X/1000,v.Y/1000]));
 }
 function raster(rings){
  const a=new Float64Array(L);
  for(let j=0;j<N;j++){
   const y=j+.5,hits=[];
   for(const ring of rings)for(let i=0;i<ring.length;i++){
    const [x0,y0]=ring[i],[x1,y1]=ring[(i+1)%ring.length];
    if((y0>y)!==(y1>y))hits.push(x0+(x1-x0)*(y-y0)/(y1-y0));
   }
   hits.sort((x,y)=>x-y);
   for(let h=0;h<hits.length;h+=2)for(let x=Math.max(0,Math.ceil(hits[h]-.5));x<Math.min(N,hits[h+1]-.5);x++)a[idx(x,j)]=1;
  }
  return a;
 }
 function noise(a,amp,seed){
  if(!amp)return a.slice();
  return a.map(v=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return clamp(v+amp*(seed/2147483648-1))});
 }
 function kernel(s){
  if(s<.01)return [1];
  const r=Math.min(31,Math.ceil(3*s)),a=Array.from({length:r*2+1},(_,i)=>Math.exp(-.5*((i-r)/s)**2));
  const sum=a.reduce((s,v)=>s+v,0);
  return a.map(v=>v/sum);
 }
 // Each strip computes a private vertical halo so the two-pass filter has no seam.
 function blur(a,s,tile=16){
  const w=kernel(s),r=w.length>>1,b=new Float64Array(L);
  for(let first=0;first<N;first+=tile){
   const last=Math.min(first+tile,N),tmp=new Float64Array((last-first+2*r)*N);
   for(let y=first-r;y<last+r;y++)for(let x=0;x<N;x++){
    let v=0;
    for(let k=-r;k<=r;k++)v+=a[idx(x+k,y)]*w[k+r];
    tmp[(y-first+r)*N+x]=v;
   }
   for(let y=first;y<last;y++)for(let x=0;x<N;x++){
    let v=0;
    for(let k=-r;k<=r;k++)v+=tmp[(y-first+r+k)*N+x]*w[k+r];
    b[idx(x,y)]=v;
   }
  }
  return b;
 }
 function fft(re,im,inv){
  for(const stride of [1,N])for(let n=0;n<N;n++){
   const base=stride===1?n*N:n;
   for(let i=1,j=0;i<N;i++){
    let bit=N>>1;
    while(j&bit){j^=bit;bit>>=1}
    j|=bit;
    if(i<j){
     const x=base+i*stride,y=base+j*stride;
     let t=re[x];re[x]=re[y];re[y]=t;t=im[x];im[x]=im[y];im[y]=t;
    }
   }
   for(let h=1;h<N;h*=2)for(let k=0;k<h;k++){
    const phi=(inv?1:-1)*pi*k/h,c=Math.cos(phi),s=Math.sin(phi);
    for(let i=k;i<N;i+=h*2){
     const x=base+i*stride,y=x+h*stride,u=c*re[y]-s*im[y],v=s*re[y]+c*im[y];
     re[y]=re[x]-u;im[y]=im[x]-v;re[x]+=u;im[x]+=v;
    }
   }
  }
  if(inv)for(let i=0;i<L;i++){re[i]/=L;im[i]/=L}
 }
 function image(mask,p,focus=p.focus){
  const m=+p.mode,rho=p.sigma;
  const points=m===5?[[rho,0],[-rho,0]]:rho?Array.from({length:8},(_,j)=>{
   const a=j*pi/4,r=m===4?rho:rho*Math.sqrt((j+.5)/8);
   return [r*Math.cos(a),r*Math.sin(a)];
  }):[[0,0]];
  const re=mask.map(v=>v-(1-v)*p.leak*(m===6?1:-1)),im=new Float64Array(L);
  fft(re,im,false);
  const I=new Float64Array(L),step=p.lambda/(p.na*N*p.dx);
  for(const [sx,sy] of points){
   const a=new Float64Array(L),b=new Float64Array(L);
   for(let j=0;j<L;j++){
    const x=j%N,y=j>>6,fx=(x<32?x:x-N)*step+sx,fy=(y<32?y:y-N)*step+sy;
    const q=fx*fx+fy*fy;
    if(q>1+1e-12)continue;
    const phase=-pi*focus*p.na*p.na*q/p.lambda,c=Math.cos(phase),s=Math.sin(phase);
    a[j]=c*re[j]-s*im[j];b[j]=s*re[j]+c*im[j];
   }
   fft(a,b,true);
   for(let j=0;j<L;j++)I[j]+=(a[j]**2+b[j]**2)/points.length;
  }
  if(m===9){const avg=mean(I);return I.map(v=>(1-p.flare)*v+p.flare*avg)}
  return m===7?shift(I,p.shadow/p.dx):I;
 }
 function components(a,w=N){
  const labels=new Int32Array(a.length),h=a.length/w;
  let count=0;
  for(let i=0;i<a.length;i++)if(a[i]&&!labels[i]){
   const queue=[i];labels[i]=++count;
   for(const j of queue){
    for(const k of [j-w,j+w,j%w?j-1:-1,j%w<w-1?j+1:-1]){
     if(k>=0&&k<w*h&&a[k]&&!labels[k]){queue.push(k);labels[k]=count}
    }
   }
  }
  return {count,labels};
 }
 function topology(target,result){
  const a=components(target),b=components(result);
  const links=n=>Array.from({length:n},()=>new Set());
  const A=links(a.count),B=links(b.count);
  for(let i=0;i<L;i++)if(a.labels[i]&&b.labels[i]){
   A[a.labels[i]-1].add(b.labels[i]);B[b.labels[i]-1].add(a.labels[i]);
  }
  return {lost:A.filter(s=>!s.size).length,split:A.filter(s=>s.size>1).length,
   bridges:B.filter(s=>s.size>1).length,extra:B.filter(s=>!s.size).length};
 }
 // Threshold crossings in pixel centre coordinates.
 function crossings(line,t){
  const a=[];
  for(let i=1;i<line.length;i++)if((line[i-1]>=t)!==(line[i]>=t))
   a.push(i-.5+(t-line[i-1])/(line[i]-line[i-1]));
  return a;
 }
 // Union of horizontal spans retains interior rings with opposite winding.
 function contours(binary){
  const spans=[];
  for(let y=0;y<N;y++){
   let x=0;
   while(x<N){
    if(!binary[y*N+x]){x++;continue}
    const start=x;
    while(x<N&&binary[y*N+x])x++;
    spans.push(box(start,y,x,y+1));
   }
  }
  return spans.length?offset(spans,0).map(path=>path.filter(([x,y],i)=>{
   const [a,b]=path[(i+path.length-1)%path.length],[u,v]=path[(i+1)%path.length];
   return (x-a)*(v-y)!==(y-b)*(u-x);
  })):[];
 }
 function mark(p,x,y){
  return {die:[p.col,p.row],X_mm:p.originX+(p.col*p.stepX)+x*p.dx*1e-6,
   Y_mm:p.originY+(p.row*p.stepY)+y*p.dx*1e-6};
 }
 function locate(p,point){
  const [col,row]=point.die;
  check(col===p.col&&row===p.row&&Number.isFinite(point.X_mm)&&Number.isFinite(point.Y_mm),'Другой кристалл|Wrong die|芯片不符');
  const x=(point.X_mm-p.originX-col*p.stepX)*1e6/p.dx,y=(point.Y_mm-p.originY-row*p.stepY)*1e6/p.dx;
  check(x>=-1e-5&&x<=N+1e-5&&y>=-1e-5&&y<=N+1e-5);
  return [x,y];
 }
 return {N,array,check,clamp,mean,bits,invert,blur,kernel,shift,sample,box,demo,bind,offset,raster,noise,image,
  components,topology,crossings,contours,mark,locate};
})();
