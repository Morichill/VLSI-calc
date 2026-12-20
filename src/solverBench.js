'use strict';
// Dimensionless manufactured problems. Nonlinear and transient entries
// exercise a frozen-coefficient spatial solve, not a complete time evolution.
// k=k0+k1*x, b=drift, c=c0+c1*x. A fourth-order operator is factorized.
const sbCases=[
 ['Теплопроводность|Heat conduction|稳态导热',1,.4,0,0,0],
 ['Импульсное охлаждение|Pulse cooling|脉冲冷却',.6,0,0,8,0],
 ['Линейная диффузия|Linear diffusion|线性扩散',1,0,0,1,0],
 ['Концентрационная диффузия|Concentration diffusion|浓度扩散',.4,1.2,0,2,0],
 ['Парная диффузия|Pair diffusion|对扩散',.75,.4,0,5,1],
 ['Кластеризация|Clustering|团簇反应',.12,0,0,7,6],
 ['Взаимодиффузия|Interdiffusion|互扩散',.5,.9,0,1,0],
 ['Граница Si/SiO₂|Si/SiO₂ front|Si/SiO₂ 界面',.6,0,-1.2,1,0],
 ['Фазовое поле|Crystal phase field|结晶相场',.08,0,0,3,4],
 ['Кан — Хиллард|Cahn–Hilliard|卡恩–希利亚德',.1,0,0,1,0,true],
 ['Аллен — Кан|Allen–Cahn|艾伦–卡恩',.15,0,0,2,3],
 ['Нелинейный Пуассон|Nonlinear Poisson|非线性泊松',1,0,0,4,8],
 ['Электронный перенос|Electron drift–diffusion|电子漂移扩散',.7,0,2,1,0],
 ['Амбиполярный перенос|Ambipolar transport|双极输运',.85,.3,-.4,2,0],
 ['Шрёдингер|Schrödinger|薛定谔',.5,0,0,1,5],
 ['Линейная упругость|Linear elasticity|线弹性',2,1,0,0,0],
 ['Течение стекла|Glass flow|玻璃流动',1.8,-.7,0,0,0],
 ['Газ в реакторе|Reactor transport|反应器输运',.5,0,3,1,.5],
 ['Поверхностная диффузия|Surface diffusion|表面扩散',.2,0,0,0,0,true],
 ['Поле проводника|Conductor field|导体电场',.5,2,0,0,0]
];
function sbRun(p){
 const [,a,d,b,c,e,fourth]=sbCases[+p.mode],pi=Math.PI;
 const k=x=>a+d*x,q=x=>c+e*x;
 const exact=x=>1+.2*x+Math.sin(pi*x),slope=x=>.2+pi*Math.cos(pi*x);
 const source=x=>k(x)*pi*pi*Math.sin(pi*x)+(b-d)*slope(x)+q(x)*exact(x);
 const auxSlope=x=>a*pi**3*Math.cos(pi*x)+c*slope(x);
 const auxSource=x=>(a*pi*pi+c)*pi*pi*Math.sin(pi*x);
 const nodes=n=>trGrid(n+1,i=>i/n);
 labCheck(Number.isInteger(p.n)&&Number.isInteger(p.levels)&&p.n*2**(p.levels-1)<=64,'N max ≤ 64');
 // Linear finite elements. Eliminate the Dirichlet node, add Robin
 // flux at the right boundary. Two-point Gauss quadrature per element.
 function assemble(mesh,kk,drift,reaction,load,u,du){
  const n=mesh.length-1,rows=trGrid(n,()=>new Map()),rhs=new Float64Array(n);
  for(let i=0;i<n;i++){
   const h=mesh[i+1]-mesh[i],grad=[-1/h,1/h];
   for(const z of [-1,1]){
    const t=(1+z/Math.sqrt(3))/2,x=mesh[i]+t*h,N=[1-t,t];
    for(let r=0;r<2;r++){
     const row=i+r-1;if(row<0)continue;
     rhs[row]+=h/2*N[r]*load(x,i,t);
     for(let j=0;j<2;j++){
      const v=h/2*(kk(x)*grad[r]*grad[j]+N[r]*(drift*grad[j]+reaction(x)*N[j]));
      const col=i+j-1;
      if(col<0)rhs[row]-=v*u(0);
      else rows[row].set(col,(rows[row].get(col)||0)+v);
     }
    }
   }
  }
  rows[n-1].set(n-1,rows[n-1].get(n-1)+p.robin);
  rhs[n-1]+=kk(1)*du(1)+p.robin*u(1);
  return {rows,rhs};
 }
 function solve(mesh,ilu){
  const history=[],t0=performance.now();
  let nnz=0;
  function block(system,left){
   const {solution,history:h,nnz:nz}=linearSolve(system.rows,system.rhs,{method:'GMRES',scale:!ilu,ilu,tol:p.tol,krylov:mesh.length>33?64:30});
   history.push(...h);nnz+=nz;
   return [left,...solution];
  }
  const v=fourth?block(assemble(mesh,()=>1,0,()=>0,auxSource,source,auxSlope),source(0)):null;
  const load=v?(_,i,t)=>v[i]*(1-t)+v[i+1]*t:source;
  const u=block(assemble(mesh,k,b,q,load,exact,slope),exact(0));
  return {u,v,nnz,ms:performance.now()-t0,history,iterations:history.length-(fourth?2:1)};
 }
 function evaluate(mesh){
  const jac=solve(mesh,false),ilu=solve(mesh,true),u=ilu.u;
  const n=mesh.length-1,h=trGrid(n,i=>mesh[i+1]-mesh[i]);
  const grad=h.map((dx,i)=>(u[i+1]-u[i])/dx);
  const indicator=h.map((dx,i)=>{
   const x=mesh[i]+dx/2;
   const residual=source(x)+(d-b)*grad[i]-q(x)*(u[i]+u[i+1])/2;
   const jump=j=>j>0&&j<n?k(mesh[j])*(grad[j]-grad[j-1]):0;
   const robin=i===n-1?k(1)*(grad[i]-slope(1))+p.robin*(u[n]-exact(1)):0;
   return dx*(robin**2+dx*dx*residual**2+.5*(jump(i)**2+jump(i+1)**2)+(fourth?dx*dx*auxSource(x)**2:0));
  });
  const errors=h.map((dx,i)=>trSum([-1,1].map(z=>{
   const t=(1+z/Math.sqrt(3))/2;
   return dx/2*(u[i]+dx*t*grad[i]-exact(mesh[i]+dx*t))**2;
  })));
  const L2=Math.sqrt(trSum(errors)),gap=Math.max(...u.map((v,i)=>Math.abs(v-jac.u[i])));
  const boundary=Math.abs(k(1)*(grad.at(-1)-slope(1))+p.robin*(u[n]-exact(1)));
  const summary={N:n,L2,boundary,gap,nnz:ilu.nnz,Jacobi:jac.iterations,ILU:ilu.iterations,Jacobi_ms:jac.ms,ILU_ms:ilu.ms};
  return {mesh,summary,indicator,u,jac,ilu};
 }
 let mesh=nodes(p.n),last;
 const rows=[];
 for(let j=0;j<p.levels;j++){
  const r=evaluate(mesh);
  rows.push(r.summary);last=r;
  if(j===p.levels-1)break;
  const ranked=r.indicator.map((v,i)=>({i,v})).sort((a,b)=>b.v-a.v);
  const split=new Set(ranked.slice(0,p.refine==='local'?Math.ceil(ranked.length/2):ranked.length).map(x=>x.i));
  mesh=mesh.flatMap((x,i)=>split.has(i)?[x,(x+mesh[i+1])/2]:[x]);
 }
 const {jac,ilu,u,indicator}=last;
 const history=trGrid(Math.max(jac.history.length,ilu.history.length),i=>({
  i,Jacobi:jac.history[i]==null?null:Math.log10(Math.max(1e-18,jac.history[i])),
  ILU:ilu.history[i]==null?null:Math.log10(Math.max(1e-18,ilu.history[i]))
 }));
 const profile=mesh.map((x,i)=>({x,u:u[i],exact:exact(x),error:u[i]-exact(x),eta:Math.sqrt(indicator[i]||0)}));
 return {rows,profile,history,fourth:!!fourth,coefficients:{a,d,b,c,e},g:k(1)*slope(1)+p.robin*exact(1)};
}

