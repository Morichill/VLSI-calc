'use strict';
researchLab({name:'factorPlan',title:'План эксперимента|Experimental design|实验设计',
 hint:'A — температура, B — время, C — доза. Отброшенные опыты могут нарушить баланс и ортогональность.|A is temperature, B time, C dose. Rejection may destroy balance and orthogonality.|A 温度，B 时间，C 剂量。剔除点可能破坏平衡和正交性。',
 fields:[['design','План|Design|设计',[['full','2³'],['half','2³⁻¹'],['ccd','CCD α=1'],['lhs','LHS']]],
 ['limits','A (°C), B (min), C (cm⁻²) · min max','900 1050\n10 40\n1e13 5e13'],['species','Примеси|Species|杂质','P As'],
 ['budget','(A+273.15) × B max, K min',60000,1,1e9],['count','N LHS',16,2,500],['center','Центральные точки|Centre points|中心点',2,0,100],rsSeed],
 run({design,limits,species,budget,count,center,seed}){
  const bounds=labNumericLines(limits,2),cats=species.split(/\s+/),rng=rsRandom(seed);
  labCheck(bounds.length===3&&bounds.every(([a,b])=>a>0&&a<b)&&Number.isInteger(count)&&Number.isInteger(center));
  labCheck(cats.every(c=>['B','P','As','Sb','Ga','Al','BF2'].includes(c))&&new Set(cats).size===cats.length);
  let plan=trGrid(8,i=>[0,1,2].map(j=>i>>j&1?1:-1));
  if(design==='half')plan=plan.filter(([a,b,c])=>a*b===c);
  if(design==='ccd')for(let i=0;i<3;i++)for(const d of [-1,1])plan.push(trGrid(3,j=>j===i?d:0));
  if(design==='lhs'){
   const axes=trGrid(3,()=>rsShuffle(trGrid(count,i=>2*(i+rng())/count-1),rng));
   plan=trGrid(count,i=>axes.map(a=>a[i]));
  }
  const tests=cats.flatMap(element=>[...plan,...trGrid(center,()=>[0,0,0])].map((v,i)=>{
   const [T,t,Q]=v.map((u,j)=>bounds[j][0]+(1+u)/2*(bounds[j][1]-bounds[j][0]));
   return {element,T_C:T,time_min:t,dose_cm_2:Q,center:i>=plan.length,budget_K_min:(T+273.15)*t};
  }));
  const rows=rsShuffle(tests.filter(r=>r.budget_K_min<=budget),rng).map((r,i)=>({run:i+1,...r}));
  labCheck(rows.length);
  return {rows,rejected:tests.length-rows.length,alias:design==='half'?'I=ABC, A=BC, B=AC, C=AB (±1)':'—'};
 },
 view:r=>labMetrics({N:r.rows.length,[labText('Исключено|Rejected|剔除')]:r.rejected,Alias:r.alias})+
 (r.rows.length>1?depCurve(r.rows,'run',['T_C'],'#','°C'):dvSvg(dvLabel(360,80,'N=1')))+rsTable(r.rows,500)
});
