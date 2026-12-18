'use strict';
function trInterpolate(list,t,j){
  if(t<=list[0][0])return list[0][j];
  const i=list.findIndex(v=>v[0]>=t);
  if(i<0)return list.at(-1)[j];
  const a=list[i-1],b=list[i];
  return a[j]+(b[j]-a[j])*(t-a[0])/(b[0]-a[0]);
}
const furnaceSheet={
 name:'furnace',transport:true,title:'Термоцикл|Thermal cycle|热循环',
 hint:'Строка программы — время от нуля (с), задание (K). Вместо таблицы можно задать разгон, полку и охлаждение. Необязательный файл — время и 1–4 датчика (K), без заголовка. Бюджет ∫D dt на пластине. Постоянные времени равны нулю для идеального отклика.|Program rows — elapsed time from 0 (s), setpoint (K). Or specify ramp, hold and cooling. Optional file — time and 1–4 sensors (K), no header. Budget ∫D dt at wafer. Zero lag means ideal response.|程序行从零开始的秒数及设定温度 (K)。也可设置升温、保温及降温。可选文件包含时间和 1–4 个传感器 (K)，无表头。热预算 ∫D dt。时间常数为零表示理想响应。',
 fields:[['mode','T(t)',[['ramp','Разгон и полка|Ramp and hold|升温与保温'],['table','Таблица|Table|表格']]],['T0','T₀, K',800,250,1600],['T1','Tₘ, K',1300,300,1700],
 ['up','↑ K/s',20,.01,1e5],['hold','Δt, s',15,0,1e5],['down','↓ K/s',30,.01,1e5],['smooth','τ (filter), s',.3,0,100],['tc','τ (TC), s',1,0,500],['wafer','τ (Si), s',4,0,500],
 ['recipe','t, T','0 800\n25 1300\n40 1300\n60 800'],['sensors','t, T₁ … T₄','']],file:'sensors',
 run({mode,T0,T1,up,hold,down,smooth,tc,wafer,recipe,sensors}){
   const rise=(T1-T0)/up,fall=(T1-T0)/down;
   const src=mode==='table'?labNumericLines(recipe,2):[[0,T0],[rise,T1],...(hold?[[rise+hold,T1]]:[]),[rise+hold+fall,T0]];
   const check=tab=>labCheck(tab.length>=2&&tab.length<=2000&&tab.every(([t,...temps],i)=>(i?t>tab[i-1][0]:t===0)&&t<=1e6&&temps.every(v=>v>=200&&v<=2000)));
   check(src);
   const n=sensors?sensors.split(/\r?\n/)[0].trim().split(/[\s,;]+/).length-1:0;
   labCheck(n>=0&&n<=4&&(!sensors||n));
   const obs=n?labNumericLines(sensors,n+1):[],end=src.at(-1)[0];
   if(n){check(obs);labCheck(obs.at(-1)[0]>=end)}
   const budget={B:0,P:0,As:0},params={B:[.76,3.46],P:[3.85,3.66],As:[.066,3.44]};
   let furnace=src[0][1],probe=furnace,Si=furnace,prev=0;
   const times=Array.from(new Set([...trGrid(601,i=>end*(i/600)),...src.map(q=>q[0])])).sort((a,b)=>a-b);
   const rows=times.map(t=>{
     const dt=t-prev,target=trInterpolate(src,t,1),prior=Si;
     const relax=(v,d,tau)=>tau?v+(d-v)*(-Math.expm1(-dt/tau)):d;
     furnace=relax(furnace,target,smooth);probe=relax(probe,furnace,tc);Si=relax(Si,furnace,wafer);
     for(const [ion,[D,E]] of Object.entries(params))budget[ion]+=.5*dt*(trAt(D,E,prior)+trAt(D,E,Si));
     const r={t,target,furnace,probe,Si,...budget};
     for(let j=1;j<=n;j++)r['T'+j]=trInterpolate(obs,t,j);
     prev=t;return r;
   });
   return {rows,budget,params,n,src};
 },
 view(r){
   const obs=trGrid(r.n,j=>['T'+(j+1),'T'+(j+1)]);
   return labMetrics(Object.fromEntries(Object.entries(r.budget).map(([key,v])=>['∫D dt · '+key+', cm²',v])))+
     labPlot(r.rows,'t',[['target','T₀(t)'],['furnace','T'],['probe','TC'],['Si','Si']],'t, s','T, K')+
     (r.n?labPlot(r.rows,'t',[['probe','TC'],...obs],'t, s','T, K'):'')+labPlot(r.rows,'t',trSpecies,'t, s','∫D dt, cm²');
 }
};
