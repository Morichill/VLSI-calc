'use strict';
const variableDSheet={
 name:'variableD',transport:true,title:'D(C)|D(C)|D(C)',
 hint:'Диффузионная пара с начальной ступенью при x=0. Крайние строки таблицы задают исходные концентрации. Нейтральный D интерполируется в логарифмах. Заряженные вклады масштабируются как n/nᵢ и (n/nᵢ)². Dₘ извлекается из профиля по Больцману — Матано. Чувствительность хвоста по изменению D на ±1 %.|Diffusion couple with initial step at x=0. Table endpoints set initial concentrations. Neutral D uses log-log interpolation. Charged contributions scale with n/nᵢ and its square. Dₘ from Boltzmann–Matano. Tail response to ±1% D.|初始阶跃在 x=0，表格两端为初始浓度。中性扩散系数双对数插值，带电项按 n/nᵢ 及其平方缩放。用玻尔兹曼–俣野法提取 Dₘ。尾部响应取 D±1%。',
 fields:[['t','t, s',600,1,1e5],['ni','nᵢ, cm⁻³',2e18,1e12,1e23],['B','β',.15,0,5],['G','γ',.02,0,1],['level','Cⱼ, cm⁻³',1e17,1,1e23],
 ['data','C (cm⁻³), D (cm²/s)','1e14 1e-14\n1e18 2e-14\n1e19 4e-14']],file:'data',
 run({t,ni,B,G,level,data}){
   const tab=labNumericLines(data,2);
   labCheck(tab.length>=2&&tab.length<=100&&tab.every(([c,d],i)=>c>0&&c<=1e24&&d>0&&d<=1&&(!i||c>tab[i-1][0])));
   const low=tab[0][0],high=tab.at(-1)[0];
   labCheck(level>low&&level<high);
   function parts(c){
     c=Math.min(high,Math.max(c,low));
     let j=1;while(j<tab.length-1&&c>tab[j][0])j++;
     const [a,d]=tab[j-1],[b,f]=tab[j],D0=d*(f/d)**(Math.log(c/a)/Math.log(b/a));
     const z=c/(2*ni),r=z+Math.hypot(z,1),D1=D0*B*r,D2=D0*G*r*r;
     return {D0,D1,D2,r,D:D0+D1+D2};
   }
   const ref=parts(low).D,peak=Math.max(...tab.map(([c])=>parts(c).D));
   labCheck(peak/ref<500,'Dmax / Dmin < 500');
   const n=240,h=16*Math.sqrt(t*peak)*1e4/n,x=trGrid(n,i=>(i+.5-n/2)*h),dt=t/160;
   function solve(factor,constant=false){
     let c=x.map(v=>v<0?high:low),iterations=0;
     const map=[];
     for(let s=1;s<=160;s++){
       let z=c;
       for(let j=0;j<40;j++){
         const d=z.map(v=>constant?ref:parts(v).D);
         const face=trGrid(n-1,i=>factor*1e8/h*2*d[i]*d[i+1]/(d[i]+d[i+1]));
         const next=trAdvance(c,h,dt,face);iterations++;
         const err=Math.max(...z.map((v,i)=>Math.abs(v-next[i])))/high;
         if(err<1e-8){c=next;break}
         labCheck(j<39,'D(C) · Picard');
         z=next;
       }
       if(s%8===0)map.push(c.map(v=>Math.log10(parts(v).D)));
     }
     return {c,map,iterations,xj:trJunction(x,c,level)};
   }
   const q=solve(1),base=solve(1,true),plus=solve(1.01),minus=solve(.99);
   const m=trSum(q.c.map(v=>(v-low)/(high-low)))*h-n*h/2;
   let integral=0;
   const rows=q.c.map((C,i)=>{
     if(i)integral+=((x[i]+x[i-1])/2-m)*(C-q.c[i-1]);
     const grad=i&&i<n-1?(q.c[i+1]-q.c[i-1])/(2*h):0;
     const DM=grad<0&&C>low+.01*(high-low)&&C<high-.01*(high-low)?-integral/(2*t*grad)*1e-8:null;
     const extra=parts(C),next=parts(q.c[i+1]??C).D;
     return {x:x[i],C,constant:base.c[i],...extra,DM,Dface:2*extra.D*next/(extra.D+next),rich:C>=ni,sensitivity:(plus.c[i]-minus.c[i])/(.02*C)};
   });
   return {rows,m,xj:q.xj,reference:base.xj,rich:trJunction(x,q.c,ni),iterations:q.iterations,map:q.map};
 },
 view(r){
   return labMetrics({'xⱼ, µm':r.xj,'xⱼ (const), µm':r.reference,'x(C=nᵢ), µm':r.rich,'xₘ, µm':r.m,'N (Picard)':r.iterations})+
   trProfile(r.rows,['C','constant'],'C, cm⁻³',r.xj)+trProfile(r.rows,['D','D0','D1','D2',['DM','Dₘ']],'D, cm²/s')+
   implantMap(r.map.flat(),r.rows.length,r.map.length,'lg D · x → · t ↓')+trProfile(r.rows,[['sensitivity','∂ln C / ∂ln D']],'S',r.xj);
 }
};
