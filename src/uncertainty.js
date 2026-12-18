'use strict';
const rsLaws=[['normal','Normal'],['uniform','U'],['log','Lognormal']];
function rsDeviate(z,law,cv){
 if(law==='normal')return 1+z*cv;
 if(law==='log'){
  const s=Math.log1p(cv*cv);return Math.exp(z*Math.sqrt(s)-s/2);
 }
 const a=Math.abs(z)/Math.SQRT2,t=1/(1+.3275911*a);
 const erf=1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-.284496736)*t+.254829592)*t*Math.exp(-a*a);
 return 1+cv*Math.sqrt(3)*Math.sign(z)*erf;
}
researchLab({name:'uncertainty',title:'Неопределённость|Uncertainty|不确定度',
 hint:'Входы имеют среднее 1. Корреляция задаётся для скрытой нормальной пары. C₀=10¹⁹ A, L=0.3 B. Шум измерения добавляется отдельно.|Unit means. Correlation is for latent normals. C₀=10¹⁹ A, L=0.3 B. Independent measurement noise.|均值为1。相关矩阵用于潜在正态变量。C₀=10¹⁹ A，L=0.3 B。独立测量噪声。',
 fields:[['model','Y',[['linear','2A + 5B'],['profile','lg C(x)']]],['a','A',rsLaws],['b','B',rsLaws],
 ['ca','σA',.1,0,.5],['cb','σB',.1,0,.5],['corr','R','1 0.4\n0.4 1'],['noise','σ Y',.2,0,1e4],['n','N',4096,128,20000],
 ['x','x*, µm',.2,0,5],['low','Y min',6,-1e6,1e6],['high','Y max',8,-1e6,1e6],rsSeed],
 run({model,a,b,ca,cb,corr,noise,n,x,low,high,seed}){
  const mat=labNumericLines(corr,2),rng=rsRandom(seed);
  labCheck(mat.length===2&&mat[0][0]===1&&mat[1][1]===1&&mat[0][1]===mat[1][0]&&Math.abs(mat[0][1])<=1,'R ≥ 0, R = Rᵀ, Rᵢᵢ = 1');
  labCheck(Number.isInteger(n)&&low<high);
  const rho=mat[0][1],linear=model==='linear';
  const draws=trGrid(n,()=>{
   const z=rsNormal(rng),A=rsDeviate(z,a,ca),B=rsDeviate(rho*z+Math.sqrt(1-rho*rho)*rsNormal(rng),b,cb);
   labCheck(linear||A>0&&B>0,'Используйте положительные входы|Use positive inputs|请使用正数输入');
   return [A,B];
  });
  const response=([A,B],z)=>linear?2*A+5*B:rsLogC(z,1e19*A,.3*B);
  const conv=[];let mean=0,m2=0,hits=0,observed=0;
  draws.forEach((d,i)=>{
   const v=response(d,x),e=v-mean,w=v+noise*rsNormal(rng);
   mean+=e/(i+1);m2+=e*(v-mean);hits+=+(low<=v&&v<=high);observed+=+(low<=w&&w<=high);
   if(i===n-1||i>=15&&!(i&(i+1)))conv.push({n:i+1,mean,sd:Math.sqrt(m2/i)});
  });
  const rows=trGrid(31,i=>{
   const z=i*Math.max(.6,x)/30,p=draws.map(d=>response(d,z)),q=p.map(v=>v+noise*rsNormal(rng));
   p.sort((a,b)=>a-b);q.sort((a,b)=>a-b);
   return {x:z,p025:rsQuantile(p,.025),median:rsQuantile(p,.5),p975:rsQuantile(p,.975),y025:rsQuantile(q,.025),y975:rsQuantile(q,.975)};
  });
  return {rows,conv,mean,sd:Math.sqrt(m2/(n-1)),parameterP:hits/n,observedP:observed/n,
   analytic:linear&&a==='normal'&&b==='normal'?Math.sqrt(Math.max(0,4*ca**2+25*cb**2+20*ca*cb*rho)):null};
 },
 view:r=>labMetrics({μ:r.mean,σ:r.sd,'σ ref':r.analytic,'P(x*)':r.parameterP,'P + ε':r.observedP})+
 depCurve(r.rows,'x',['y025','p025','median','p975','y975'],'µm','95 %',r.input.x)+depCurve(r.conv,'n',['sd'],'N','σ')
});
