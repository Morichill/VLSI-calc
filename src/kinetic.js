'use strict';
const kineticSheet={
 name:'kinetic',title:'Сеть реакций|Reaction network|反应网络',
 hint:'Изомеризация A–D. Одна строка на путь. Из, в, k₀ (с⁻¹), порядок m, Eₐ (эВ), K. Ноль K отключает обратный ход. Скорости по долям k(xᵐ−yᵐ/K), стрелка выделяет наибольший суммарный перенос. Неявный Эйлер с дроблением шага.|Isomers A–D. One row per path. From, to, k₀ (s⁻¹), order m, Eₐ (eV), K. Use K=0 for irreversible paths. Fraction rates k(xᵐ−yᵐ/K). Highlight shows largest net transfer. Implicit Euler with substeps.|异构体 A–D。每行依次为起点、终点、k₀ (s⁻¹)、级数 m、Eₐ (eV)、K。K=0 表示不可逆。速率 k(xᵐ−yᵐ/K)。突出最大净转移。隐式欧拉子步。',
 fields:[['T','T, K',700,50,4000],['end','t, s',4,1e-10,1e9],['sub','Δt / n · n',16,1,64],
 ['paths','A B k₀ m Eₐ K','A B 1 1 0 0\nB C 4 1 0.04 2\nA D 0.1 1 0 0']],
 run({T,end,sub,paths}){
   const names='ABCD',edges=paths.split(/\r?\n/).map(line=>{
     const [from,to,...params]=line.trim().split(/\s+/),[k0,m,E,K]=params.map(Number);
     const a=names.indexOf(from),b=names.indexOf(to);
     labCheck(from?.length===1&&to?.length===1&&a>=0&&b>=0&&a!==b&&params.length===4&&k0>0&&k0<=1e16&&m>=1&&m<=5&&E>=0&&E<=20&&K>=0&&K<=1e15&&(!K||K>=1e-15));
     const k=k0*Math.exp(-E/(8.617333262e-5*T));
     return {from,to,a,b,m,k,back:K?k/K:0,net:0};
   });
   labCheck(edges.length<=10&&Number.isInteger(sub)&&edges.some(e=>!e.a));
   const x=[1,0,0,0],rows=[],dt=end/(200*sub);
   let half=null,maxError=0;
   function step(edge,h){
     const {a,b,k,back,m}=edge,total=x[a]+x[b];
     if(!total)return;
     let y;
     if(m===1)y=(x[a]+h*back*total)/(1+h*(k+back));
     else{
       let l=0,u=total;
       for(let j=0;j<56;j++){
         y=(l+u)/2;
         if(y-x[a]+h*(k*y**m-back*(total-y)**m)>0)u=y;else l=y;
       }
     }
     y=Math.min(total,y);edge.net+=x[a]-y;x[a]=y;x[b]=total-y;
   }
   function save(t){
     const rates=[0,0,0,0];
     for(const {a,b,k,m,back} of edges){
       const r=k*x[a]**m-back*x[b]**m;rates[a]-=r;rates[b]+=r;
     }
     const sum=x.reduce((a,b)=>a+b);
     maxError=Math.max(maxError,Math.abs(1-sum));
     rows.push({t,A:x[0],B:x[1],C:x[2],D:x[3],X:1-x[0],sum,dA:rates[0],dB:rates[1],dC:rates[2],dD:rates[3]});
   }
   save(0);
   const reverse=edges.slice().reverse();
   for(let i=1;i<=200*sub;i++){
     const old=x[0];
     for(const edge of edges)step(edge,dt/2);
     for(const edge of reverse)step(edge,dt/2);
     if(half===null&&old>.5&&x[0]<=.5)half=dt*(i-1+(old-.5)/(old-x[0]));
     if(!(i%sub))save(i*dt);
   }
   const best=edges.reduce((a,b)=>Math.abs(a.net)>=Math.abs(b.net)?a:b);
   return {edges,rows,half,maxError,dominant:best.net<0?best.to+'→'+best.from:best.from+'→'+best.to};
 },
 view(r){
   let graph='<svg viewBox="0 0 740 176" width="100%" style="max-height:215px"><defs><marker id="kinArr" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto-start-reverse"><path d="M0 0L6 3L0 6Z" fill="#315776"/></marker></defs>';
   const pos=[[65,86],[350,24],[635,86],[350,148]];
   for(const edge of r.edges){
     const [x,y]=pos[edge.a],[u,v]=pos[edge.b],f=24/Math.hypot(u-x,v-y);
     graph+='<path d="M'+(x+f*(u-x))+' '+(y+f*(v-y))+'L'+(u-f*(u-x))+' '+(v-f*(v-y))+'" marker-end="url(#kinArr)" '+(edge.back?'marker-start="url(#kinArr)"':'')+' stroke="'+(r.dominant===(edge.net<0?edge.to+'→'+edge.from:edge.from+'→'+edge.to)?'#e26622':'#315776')+'" stroke-width="2.5"/>';
   }
   graph+=pos.map(([x,y],j)=>'<circle cx="'+x+'" cy="'+y+'" r="20" fill="#175992"/><text x="'+x+'" y="'+(y+5)+'" fill="white" text-anchor="middle">'+'ABCD'[j]+'</text>').join('')+'</svg>';
   return labMetrics({'X(A)':r.rows.at(-1).X,'t½, s':r.half,'max |Σx−1|':r.maxError,'max |Δ|':r.dominant})+graph+
     labPlot(r.rows,'t',[...'ABCD'].map(k=>[k,k]),'t, s','x')+
     r.edges.map(e=>labMetrics({[e.from+'→'+e.to+' · k⁺']:e.k,'k⁻':e.back,'Δ':e.net})).join('');
 }
};
