'use strict';
researchLab({name:'sensitivityLab',title:'Чувствительность|Sensitivity|灵敏度',
 hint:'Независимые равномерные входы ±w. Для зависимых показаны только частные производные. Диффузия задаётся дозой Q и длиной L в мкм.|Independent uniform inputs ±w. Dependent mode only reports partial derivatives. Diffusion uses dose Q and length L in µm.|均匀独立输入 ±w。相关输入仅计算偏导数。扩散参数为剂量 Q 和长度 L (µm)。',
 fields:[['model','Y₁, Y₂',[['test','2A+5B, AB'],['diff','C(0), C(x)']]],
 ['A','A / Q (cm⁻²)',1,1e-12,1e25],['B','B / L (µm)',1,1e-9,1e15],['x','x, µm',1,0,1e4],
 ['h','h, %',1,.00001,30],['w','w, %',30,.1,95],['diff','Δ',[['central','±h'],['forward','+h']]],
 ['dep','Входы|Inputs|输入',[['no','Независимы|Independent|独立'],['yes','Зависимы|Dependent|相关']]],
 ['n','N',8192,128,65536],rsSeed],
 run({model,A,B,x,h,w,diff,dep,n,seed}){
  labCheck(Number.isInteger(n));
  const rng=rsRandom(seed),base=[A,B],response=([a,b])=>model==='test'?[2*a+5*b,a*b]:[0,x].map(z=>2e4*a/Math.sqrt(Math.PI)/b*Math.exp(-((z/b)**2)));
  const y=response(base),rows=[];
  for(const j of [0,1])for(const k of [0,1]){
   const f=d=>response(base.map((v,i)=>i===k?v*(1+d):v))[j];
   const derivative=d=>diff==='central'?(f(d)-f(-d))/(2*d*base[k]):(f(d)-y[j])/(d*base[k]);
   const D=derivative(h/200),coarse=derivative(h/100);
   rows.push({Y:j+1,key:'AB'[k],coarse,D,drift:Math.abs(D-coarse),relative:y[j]?D*base[k]/y[j]:null,
     minus:f(-w/100)-y[j],plus:f(w/100)-y[j],Morris:null,S1:null,ST:null});
  }
  if(dep==='no'){
   const uniform=u=>response(u.map((z,k)=>base[k]*(1+(2*z-1)*w/100)));
   const m=rows.map(()=>0),first=m.slice(),total=m.slice(),sum=[0,0],sq=[0,0];
   for(let i=0;i<n;i++){
    const a=[rng(),rng()],b=[rng(),rng()],ya=uniform(a),yb=uniform(b);
    for(let j=0;j<2;j++){const d=ya[j]-y[j];sum[j]+=d;sq[j]+=d*d}
    for(let k=0;k<2;k++){
     const z=uniform(a.map((v,l)=>l===k?b[l]:v));
     for(let j=0;j<2;j++){
      first[2*j+k]+=(yb[j]-z[j])**2;total[2*j+k]+=(ya[j]-z[j])**2;
     }
    }
    // Six levels, random starting corner and factor order, Δ=3/5.
    const step=[0,1].map(()=>rng()<.5?-.6:.6);
    const u=step.map(d=>Math.floor(rng()*3)/5+(d<0?.6:0));
    for(const k of rsShuffle([0,1],rng)){
     const before=uniform(u);u[k]+=step[k];const after=uniform(u);
     for(let j=0;j<2;j++)m[2*j+k]+=Math.abs(after[j]-before[j])/.6;
    }
   }
   rows.forEach((r,i)=>{
    const j=r.Y-1,V=sq[j]-sum[j]**2/n;r.Morris=m[i]/n;
    if(V>0){r.S1=1-first[i]/(2*V);r.ST=total[i]/(2*V)}
   });
  }
  return {y,rows,dependent:dep==='yes'};
 },
 view(r){
  const grid=r.rows.map(v=>v.relative??0),list=r.rows.filter(v=>v.Y===1).sort((u,v)=>Math.abs(v.plus-v.minus)-Math.abs(u.plus-u.minus));
  const scale=270/Math.max(1e-300,...list.flatMap(v=>[Math.abs(v.plus),Math.abs(v.minus)]));
  return (r.dependent?labText('Зависимые входы. Индексы отключены.|Dependent inputs. Indices disabled.|相关输入，指数已禁用。'):'')+
   labMetrics({Y1:r.y[0],Y2:r.y[1]})+lithoMap(grid,2,2,'∂lnY / ∂lnX · A B → Y₁ Y₂ ↓')+
   dvSvg(dvLabel(360,20,'ΔY₁, −w / +w')+dvLine(360,30,360,160)+list.map((v,i)=>dvLabel(35,60+i*60,v.key)+
    [v.minus,v.plus].map((x,j)=>dvBox(360+Math.min(0,x*scale),38+i*60+j*19,Math.abs(x*scale),18,labColors[j])).join('')).join(''))+rsTable(r.rows);
 }
});
