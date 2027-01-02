'use strict';
const pulsesSheet={
 name:'pulses',implant:true,title:'Серия имплантаций|Implant sequence|多次注入',
 hint:'Строка импульса B, C или Ge — вид, кэВ, вес B или доза C/Ge (см⁻²), K, длительность и пауза (с). Ge задаёт предварительную аморфизацию, HTII включает релаксацию по Аррениусу. B — смесь гауссиан SI и AM по сетке IMPPAR. Для C и Ge учебные пробеги. Подбор минимизирует коэффициент вариации B на [a,b].|Pulse rows B, C or Ge — species, keV, B weight or C/Ge dose (cm⁻²), K, pulse and pause (s). Ge preamorphization, HTII enables Arrhenius recovery. B mixes SI and AM Gaussians from IMPPAR grid. Illustrative C and Ge ranges. Optimize B coefficient of variation on [a,b].|每行输入 B、C 或 Ge、keV、B 权重或 C/Ge 剂量 (cm⁻²)、K、脉冲和间隔 (s)。Ge 预非晶化，HTII 启用阿伦尼乌斯恢复。B 用 IMPPAR 的 SI 和 AM 高斯混合。C 和 Ge 为教学射程。在 [a,b] 优化 B 变异系数。',
 fields:[['total','ΣD (B), cm⁻²',1e15,1,1e21],['a','a, µm',.08,0,7],['b','b, µm',.325,.01,7],['ht','HTII',[['on','ON'],['off','OFF']]],
 ['Ea','Eₐ, eV',1.2,.01,8],['nu','ν, s⁻¹',1e6,1e-4,1e14],['tune','B',[['opt','Подобрать дозы|Optimize doses|优化剂量'],['raw','Исходные веса|Input weights|输入权重']]],
 ['recipe','Ion  E  w/D  T  t  Δt','Ge 80 4e14 450 3 1\nB 20 1 550 2 5\nC 50 1e14 600 3 2\nB 50 1 700 4 10\nB 100 1 750 2 1']],
 run({total,a,b,ht,Ea,nu,tune,recipe}){
   labCheck(b>a+.005);
   let disorder=0;
   const pulses=recipe.split(/\r?\n/).map(line=>{
     const [ion,...fields]=line.trim().split(/\s+/),[E,w,T,t,pause]=fields.map(Number);
     labCheck(['B','C','Ge'].includes(ion)&&fields.length===5&&E>=1&&E<=5000&&w>=0&&w<=1e21&&T>=100&&T<=1700&&t>0&&t<=1e6&&pause>=0&&pause<=1e7);
     const decay=ht==='on'?nu*Math.exp(-Ea/(8.617333262e-5*T)):0;
     const growth=ion==='Ge'?w/5e14/t:0,rate=growth+decay;
     const state=time=>rate?disorder*Math.exp(-rate*time)+growth/rate*(-Math.expm1(-rate*time)):disorder;
     const am=state(t/2),end=state(t);
     disorder=end*Math.exp(-decay*pause);
     const v=ion==='B'?rangeAt(legacyReference('impGrid').B,E):null;
     const R=v?v[4]:(ion==='Ge'?.00055:.002)*E;
     const components=v?[[R,v[5],1-am],[v[8],v[9],am]]:[[R,.3*R,1]];
     return {ion,E,w,T,t,pause,am,end,after:disorder,components};
   });
   const B=pulses.filter(q=>q.ion==='B'),weight=B.reduce((s,q)=>s+q.w,0);
   labCheck(weight>0&&pulses.length<=16&&B.length<=6);
   const shape=(p,x)=>p.components.reduce((s,[r,d,w])=>s+w*Math.exp(-.5*((x-r)/d)**2)/(d*Math.sqrt(2*Math.PI)*tiltCDF(r/d)),0);
   const N=151;
   for(const p of B){
     p.sample=Array.from({length:N},(_,i)=>shape(p,a+(b-a)*i/(N-1)));
     p.avg=p.sample.reduce((s,v)=>s+v)/N;labCheck(p.avg>1e-12);
     p.normal=p.sample.map(v=>v/p.avg);p.initial=p.w/weight;
   }
   const dot=(x,y)=>x.reduce((s,v,i)=>s+v*y[i],0);
   const normalization=B.reduce((s,p)=>s+p.initial*p.avg,0);
   for(const p of B)p.share=p.initial*p.avg/normalization;
   const err=B[0].normal.map((_,i)=>B.reduce((s,p)=>s+p.normal[i]*p.share,0)-1);
   const before=Math.sqrt(dot(err,err)/N);
   // Pairwise coordinate minimization on the simplex of plateau contributions.
   if(tune==='opt')for(let iter=0;iter<150;iter++){
     let changed=0;
     for(let i=0;i<B.length;i++)for(let j=0;j<i;j++){
       const p=B[i],q=B[j],v=p.normal.map((m,k)=>m-q.normal[k]),den=dot(v,v);
       if(den<1e-18)continue;
       const step=Math.max(-p.share,Math.min(q.share,-dot(v,err)/den));
       p.share+=step;q.share-=step;
       for(let k=0;k<N;k++)err[k]+=step*v[k];
       changed=Math.max(changed,Math.abs(step));
     }
     if(changed<1e-11)break;
   }
   const sum=B.reduce((s,p)=>s+p.share/p.avg,0),cv=Math.sqrt(dot(err,err)/N);
   for(const p of pulses)p.dose=p.ion==='B'?total*p.share/p.avg/sum:p.w;
   const rows=Array.from({length:601},(_,i)=>{
     const x=b*1.5*i/600,row={x,B:0,C:0,Ge:0,initial:0};
     pulses.forEach((p,j)=>{
       const f=shape(p,x)*1e4;
       row['C'+(j+1)]=p.dose*f;row[p.ion]+=p.dose*f;
       if(p.ion==='B')row.initial+=total*p.initial*f;
     });return row;
   });
   return {rows,pulses,before,cv,mean:total*1e4/sum};
 },
 view(r){
   return labMetrics({'CV₀, %':100*r.before,'CV, %':100*r.cv,'⟨B⟩, cm⁻³':r.mean})+
   labPlot(r.rows,'x',[['initial','B₀'],['B','B'],['Ge','Ge'],['C','C']],'z, µm','C, cm⁻³')+
   labPlot(r.rows,'x',r.pulses.flatMap((p,i)=>p.ion==='B'?[['C'+(i+1),'B #'+(i+1)]]:[]),'z, µm','B, cm⁻³')+
   r.pulses.map((p,i)=>labMetrics({['#'+(i+1)]:p.ion,'keV':p.E,'T, K':p.T,'D, cm⁻²':p.dose,'A(t/2)':p.am,'A(t)':p.end,'A(t+Δt)':p.after})).join('');
 }
};
