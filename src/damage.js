'use strict';
function nrtPairs(E,Ed){return E<Ed?0:E<2*Ed/.8?1:.8*E/(2*Ed)}
const damageSheet={
 name:'damage',implant:true,title:'Повреждения|Damage|损伤',
 hint:'BCA для Si, 192 иона. Ядерные потери каждого каскада дают оценку NRT, пары распределены по энергии локальных потерь. Межузельные атомы смещены на Δz. Аморфизация по порогу остаточного dpa. После первичной рекомбинации пары отжигаются по первому порядку с заданным временем жизни.|Si BCA, 192 ions. Per-cascade NRT estimate from nuclear losses weighted by local energy. Interstitials displaced by Δz. Residual dpa threshold for amorphization. First-order annealing with supplied lifetime after prompt recombination.|Si 二元碰撞 192 离子。按各级联核损失估计 NRT 并按局部能量分配。间隙原子偏移 Δz。按残留 dpa 阈值判断非晶化。初始复合后以设定寿命一级退火。',
 fields:[['ion','Ion',[['B','B'],['As','As'],['P','P']]],['E','E, eV',1500,100,5000],['Ed','Ed, eV',25,10,80],['dose','D, cm⁻²',2e15,1,1e20],['recomb','R, %',50,0,100],['shift','Δz, Å',3,0,50],['limit','dpa*',.25,.001,50],['time','t, s',5,0,1e5],['tau','τ, s',15,.001,1e5]],
 run({ion,E,Ed,dose,recomb,shift,limit,time,tau}){
   const damage=[],r=bcaSheet.run({ion,E,count:24,seed:239,cut:Ed,S:6,b:1.6,damage});
   const n=100,dx=(damage.reduce((max,track)=>track.reduce((m,t)=>Math.max(m,t.z),max),Math.max(...r.stops.map(p=>p.z)))+shift+1)/n;
   const rows=Array.from({length:n},(_,i)=>({z:(i+.5)*dx,C:0,nrt:0,V:0,I:0}));
   const scale=dose/(r.N*dx*1e-8),survival=1-recomb/100;
   let pairs=0;
   for(const track of damage){
     const energy=track.reduce((s,v)=>s+v.e,0),count=nrtPairs(energy,Ed);
     pairs+=count/r.N;
     for(const {z,e} of track){
       const v=rows[Math.floor(z/dx)],initial=scale*count*e/energy;
       v.nrt+=initial/5e22;
       v.V+=initial*survival;
       rows[Math.floor((z+shift)/dx)].I+=initial*survival;
     }
   }
   for(const p of r.stops)if(!p.escaped)rows[Math.floor(p.z/dx)].C+=scale;
   const anneal=source=>source.map(({V,I})=>[V*Math.exp(-time/tau),I*Math.exp(-time/tau)]);
   const after=anneal(rows),bands=[];
   let inside=false;
   rows.forEach((q,i)=>{
     [q.Va,q.Ia]=after[i];q.dpa=q.nrt*survival;
     q.amorphous=q.dpa>=limit;
     if(q.amorphous&&!inside)bands.push([dx*i,0]);
     if(q.amorphous)bands.at(-1)[1]=dx*(i+1);
     inside=q.amorphous;
   });
   const peak=key=>rows.reduce((a,b)=>a[key]>=b[key]?a:b);
   const history=Array.from({length:51},(_,i)=>({D:dose*i/50,max:peak('dpa').dpa*i/50,limit}));
   return {rows,history,pairs,dx,bands,damage_eV:r.nuclear,peakV:peak('V').z,peakC:peak('C').z,end:r.mean+Math.sqrt(r.stops.reduce((s,p)=>s+(p.z-r.mean)**2,0)/r.N)};
 },
 view(r){
   return labMetrics({'Tᵈ, eV':r.damage_eV,'NRT / ion':r.pairs,'z(V), Å':r.peakV,'z(C), Å':r.peakC,'Rp + σ, Å':r.end,'a-Si, Å':r.bands.map(q=>q.map(x=>labNumber(x,4)).join('–')).join(', ')||'—'})+
    labPlot(r.rows,'z',[['C','Ion'],['V','V₀'],['I','I₀'],['Va','V(t)'],['Ia','I(t)']],'z, Å','cm⁻³',r.end)+
    labPlot(r.rows,'z',[['nrt','NRT'],['dpa','dpa (R)']],'z, Å','dpa',r.end)+
    labPlot(r.history,'D',[['max','max'],['limit','dpa*']],'D, cm⁻²','dpa');
 }
};