function sbView(r){
 const {a,d,b,c,e}=r.coefficients,v=r.rows.at(-1),t=labText;
 const formula='k = '+a+' + ('+d+')x, b = '+b+', q = '+c+' + '+e+'x';
 return '<p>x ∈ [0, 1] · u* = 1 + 0.2x + sin(πx)<br>'+formula+
  '<br>Lu = −(ku′)′ + bu′ + qu · '+(r.fourth?'−v″ = f, Lu = v, f = −(Lu*)″':'Lu = f, f = Lu*')+
  '<br>u(0) = 1, k(1)u′(1) + βu(1) = '+labNumber(r.g)+'</p>'+
 labMetrics({'N':v.N,'nnz':v.nnz,'L²':v.L2,'max |Δu|':v.gap,'Jacobi':v.Jacobi,'ILU(0)':v.ILU})+
 depCurve(r.profile,'x',['u','exact'],'x','u')+
 depCurve(r.profile,'x',['eta'],'x','η')+
 depCurve(r.rows,'N',['L2','boundary'],'N','ε')+
 depCurve(r.history,'i',['Jacobi','ILU'],'i','log₁₀ ‖r‖/‖f‖')+
 '<small>'+t('Время сборки и решения в мс. Для двух блоков история невязки начинается заново.|Assembly and solve times in ms. Residual restarts for the second block.|组装和求解用时为毫秒。第二个方程组重新计算残差。')+'</small>'+rsTable(r.rows);
}
researchLab({
 name:'solverBench',title:'Проверка решателей|Solver verification|求解器验证',
 hint:'Безразмерные учебные тесты с заданным решением. Для нелинейных и временных задач проверяется один шаг с фиксированными коэффициентами. β задаёт условие Робина справа. Сравнение GMRES с диагональным масштабированием и ILU(0).|Dimensionless manufactured tests. Nonlinear and transient cases use one frozen-coefficient step. β sets the right Robin condition. GMRES with diagonal scaling versus ILU(0).|无量纲制造解测试。非线性及瞬态问题使用单步冻结系数。β 设置右端罗宾条件。比较对角缩放和 ILU(0) 的 GMRES。',
 fields:[['mode','Задача|Problem|问题',sbCases.map(([name],i)=>[String(i),name])],
 ['n','N₀',8,4,16],['levels','Сетки|Grids|网格数',3,2,4],
 ['refine','Сгущение|Refinement|细化',[['uniform','Равномерное|Uniform|均匀'],['local','По невязке|Residual|按残差']]],
 ['robin','β',2,0,50],['tol','GMRES ε',1e-9,1e-11,1e-5]],
 run:sbRun,view:sbView
});
