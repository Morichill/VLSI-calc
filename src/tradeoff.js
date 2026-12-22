'use strict';
function rsRank(pool){
 function compare(a,b){
  if(a.violation!==b.violation)return a.violation<b.violation?-1:1;
  const x=a.scores,y=b.scores;
  const lower=x[0]<y[0]||x[1]<y[1]||x[2]<y[2];
  const higher=x[0]>y[0]||x[1]>y[1]||x[2]>y[2];
  return lower===higher?0:lower?-1:1;
 }
 // One bit per ordered pair. Preserve ascending successor order for tied fronts.
 const n=pool.length,stride=Math.ceil(n/32);
 const next=new Uint32Array(n*stride),counts=new Uint16Array(n);
 function edge(i,j){
  next[i*stride+(j>>>5)]|=1<<(j&31);
  counts[j]++;
 }
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
  const order=compare(pool[i],pool[j]);
  if(order<0)edge(i,j);
  else if(order>0)edge(j,i);
 }
 let front=pool.map((_,i)=>i).filter(i=>!counts[i]),rank=0;
 while(front.length){
  rank++;
  const following=[];
  for(const i of front){
   Object.assign(pool[i],{rank,crowd:0});
   for(let k=0;k<stride;k++){
    let bits=next[i*stride+k];
    while(bits){
     const j=k*32+31-Math.clz32(bits&-bits);
     if(!--counts[j])following.push(j);
     bits&=bits-1;
    }
   }
  }
  for(let k=0;k<3;k++){
   const score=i=>pool[i].scores[k];front.sort((a,b)=>score(a)-score(b));
   const d=score(front.at(-1))-score(front[0]);if(!d)continue;
   front.forEach((i,j)=>pool[i].crowd+=!j||j===front.length-1?1e9:(score(front[j+1])-score(front[j-1]))/d);
  }
  front=following;
 }
 return pool.sort((a,b)=>a.rank-b.rank||b.crowd-a.crowd);
}
const rsGoals=[['min','min'],['max','max'],['range','Интервал|Range|范围']];
researchLab({name:'tradeoff',title:'Фронт Парето|Pareto front|帕累托前沿',
 hint:'Учебная оценка P в Si, постоянная подвижность и гауссов профиль. Проверьте экспорт в ICECREM. Диапазоны задаются для Xj, R□ и бюджета, в этом порядке.|Screening model for P in Si with constant mobility and Gaussian profile. Verify export in ICECREM. Set intervals for Xj, R□ and budget in order.|硅中磷，高斯分布和恒定迁移率。请用 ICECREM 验证导出文件。按结深、方阻、预算顺序设置区间。',
 fields:[['j','Xj, µm',[rsGoals[1],rsGoals[0],rsGoals[2]]],['r','R□, Ω',rsGoals],['b','B, K min',rsGoals],
 ['ranges','min max','0.3 0.5\n50 300\n10000 40000'],['thermal','B max, K min',50000,1,1e6],['maxT','T max, °C',1080,850,1100],
 ['floor','Xj min, µm',.1,0,10],['ceil','R□ max, Ω',1000,1,1e6],['choice','№',1,1,120],
 ['size','N',48,8,120],['gen','Поколения|Generations|代数',15,1,80],rsSeed],
 background(p,run){
  if(p.size*p.size*p.gen<=60000)return;
  return [rsRank,labCheck,labNumericLines,rsRandom].join('\n')+
   `\nconst rsNormal=${rsNormal},trGrid=${trGrid},trKB=${trKB},phQ=${phQ};
   const study={${run}};
   onmessage=({data})=>{
     try{postMessage({result:study.run(data)})}
     catch(e){postMessage({error:e.message})}
   };`;
 },
 run({j,r,b,ranges,thermal,maxT,floor,ceil,choice,size,gen,seed}){
  const limits=labNumericLines(ranges,2),rand=rsRandom(seed);
  labCheck(limits.length===3&&limits.every(([l,h])=>h>l)&&[size,gen,choice].every(Number.isInteger));
  function sample(g){
   const T=850+250*g[0],t=5+55*g[1],Q=10**(13+2*g[2]),B=(T+273.15)*t;
   const D=3.85*Math.exp(-3.66/(trKB*(T+273.15))),L=Math.sqrt(.04**2+4*D*t*60*1e8);
   const Xj=.08+L*Math.sqrt(Math.log(2e4*Q/(Math.sqrt(Math.PI)*L*1e15))),Rs=1/(phQ*150*Q);
   const scores=[Xj,Rs,B].map((v,k)=>{
    const [l,h]=limits[k],goal=[j,r,b][k];
    return (goal==='min'?v-l:goal==='max'?h-v:Math.max(0,v-h,l-v))/(h-l);
   });
   const violation=Math.max(0,B/thermal-1)+Math.max(0,T/maxT-1);
   return {g,T,t,Q,Xj,Rs,B,scores,violation};
  }
  let pool=rsRank(trGrid(size,()=>sample([rand(),rand(),rand()]))),violations=[];
  const pick=()=>pool[Math.min(Math.floor(rand()*size),Math.floor(rand()*size))].g;
  for(let i=0;i<gen;i++){
   const offspring=trGrid(size,()=>{
    const a=pick(),c=pick();
    return sample(a.map((u,k)=>{
     const alpha=1.4*rand()-.2;
     return Math.max(0,Math.min(1,alpha*u+(1-alpha)*c[k]+(rand()<1/3?.1*rsNormal(rand):0)));
    }));
   });
   for(const {B,T} of pool)if((B>thermal||T>maxT)&&violations.length<30)violations.push({T,B,excessT:Math.max(0,T-maxT),excessB:Math.max(0,B-thermal)});
   pool=rsRank(pool.concat(offspring)).slice(0,size);
  }
  const rows=pool.map(({g,scores,crowd,...v})=>({...v,f1:scores[0],f2:scores[1],f3:scores[2],eligible:v.rank===1&&!v.violation&&v.Xj>=floor&&v.Rs<=ceil})).sort((a,b)=>a.Xj-b.Xj);
  let n=0;for(const v of rows)v.id=v.eligible?++n:null;
  const best=rows.find(v=>v.id===choice);
  const route=best?'GRID DXSI=.02 XMAX=5\nSUBSTR ELEM=B CONC=1e15\nIMPLANT ELEM=P ENERGY=60 DOSE='+best.Q+'\nOXIDIZE TEMP='+best.T+' TIME='+best.t+'\nPLOT':null;
  return {rows,violations,n,route};
 },
 setup({result}){rsButton('tradeRoute','ICECREM ↓',()=>{if(!$('sheetJSON').disabled&&result().route)download('pareto.ice',result().route)})},
 view(r){
  $('tradeRoute').disabled=!r.route;
  const x=r.rows.map(v=>v.Xj),y=r.rows.map(v=>v.Rs),z=(v,a)=>(v-Math.min(...a))/(Math.max(...a)-Math.min(...a)||1);
  return labMetrics({N:r.n,'№':r.route?r.input.choice:'—'})+dvSvg(dvLabel(360,210,'Xj, µm →')+dvLabel(50,20,'R□ ↑')+
   r.rows.map(v=>dvBox(60+600*z(v.Xj,x),178-144*z(v.Rs,y),8,8,v.id===r.input.choice?'#da451b':v.eligible?'#00796f':'#93a5b8')).join(''),225)+
   (r.route?'<pre>'+esc(r.route)+'</pre>':labText('Нет варианта с таким номером|No matching selection|没有符合条件的方案'))+rsTable(r.rows,120)+rsTable(r.violations);
 }
});
