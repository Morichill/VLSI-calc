'use strict';
function nqOpticalTransfer(list,draw){
 // Transfer of forward/backward amplitudes, rescaled by exp(iδ) per film.
 let f=ncOne,b=ncZero,scale=ncOne;
 const load=[];
 for(let i=list.length-2;i>=0;i--){
  const l=list[i],r=list[i+1],p=ncPhase(r.q,r.d),u=ncDiv(r.y,l.y);
  const plus=ncScale(ncPlus(ncOne,u),.5),minus=ncScale(ncMinus(ncOne,u),.5);
  const g=ncMul(b,ncMul(p,p));
  [f,b]=[ncPlus(ncMul(plus,f),ncMul(minus,g)),ncPlus(ncMul(minus,f),ncMul(plus,g))];
  scale=ncMul(scale,p);load[i]=ncDiv(b,f);
 }
 const amp=ncDiv(b,f),R=ncAbs(amp),T=ncAbs(ncDiv(scale,f))*list.at(-1).y[0]/list[0].y[0];
 let F=ncOne,x=0,A=0;
 const field=[];
 for(let i=1;i<list.length-1;i++){
  const {y,q,d}=list[i],p=ncPhase(q,d),tail=ncMul(load[i],p);
  F=ncDiv(ncMul(F,ncPlus(ncOne,load[i-1])),ncPlus(ncOne,ncMul(tail,p)));
  const evaluate=z=>{
   const a=ncMul(F,ncPhase(q,z)),b=ncMul(F,ncMul(tail,ncPhase(q,d-z)));
   const E=ncPlus(a,b),H=ncMul(y,ncMinus(a,b));
   return {x:x+z,I:ncAbs(E),flux:nqDot(E,H)/list[0].y[0]};
  };
  A+=evaluate(0).flux-evaluate(d).flux;
  if(typeof draw==='function')draw(i-1,evaluate);
  else if(draw)for(let j=0;j<=40;j++)field.push(evaluate(d*j/40));
  F=ncMul(F,p);x+=d;
 }
 return {R,T,A,amp,field};
}
function nqOptics(layers,wave,angle,ns,pol,back=false,profile=false,averagedLayer=null){
 const s=Math.sin(angle*Math.PI/180),stack=[[0,1,0],...layers,[0,ns,0]];
 const media=stack.map(([d,n,k])=>{
  const e=[n*n-k*k,2*n*k],u=e[0]-s*s,H=Math.hypot(u,e[1]);
  const re=Math.sqrt(Math.max(0,(H+u)/2)),z=[re,re?n*k/re:Math.sqrt(H)];
  const y=pol==='s'?z:ncDiv(e,z);
  return {d,y,q:ncScale(z,2*Math.PI/wave)};
 });
 if(averagedLayer!==null){
  // The lossless spacer joins two coherent stacks without retaining its phase.
  const index=averagedLayer+1,spacer={...media[index],d:0};
  const left=[...media.slice(0,index),spacer],right=[spacer,...media.slice(index+1)];
  const front=nqOpticalTransfer(left,false),reverse=nqOpticalTransfer(left.slice().reverse(),false);
  const tail=nqOpticalTransfer(right,false),circulating=front.T/(1-reverse.R*tail.R);
  return {R:front.R+circulating*tail.R*reverse.T,T:circulating*tail.T,
   A:front.A+circulating*(tail.A+tail.R*reverse.A)};
 }
 const result=nqOpticalTransfer(media,profile);
 if(back){
  const reverse=nqOpticalTransfer(media.slice().reverse(),false),a=media[0].y,b=media.at(-1).y;
  const rb=ncAbs(ncDiv(ncMinus(b,a),ncPlus(b,a))),pass=result.T/(1-reverse.R*rb);
  result.R+=pass*rb*reverse.T;result.A+=pass*rb*reverse.A;result.T=pass*(1-rb);
 }
 return result;
}
function nqEllipsometry(s,p){
 const rho=ncAbs(s)>1e-24?ncScale(ncDiv(p,s),-1):null;
 return {Psi:rho?Math.atan(Math.sqrt(ncAbs(rho)))*180/Math.PI:null,
  Delta:rho?(Math.atan2(rho[1],rho[0])*180/Math.PI+360)%360:null};
}
nanoLab({name:'filmLight',title:'Тонкие плёнки|Thin-film optics|薄膜光学',
 hint:'Сверху воздух. Каждая строка стека — d (нм), n, k. Пара 0 0 берёт n,k из таблицы λ,n,k без экстраполяции. Подложка прозрачна. Ψ, Δ и поле относятся к первому проходу. Подбор толщины дополнительного слоя nAR на λ₀ для неполяризованного света.|Air incidence. Each film row is d (nm), n, k. Use 0 0 for tabulated λ,n,k without extrapolation. Transparent substrate. Ψ, Δ and field refer to first pass. Extra top coating nAR optimized at λ₀ for unpolarized light.|空气入射。各层输入 d (nm)、n、k。0 0 表示插值表 λ,n,k，不外推。透明衬底。Ψ、Δ 和场对应首次入射。在 λ₀ 优化非偏振光减反层 nAR 厚度。',
 fields:[['layers','d, n, k','95 1.45 0\n50 0 0'],['data','λ, n, k','400 2.2 .05\n550 2 .02\n800 1.9 .01'],['ns','ns',1.52,1,5],['w','λ₀, nm',550,100,4000],['angle','θ, °',35,0,85],['pol','s / p',[['s','s'],['p','p']]],['mode','Подложка|Substrate|衬底',[['bulk','∞'],['back','Некогерентная|Incoherent|非相干']]],['ar','nAR',1.38,1,4]],file:'data',
 run({layers,data,ns,w,angle,pol,mode,ar}){
  const a=labNumericLines(data,3),films=labNumericLines(layers,3),back=mode==='back';
  labCheck(a.length>=2&&a.length<=3000&&a[0][0]<=w&&a.at(-1)[0]>=w&&a.every(([l,n,k],i)=>l>0&&n>=1&&k>=0&&(!i||l>a[i-1][0])));
  labCheck(films.length&&films.length<=24&&films.every(([d,n,k])=>d>0&&k>=0&&(n>=1||n===0&&k===0)));
  const stack=l=>films.map(([d,n,k])=>n?[d,n,k]:[d,trInterpolate(a,l,1),trInterpolate(a,l,2)]);
  function spectrum(l){
   const s=nqOptics(stack(l),l,angle,ns,'s',back),p=nqOptics(stack(l),l,angle,ns,'p',back);
   const {R,T,A}=pol==='s'?s:p;
   return {l,Rs:s.R,Rp:p.R,R,T,A,error:R+T+A-1,...nqEllipsometry(s.amp,p.amp)};
  }
  const rows=trGrid(161,i=>spectrum(a[0][0]+(a.at(-1)[0]-a[0][0])*i/160));
  const front=stack(w),field=nqOptics(front,w,angle,ns,pol,back,true).field;
  const scan=trGrid(151,i=>{
   const d=w*i/(300*Math.sqrt(ar*ar-Math.sin(angle*Math.PI/180)**2));
   return {d,R:depMean(['s','p'].map(p=>nqOptics([[d,ar,0],...front],w,angle,ns,p,back).R))};
  });
  const best=scan.reduce((p,v)=>v.R<p.R?v:p);
  return {rows,point:spectrum(w),field,scan,best};
 },
 view(r){const v=r.point;return labMetrics({R:v.R,T:v.T,A:v.A,'Σ−1':v.error,'Ψ, °':v.Psi,'Δ, °':v.Delta,'d AR, nm':r.best.d,'R min':r.best.R})+
 depCurve(r.rows,'l',['Rs','Rp','T','A'],'nm','1',v.l)+depCurve(r.field,'x',['I','flux'],'nm','1')+depCurve(r.scan,'d',['R'],'d, nm','R',r.best.d)}
});
