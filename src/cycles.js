'use strict';
lithoLab({
 name:'cycles',title:'Циклы Bosch и ALE|Bosch and ALE|博世与原子层刻蚀',
 hint:'Два независимых опыта по N циклов. Bosch — время травления tₑ растёт с глубиной на g, tₚ задаёт пассивацию, t₀ — очистку дна. ALE — насыщение модификации h* за время tA с постоянной τ. B удаляет не более модифицированного слоя. A₀ и B₀ — отдельные контрольные опыты для синергии. После Bosch выполняется плазменная очистка.|Two separate N-cycle experiments. Bosch etch time grows with depth by g. Passivation tₚ, bottom clearing t₀. ALE modifies up to h* in tA with time constant τ. B removes only modified material. A₀ and B₀ are independent controls for synergy. Plasma clean after Bosch.|两个独立的 N 周期实验。博世刻蚀时间随深度增加，钝化 tₚ，底部清除 t₀。ALE 改性上限 h*，时间常数 τ，B 仅去除改性层。A₀ 和 B₀ 为独立对照。博世刻蚀后进行等离子清洗。',
 fields:[['N','N',24,2,500],['w','w, µm',2,.1,100],['etch','tₑ, s',3,.01,60],['pass','tₚ, s',1,0,60],['clear','t₀, s',.6,0,60],['g','g, µm⁻¹',.04,0,1],['v','v, µm/s',.18,.001,5],['cap','h*, nm',.35,.01,5],['ta','tA, s',1,0,100],['tau','τ, s',.25,.001,20],['tb','tB, s',.8,0,100],['vb','vB, nm/s',.5,0,10],['aloneA','A₀, nm',.01,0,5],['aloneB','B₀, nm',.02,0,5],['resist','PR, nm',600,0,5000],['ash','O₂, s',45,0,1000],['strip','vPR, nm/s',15,0,500]],
 run({N,w,etch,pass,clear,g,v,cap,ta,tau,tb,vb,aloneA,aloneB,resist,ash,strip}){
   labCheck(Number.isInteger(N));
   let depth=0,time=0,mod=0,ale=0,poly=0,pr=resist;
   const wall=[{z:0,x:w/2}],rows=trGrid(N,i=>{
     const te=etch*(1+g*depth),period=te+pass,active=Math.max(0,te-(pass?clear:0));
     const pitch=v*active/(1+.12*depth/w),amplitude=pitch*.4*Math.exp(-pass);
     if(pitch>0)for(let j=1;j<=16;j++)wall.push({z:depth+pitch*j/16,x:w/2+amplitude*Math.sin(Math.PI*j/16)});
     depth+=pitch;time+=period;
     poly+=.3*pass;pr=Math.max(0,pr-1.2*te);
     mod+=(cap-mod)*(-Math.expm1(-ta/tau));
     const before=mod,removed=Math.min(mod,tb*vb);
     mod-=removed;ale+=removed;
     return {cycle:i+1,time,period,pitch,amplitude,depth,before,removed,mod,ale,synergy:removed?1-(aloneA+aloneB)/removed:null,pr,poly};
   });
   const film=Math.max(0,pr-ash*strip),residue=Math.max(0,poly-Math.max(0,ash*strip-pr)*.15);
   return {rows,wall,depth,ale,time,film,residue,dirty:film+residue>.01};
 },
 view(r){const a=r.rows.at(-1);
   return labMetrics({'z, µm':r.depth,'t, s':r.time,'Δz, µm':a.pitch,'Δx, nm':a.amplitude*1000,'ALE, nm':r.ale,'S':a.synergy,'PR, nm':r.film,'C, nm':r.residue,[labText('Остаток|Residue|残留')]:r.dirty?'+':'−'})+
   (r.depth?depCurve(r.wall,'z',[['x','x(z)']],'z, µm','µm'):'')+
   depCurve(r.rows,'cycle',['pitch','amplitude'],'N','µm')+depCurve(r.rows,'cycle',['before','removed','mod'],'N','nm')+
   depCurve(r.rows,'cycle',['pr','poly'],'N','nm')}
});
