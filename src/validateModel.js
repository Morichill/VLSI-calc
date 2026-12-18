'use strict';
researchLab({name:'validateModel',title:'Паспорт точности|Validation report|精度报告',
 hint:'Столбцы — пластина, °C, x (мкм), C (см⁻³), σ (dex). Тест не участвует в выборе модели. Сдвиг оценён только для диагностики.|Columns are wafer, °C, x (µm), C (cm⁻³), σ (dex). Holdout excluded from selection. Shift for diagnostics only.|列为晶圆、温度、深度、浓度和对数标准差。留出样本不参与模型选择。深度偏移仅用于诊断。',
 fields:[['by','Исключить|Hold out|留出',[['wafer','Пластину|Wafer|晶圆'],['temp','Температуру|Temperature|温度']]],
 ['wafer','№',2,1,1e9],['temp','T, °C',1050,-273,3000],['shift','Δx max, µm',.1,0,10],
 ['data','№, T, x, C, σ','1 1000 0 1e19 .02\n1 1000 .1 8.95e18 .02\n1 1000 .2 6.41e18 .02\n1 1000 .3 3.68e18 .02\n1 1000 .4 1.69e18 .02\n2 1050 .1 8.52e18 .02\n2 1050 .2 5.84e18 .02\n2 1050 .3 3.21e18 .02\n2 1050 .5 4.96e17 .03']],file:'data',
 run({by,wafer,temp,shift,data}){
  const training=[],test=[];
  for(const [id,T,x,C,s] of labNumericLines(data,5)){
   labCheck(Number.isInteger(id)&&id>0&&T>=-273&&x>=0&&C>0&&s>0);
   ((by==='wafer'?id===wafer:T===temp)?test:training).push({id,T,x,y:Math.log10(C),s});
  }
  labCheck(training.length>=3&&test.length>0,'Проверьте разделение выборок|Check holdout|请检查数据分组');
  const points=training.map(v=>[v.x,v.y,v.s]);
  const norm=trSum(points.map(([,y,s])=>Math.log(2*Math.PI*s*s)));
  const models=[1,2].map(power=>{
   const fit=rsWLS(points,x=>x**power);
   return {power,fit,AIC:4+norm+fit.chi};
  }).sort((a,b)=>a.AIC-b.AIC);
  const {power,fit:{u,v,fit,variance}}=models[0];
  const range=k=>{const a=training.map(v=>v[k]);return [Math.min(...a),Math.max(...a)]};
  const domain={x:range('x'),T:range('T')};
  const rows=test.map(({id,T,x,y,s},i)=>{
   const predicted=fit(x),sigma=Math.sqrt(s*s+variance(x)),residual=y-predicted;
   return {n:i+1,id,T,x,y,predicted,residual,z:residual/sigma,lo:predicted-1.96*sigma,hi:predicted+1.96*sigma,
    covered:Math.abs(residual)<=1.96*sigma,outside:x<domain.x[0]||x>domain.x[1]||T<domain.T[0]||T>domain.T[1]};
  });
  const loss=dx=>depMean(test.map(({x,y})=>(fit(x+dx)-y)**2));
  let dx=0;
  for(let i=-100;i<=100;i++){const d=shift*i/100;if(loss(d)<loss(dx))dx=d}
  return {schema:'VLSI.validation/1',training,domain,model:{power,u,v},criterion:models.map(({power,AIC})=>({power,AIC})),
   RMSE:Math.sqrt(loss(0)),dx,coverage:rows.filter(v=>v.covered).length/rows.length,extrapolated:rows.filter(v=>v.outside).length,rows};
 },
 view:r=>labMetrics({'N train':r.training.length,'N test':r.rows.length,'lg C = u+vxⁿ':r.model.power,'RMSE dex':r.RMSE,
   'Δx, µm':r.dx,'P₉₅':r.coverage,'⚠':r.extrapolated})+
  (r.rows.length===1?dvSvg(dvLabel(360,82,'z = '+labNumber(r.rows[0].z))):depCurve(r.rows,'n',['z'],'#','z'))+rsTable(r.criterion)+rsTable(r.rows)
});
