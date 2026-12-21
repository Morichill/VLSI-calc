'use strict';
const patternProcess=(()=>{
 const {N,array,check,clamp,mean,bits,invert,blur,shift,sample,bind,offset,raster,noise,image,components,topology,crossings,contours,mark,locate}=patternCore;
 const span=a=>a.length?Math.max(...a)-Math.min(...a):0;
 const line=(a,y)=>Array.from(a.slice(y*N,(y+1)*N));
 const width=e=>e.length>=2?e[1]-e[0]:0;
 const nearest=(xs,x)=>xs.length?xs.reduce((a,b)=>Math.abs(a-x)<=Math.abs(b-x)?a:b):null;
 function sources(p,g,m){
  if(p.layout==='layout'){
   const [x0,y0]=maskState.box;
   const layers=[...maskState.layers].filter(([key])=>key===maskState.layer).map(([layer,paths])=>({layer,rings:paths.map(path=>path.map(v=>[(v.X/maskUnit-x0)*1000,(v.Y/maskUnit-y0)*1000]))}));
   return bind(layers,maskState.layer,p.scale,p.dx);
  }
  if(p.layout==='json'){
   const d=JSON.parse(p.data);
   check(d.unit==='nm'&&Array.isArray(d.layers),'Нужны контуры в нм|Contours in nm required|请提供纳米轮廓');
   return bind(d.layers,p.layer,d.format==='VLSI-relief/1'?1:p.scale,p.dx);
  }
  return patternCore.demo(g,m);
 }
 function nearEdge(paths,x,y){
  let best=null;
  for(const path of paths)for(let i=0;i<path.length;i++){
   const [a,b]=path[i],[c,d]=path[(i+1)%path.length],u=c-a,v=d-b,l=Math.hypot(u,v);
   if(!l)continue;
   const t=clamp(((x-a)*u+(y-b)*v)/l**2),X=a+t*u,Y=b+t*v,r=Math.hypot(X-x,Y-y);
   if(!best||r<best.r)best={x:X,y:Y,nx:v/l,ny:-u/l,r};
  }
  check(best);
  return best;
 }
 function profile(a,e,reverse=false){
  return Array.from({length:65},(_,j)=>{
   const d=(j-32)*.25*(reverse?-1:1);
   return sample(a,e.x-.5+d*e.nx,e.y-.5+d*e.ny);
  });
 }
 function edgeShift(values,t){
  const u=nearest(crossings(values,t),32.5);
  return u===null?null:(u-32.5)*.25;
 }
 function correct(a,e,amount){
  // Offset only a short arc around the selected edge, then run the same forward model.
  return array((x,y,i)=>{
   const q=amount*Math.exp(-((x+.5-e.x)**2+(y+.5-e.y)**2)/50);
   return Math.abs(q)<.001?a[i]:sample(a,x-e.nx*q,y-e.ny*q);
  });
 }
 function spacers(a){
  return array((x,y,i)=>Math.max(0,Math.max(sample(a,x+1,y),sample(a,x-1,y))-a[i]));
 }
 function alt(a,p,m){
  const s=p.blur/p.dx,main=blur(a,s);
  if(m===0||m===3){
   const tail=blur(a,p.tail/p.dx);
   return main.map((v,i)=>(v+p.eta*tail[i])/(1+p.eta));
  }
  if(m===1)return main.map((v,i)=>v*(1+p.eta*Math.cos(Math.PI*(i>>6)/4)));
  if(m===4)return main.map(v=>p.residual+(1-p.residual)*v);
  if(m===5)return main.map(v=>1/(1+Math.exp(-14*(v-.5))));
  if(m===6){
   const second=shift(main,p.split/p.dx);
   return main.map((v,i)=>Math.max(v,second[i]));
  }
  if(m===7||m===8){
   let b=spacers(a);
   if(m===8)b=spacers(b);
   return blur(b,s);
  }
  if(m===9)return array((x,y,i)=>Math.abs(y-32)<p.split/p.dx?0:main[i]);
  return main;
 }
 function exposure(a,p,g,m){
  if(g===1)return m===0?blur(a,Math.sqrt(Math.abs(p.focus)*p.lambda)/p.dx):image(a,p);
  if(g===3)return alt(a,p,m);
  const field=blur(a,p.blur/p.dx);
  if(g!==2)return field;
  // Photochemical conversion and Gaussian diffusion of the latent image during PEB.
  const acid=field.map(v=>1-Math.exp(-p.dose*v));
  return blur(acid,Math.sqrt(2*p.D*p.bake)/p.dx);
 }
 function section(a,p,m){
  const slices=[],base=blur(a,p.blur/p.dx);
  for(let j=0;j<=8;j++){
   const z=j/8,depth=p.thickness*z,shrink=p.taper*z/p.dx;
   const b=shift(base,p.bow*Math.sin(Math.PI*z)/p.dx);
   const v=array((x,y)=>Math.min(sample(b,x-shrink,y),sample(b,x+shrink,y),sample(b,x,y-shrink),sample(b,x,y+shrink)));
   const binary=bits(v,p.level),edges=crossings(line(v,p.probe),p.level);
   slices.push({depth,cd:width(edges)*p.dx,left:edges.length?edges[0]*p.dx:null,area:mean(binary)*N*N*p.dx*p.dx,
    bridges:topology(bits(a),binary).bridges,field:v});
  }
  return slices;
 }
 function forward(a,p,g,m){
  if(g===4){
   const slices=section(a,p,m);
   return {field:slices[8].field,slices};
  }
  const base=exposure(a,p,g,m);
  if(g!==2)return {field:base.map(v=>v*p.dose)};
  const thick=p.thickness*Math.exp(-p.shrink*p.seconds);
  const standing=p.reflect*Math.cos(4*Math.PI*thick/p.lambda);
  const soluble=base.map(v=>clamp((m===4?1-v:v)*(1+standing)));
  const height=soluble.map(v=>Math.max(0,thick-p.seconds*p.rate*v**p.gamma));
  const field=height.map(h=>m===4?h/p.thickness:1-h/p.thickness);
  return {field,soluble,height,thick,acid:base};
 }
 function evalAt(a,t,target){
  const binary=bits(a,t),top=topology(target,binary);
  let miss=0;
  for(let i=0;i<a.length;i++)miss+=Math.abs(target[i]-binary[i]);
  return {binary,top,error:100*miss/a.length};
 }
 function stats(a,t,y){
  const e=crossings(line(a,y),t),w=width(e),c=e.length?(e[0]+(e[1]??e[0]))/2:null;
  return {e,w,c,gap:e.length>=3?e[2]-e[1]:null};
 }
 // Estimate the radius of a 90° re-entrant corner from the diagonal setback.
 function cornerRadius(a,t){
  const u=crossings(Array.from({length:25},(_,j)=>sample(a,27.5+j*.25,31.5-j*.25)),t);
  return u.length?Math.max(0,(u[0]-.5)*.25)/(1-1/Math.sqrt(2)):null;
 }
 function metric(p,g,m,s,base,field,window){
  const d=p.dx,y=p.probe,ref=stats(base,.5,y),obs=stats(field,p.level,y);
  const row=line(field,y),max=Math.max(...row),min=Math.min(...row),cd=obs.w*d;
  const contourWidth=(q)=>width(crossings(row,q))*d;
  const edgeRange=()=>{
   if(max-min<1e-10)return null;
   const a=contourWidth(min+.1*(max-min)),b=contourWidth(min+.9*(max-min));
   return a&&b?Math.abs(a-b)/2:null;
  };
  const first=(e,i)=>e[i]??null;
  const diff=(a,b)=>a==null||b==null?null:(a-b)*d;
  if(g===0){
   const vertical=stats(array((x,y)=>field[x*N+y]),p.level,30);
   const gaps=obs.e.slice(2).filter((_,j)=>j%2===0).map((x,j)=>x-obs.e[2*j+1]);
   const radius=cornerRadius(field,p.level);
   return [diff(first(obs.e,2),first(obs.e,0)),cd,
    radius==null?null:radius*d,diff(ref.e[1],obs.e[1]),cd,gaps.length?Math.min(...gaps)*d:null,
    diff(obs.e[0],ref.e[0]),obs.gap==null?null:obs.gap*d,obs.c==null?null:obs.c*d,
    diff(stats(array((x,y)=>field[x*N+y]),p.level,34).c,vertical.c)][m];
  }
  if(g===1){
   const slope=Math.max(...row.slice(1).map((v,i)=>Math.abs(v-row[i])/d));
   const other=stats(array((x,y)=>field[x*N+y]),p.level,32);
   return [edgeRange(),(max-min)/(max+min||1),window.focusWidth,window.doseWidth,slope,
    obs.w&&other.w?obs.w/other.w:null,min,diff(obs.c,ref.c),edgeRange(),min][m];
  }
  if(g===2){
   const bend=p.capillary*(mean(s.height)/Math.max(d,ref.w*d))**3;
   return [s.thick,Math.exp(-p.shrink*p.seconds),p.reflect*2,mean(s.soluble),mean(s.acid),mean(s.acid),
    Math.sqrt(2*p.D*p.bake),mean(s.height),bend,100*s.height.filter(v=>v>0&&2*bend>=(ref.gap??ref.w)*d).length/s.height.length][m];
  }
  if(g===3){
   const rows=Array.from({length:N},(_,j)=>mean(line(field,j)));
   const impulse=blur(array((x,y)=>+(x===32&&y===32)),(m===0?p.tail:p.blur)/d);
   const spot=line(impulse,32);
   const fwhm=width(crossings(spot,Math.max(...spot)/2))*d;
   const cutLine=Array.from({length:N},(_,j)=>field[18+j*N]);
   const cutEdges=crossings(cutLine,p.level);
   const margin=cutEdges.length>=4?Math.min(cutEdges[1]-cutEdges[0],cutEdges[3]-cutEdges[2])*d:null;
   const pitch=obs.e.slice(2).map((x,i)=>x-obs.e[i]);
   const lost=topology(base,bits(field,p.level)).lost;
   return [p.tail,span(rows.slice(16,48)),fwhm,cd,min*p.thickness,
    lost/Math.max(1,components(base).count),p.split,span(pitch)*d,
    pitch.length>1?Math.abs(pitch[0]-pitch[1])*d:null,margin][m];
  }
  const top=s.slices[0],bottom=s.slices[8],mid=s.slices[4];
  const heights=new Float64Array(base.length);
  for(let j=0;j<base.length;j++)for(const slice of s.slices){
   if(slice.field[j]<p.level)break;
   heights[j]=slice.depth;
  }
  const fin=Array.from(heights).filter((_,j)=>base[j]);
  const viaCount=components(base).count;
  return [ref.w*d-cd,Math.atan2(p.thickness,(top.cd-cd)/2)*180/Math.PI,diff(obs.e[0],ref.e[0]),
   span(fin),Math.max(0,p.thickness-p.rate*p.seconds),bottom.area,
   (top.cd-cd)/(2*p.thickness),bottom.bridges/Math.max(1,viaCount),
   [top,mid,bottom].every(v=>v.left!=null)?mid.left-(top.left+bottom.left)/2:null,diff(obs.e[0],ref.e[0])][m];
 }
 function processWindow(mask,target,p,g,m){
  const rows=[],tests=[];
  const optical=g===1;
  for(let j=-2;j<=2;j++){
   const x=optical?p.focus+j*p.dx*2:p.blur===0?(j+2)*.35*p.dx:p.blur+j*Math.min(.35*p.dx,p.blur/2);
   const trial=forward(mask,{...p,focus:optical?x:p.focus,blur:optical?p.blur:x},g,m);
   for(let k=-3;k<=3;k++){
    const gain=1+.1*k,t=p.level/gain;
    const {top,error}=evalAt(trial.field,t,target);
    const ok=error<=p.tolerance&&!Object.values(top).some(Boolean);
    tests.push(+ok);rows.push({x,gain,error,ok});
   }
  }
  const regions=components(tests,7);
  rows.forEach((v,i)=>v.region=regions.labels[i]);
  // Do not span gaps between process islands when reporting the nominal window.
  function widthAtCentre(samples,axis){
   let l=samples.length>>1,r=l;
   if(!samples[l].ok)return 0;
   while(samples[l-1]?.ok)l--;
   while(samples[r+1]?.ok)r++;
   return samples[r][axis]-samples[l][axis];
  }
  return {rows,regions:regions.count,focusWidth:widthAtCentre(rows.filter(v=>v.gain===1),'x'),
   doseWidth:100*widthAtCentre(rows.slice(14,21),'gain')};
 }
 function run(g,p){
  const m=+p.mode;
  check(p.layer.length>0&&p.layer.length<128);
  check(Number.isInteger(m)&&m>=0&&m<10&&[p.col,p.row,p.probe,p.seed].every(Number.isInteger));
  const paths=offset(sources(p,g,m),0);
  const raw=raster(paths);
  check(mean(raw)>0&&mean(raw)<1,'Нет границы в поле 64×64|No boundary in 64×64 field|64×64 视场内无边界');
  const actual=offset(paths,p.bias/p.dx,m===2&&g===0);
  const adjusted=g===0&&p.rule>0?offset(offset(actual,-p.rule/(2*p.dx)),p.rule/(2*p.dx)):actual;
  const polarity=a=>p.polarity==='dark'?invert(a):a;
  const target=polarity(raw),input=polarity(raster(adjusted));
  const point=p.mark?locate(p,JSON.parse(p.mark)):[p.x,p.probe+.5];
  const e=nearEdge(paths,...point);
  const transmission=p.background==='attenuated'?.06:p.background==='custom'?p.transmission:0;
  const masked=noise(input,p.noise,p.seed);
  if(g===1)p={...p,leak:Math.sqrt(transmission)};
  else if(transmission)for(let i=0;i<masked.length;i++)masked[i]+=transmission*(1-masked[i]);
  const process=a=>shift(a,p.dxShift/p.dx,p.dyShift/p.dx);
  const before=forward(process(masked),p,g,m);
  const corrected=correct(masked,e,p.opc/p.dx);
  const after=p.opc?forward(process(corrected),p,g,m):before;
  const pre=evalAt(before.field,p.level,target),post=evalAt(after.field,p.level,target);
  const window=processWindow(process(corrected),target,p,g,m);
  const prior=profile(before.field,e),now=profile(after.field,e);
  const epe=a=>{const x=edgeShift(a,p.level);return x==null?null:x*p.dx};
  const sensitivity=h=>{
   const value=x=>{
    const moved=shift(corrected,p.dxShift/p.dx+e.nx*x,p.dyShift/p.dx+e.ny*x);
    return epe(profile(forward(moved,p,g,m).field,e));
   };
   const u=value(h),v=value(-h);
   return u==null||v==null?null:(u-v)/(2*h*p.dx);
  };
  const rows=now.map((value,i)=>({nm:(i-32)*p.dx/4,before:prior[i],after:value,level:p.level}));
  const marks=[];
  for(let i=0;i<target.length;i++)if(target[i]!==post.binary[i])marks.push(mark(p,i%N+.5,(i>>6)+.5));
  const rings=contours(post.binary).map(r=>r.map(([x,y])=>[x*p.dx,y*p.dx]));
  const unit='nm',layer=p.layout==='layout'?maskState.layer:p.layer;
  const relief={background:p.background,polarity:p.polarity,format:'VLSI-relief/1',unit,layers:[{layer,rings}],dx:p.dx,die:[p.col,p.row]};
  if(after.height)relief.height=Array.from(after.height);
  if(g===4)relief.depth=Array.from(array((x,y,i)=>{
   let z=0;
   for(const slice of after.slices){
    if(slice.field[i]<p.level)break;
    z=slice.depth;
   }
   return z;
  }));
  if(after.slices)relief.slices=after.slices.map(v=>({depth:v.depth,rings:contours(bits(v.field,p.level)).map(r=>r.map(([x,y])=>[x*p.dx,y*p.dx]))}));
  return {rows,window,marks,relief,point,edge:e,mark:mark(p,e.x,e.y),target:Array.from(target),field:Array.from(after.field),
   output:Array.from(post.binary),top:post.top,preError:pre.error,error:post.error,preEpe:epe(prior),epe:epe(now),
   slope:sensitivity(.1),fine:sensitivity(.05),metric:metric(p,g,m,after,target,after.field,window),
   slices:after.slices?.map(({field,...v})=>v),thick:after.thick};
 }
 return {run,forward,profile,edgeShift,correct,alt,nearEdge,section,processWindow};
})();
