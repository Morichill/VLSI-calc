'use strict';
coatingLab({
 name:'silicide',title:'Силициды Ni|Ni silicides|镍硅化物',
 hint:'Две полки отжига. Стадии Ni → Ni₂Si → NiSi → NiSi₂ идут последовательно при достаточном запасе Si. v и D заданы в эквивалентной толщине Ni при 600, 750 и 1000 K. L — порог сплошности, A — площадь. R⊥ учитывает только слои.|Two anneals. Sequential Ni → Ni₂Si → NiSi → NiSi₂ with finite Si supply. v and D in equivalent Ni thickness at 600, 750 and 1000 K. Continuity threshold L, area A. R⊥ covers layers only.|两次退火。Ni → Ni₂Si → NiSi → NiSi₂ 顺序反应，硅供应有限。v 和 D 按等效镍厚度，在 600、750、1000 K 下给定。L 为连续阈值，A 为面积。R⊥ 仅含薄膜。',
 fields:[['Ni','Ni, nm',12,.1,200],['Si','Si, nm',80,.1,1000],['T1','T₁, K',620,300,1400],['t1','t₁, s',30,.01,1000],['strip','Снять Ni|Strip Ni|去除 Ni',[['yes','Да|Yes|是'],['no','Нет|No|否']]],['T2','T₂, K',760,300,1400],['t2','t₂, s',40,.01,1000],['v','v, nm/s',1,.001,100],['D','D, nm²/s',20,.01,1e4],['L','L, nm',4,.1,100],['A','A, µm²',1,.01,1e5]],
 run({Ni,Si,T1,t1,strip,T2,t2,v,D,L,A}){
   // Each inventory stores the thickness of elemental Ni containing this many Ni atoms.
   const stock=[Ni,0,0,0],ratio=[0,.5,1,2],rho=[8.908,7.4,5.85,4.85],res=[7,30,15,45];
   const silicon=8.908/58.6934*28.085/2.329,rows=[];
   let removed=0,used=0;
   function record(t,phase){
     const d=stock.map((x,i)=>x*8.908/rho[i]*(1+ratio[i]*28.085/58.6934));
     const film=d[1]+d[2]+d[3],coverage=Math.min(1,film/L),sheet=trSum(d.map((x,i)=>x*.1/res[i]));
     rows.push({t,phase,Ni:d[0],Ni2Si:d[1],NiSi:d[2],NiSi2:d[3],removed,used,remaining:Si-used,coverage,
       NiEq:trSum(stock),Rsheet:sheet?1/sheet:null,R:coverage?trSum(d.map((x,i)=>x*res[i]))*1e-5/A/coverage:null});
   }
   record(0,1);
   for(const phase of [1,2]){
     const T=phase===1?T1:T2,duration=phase===1?t1:t2;
     if(phase===2&&strip==='yes'){removed=stock[0];stock[0]=0;record(t1,2)}
     for(let j=1;j<=200;j++){
       let dt=duration/200;
       for(let i=0;i<3&&dt>0;i++){
         if(stock[i]<=0)continue;
         const scale=Math.exp([1,1.5,2][i]/trKB*(1/[600,750,1000][i]-1/T));
         const k=v*scale,diff=D*scale,cost=(ratio[i+1]-ratio[i])*silicon;
         // Integrate dt = (1/k + thickness / D) dx without subtractive cancellation.
         const a=1/k+stock[i+1]/diff;
         const amount=Math.min(stock[i],Math.max(0,Si-used)/cost,2*dt/(a+Math.sqrt(a*a+2*dt/diff)));
         dt-=amount*(a+amount/(2*diff));
         stock[i]-=amount;stock[i+1]+=amount;used=Math.min(Si,used+amount*cost);
         if(stock[i]>0)break;
       }
       record((phase===1?0:t1)+j*duration/200,phase);
     }
   }
   return {rows,silicon,stock,removed};
 },
 view(r){const q=r.rows.at(-1);
   return labMetrics({'Ni, nm':q.Ni,'NiSi, nm':q.NiSi,'ΔSi, nm':q.used,'Ni ↓, nm':q.removed,'θ':q.coverage,'R□, Ω':q.Rsheet,'R⊥, Ω':q.R})+
   depCurve(r.rows,'t',['Ni','Ni2Si','NiSi','NiSi2'],'t, s','nm',r.input.t1)+depCurve(r.rows,'t',['remaining','used','removed'],'t, s','nm',r.input.t1)+depCurve(r.rows,'t',['coverage'],'t, s','1',r.input.t1)}
});
