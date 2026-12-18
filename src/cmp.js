'use strict';
coatingLab({
 name:'cmp',title:'Планаризация CMP|Planarization CMP|化学机械抛光',
 hint:'Слева редкие, справа плотные полосы Cu. Под оксидом толщины H находится стоп-слой. P — центральное давление, g — прирост у края, C — податливость. K в нм/(кПа·м), S = KCu/Kox. Диск смещён на 150 мм. Остановка при первом вскрытии стоп-слоя либо по времени. Карта показывает высоту в нм.|Sparse Cu lines on left, dense on right. Stop layer under oxide H. Centre pressure P, edge gain g, pad compliance C. K in nm/(kPa·m), S = KCu/Kox. Platen offset 150 mm. Stop at first exposure or by time. Height map in nm.|左疏右密铜线。氧化层 H 下为停止层。中心压力 P，边缘增益 g，抛光垫柔度 C。K 单位 nm/(kPa·m)，S 为铜与氧化物去除比。偏心 150 mm。首次露出停止层或按时间停止。高度图单位 nm。',
 fields:[['sparse','Cu₁ / 10',2,1,9],['dense','Cu₂ / 10',8,1,9],['H','H, nm',100,1,1000],['over','ΔCu, nm',50,0,1000],['P','P, kPa',20,0,100],['g','g',.3,-.8,2],['rpm','rpm₁',70,0,300],['wafer','rpm₂',50,-300,300],['K','KCu',.12,.001,2],['S','S',3,.1,100],['C','C, nm/kPa',3,.01,200],['t','t, s',80,.01,1000],['end','Остановка|Endpoint|停止',[['stop','Стоп-слой|Stop layer|停止层'],['time','Время|Time|时间']]]],
 run({sparse,dense,H,over,P,g,rpm,wafer,K,S,C,t,end}){
   labCheck(Number.isInteger(sparse)&&Number.isInteger(dense)&&sparse<dense);
   const nx=80,ny=24,dt=t/400;
   const cells=trGrid(nx*ny,i=>{
     const col=i%nx,row=Math.floor(i/nx),x=(col+.5-nx/2)*.002,y=(row+.5-ny/2)*.002;
     const cu=col%10<(col<nx/2?sparse:dense);
     const v=Math.hypot(.15*rpm+x*(rpm-wafer),y*(rpm-wafer))*Math.PI/30;
     return {cu,v,p:P*(1+g*(x*x+y*y)/.007),h:cu?over:0};
   });
   // Equalize local loading across each ten-column pad footprint.
   const pads=trGrid(cells.length/10,i=>{
     const pad=cells.slice(i*10,i*10+10),metal=pad.filter(q=>q.cu),oxide=pad.filter(q=>!q.cu);
     return {pad,metal,oxide,f:metal.length/pad.length};
   });
   let elapsed=0,exposure=null;
   const rows=[];
   function relief(group){
     const cu=depMean(group.filter(q=>q.cu).map(q=>q.h)),ox=depMean(group.filter(q=>!q.cu).map(q=>q.h));
     return {step:cu-ox,dish:Math.max(0,ox-cu),erosion:-ox};
   }
   const left=cells.filter((_,i)=>i%nx<nx/2),right=cells.filter((_,i)=>i%nx>=nx/2);
   function record(){
     const a=relief(left),b=relief(right);
     rows.push({t:elapsed,sparse:a.step,dense:b.step,dish1:a.dish,dish2:b.dish,erosion1:a.erosion,erosion2:b.erosion});
   }
   record();
   for(let j=1;j<=400;j++){
     let first=Infinity;
     for(const {pad,metal,oxide,f} of pads){
       const step=depMean(metal.map(q=>q.h))-depMean(oxide.map(q=>q.h));
       for(const q of pad){
         const diff=Math.max(-q.p/(1-f),Math.min(q.p/f,step/C));
         const load=q.p+(q.cu?1-f:-f)*diff;
         q.rate=K*Math.max(0,load)*q.v/(q.cu?1:S);
         if(!q.cu&&q.rate>0)first=Math.min(first,(q.h+H)/q.rate);
       }
     }
     if(first<=dt&&exposure===null)exposure=elapsed+first;
     const step=end==='stop'?Math.min(dt,first):dt;
     for(const q of cells)q.h=Math.max(-H,q.h-step*q.rate);
     elapsed+=step;
     if(j%4===0||exposure!==null&&end==='stop')record();
     if(exposure!==null&&end==='stop')break;
   }
   return {rows,exposure,elapsed,map:cells.map(q=>q.h),pressure:cells.map(q=>q.p),velocity:cells.map(q=>q.v),density:pads.map(q=>q.f)};
 },
 view(r){const q=r.rows.at(-1);
   return labMetrics({'t, s':r.elapsed,'t*, s':r.exposure,'Δ₁, nm':q.sparse,'Δ₂, nm':q.dense,'D₁, nm':q.dish1,'D₂, nm':q.dish2,'E₁, nm':q.erosion1,'E₂, nm':q.erosion2})+
    depCurve(r.rows,'t',[['sparse','Δ₁'],['dense','Δ₂']],'t, s','nm')+depCurve(r.rows,'t',['dish1','dish2','erosion1','erosion2'],'t, s','nm')+
    implantMap(r.map,80,24,'h, nm')+implantMap(r.pressure,80,24,'P, kPa')+implantMap(r.velocity,80,24,'v, m/s')}
});
