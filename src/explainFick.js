'use strict';
courseLab({name:'explainFick',title:'Формула и сетка|Equation and grid|公式与网格',
 hint:'Постоянный D, полупространство, отражающая граница. При β ≠ 0 численная модель использует D(1+βC/C₀). Выберите узел на графике.|Constant D, half-space and reflecting surface. At nonzero β the solver uses D(1+βC/C₀). Pick a graph node.|恒定 D，半无限体和反射边界。β 非零时采用 D(1+βC/C₀)。请选择曲线节点。',
 fields:[['D','D, cm²/s',1e-12,1e-20,1e-6],['Q','Q, cm⁻²',1e14,1,1e20],['t','t, s',100,1e-4,1e6],['beta','β',0,0,10],
 ['node','i',6,1,39],['steps','N',50,1,500]],
 run({D,Q,t,beta,node,steps}){
  labCheck(Number.isInteger(node)&&Number.isInteger(steps));
  const dx=Math.sqrt(D*t)/5,dt=.4*dx*dx/D/(1+beta),alpha=D*dt/dx**2;
  const exact=(i,time)=>Q/Math.sqrt(Math.PI*D*time)*Math.exp(-((i*dx)**2)/(4*D*time));
  let v=trGrid(101,i=>exact(i,t)),step;
  for(let k=0;k<steps;k++){
   const flux=v.slice(1).map((y,i)=>(y-v[i])*(1+beta*(y+v[i])/(2*exact(0,t))));
   step={before:v[node],left:flux[node-1],right:flux[node],alpha};
   const prev=v;
   v=v.map((y,i)=>y+alpha*((flux[i]??-flux[i-1])-(flux[i-1]??-flux[i])));
   if(!beta)diffusionInterior(prev,v,alpha,platformStencil);
   step.after=v[node];
  }
  const time=t+dt*steps,rows=trGrid(41,i=>({i,x:i*dx*1e4,exact:exact(i,time),numeric:v[i],start:exact(i,t)}));
  return {rows,time,dx,dt,step};
 },
 view(r){
  const terms={D:'Коэффициент диффузии|Diffusivity|扩散系数',Q:'Доза|Dose|剂量',C:'Концентрация|Concentration|浓度',x:'Глубина|Depth|深度',t:'Время|Time|时间',q:'Элементарный заряд|Elementary charge|元电荷'};
  const render=i=>{
   const v=r.rows[i];return labMetrics({i,'x, µm':v.x,'t, s':r.time,'D, cm²/s':r.input.D,'Q, cm⁻²':r.input.Q,'C, cm⁻³':v.exact,'qC, C/cm³':phQ*v.exact})+
    '<p>C = '+labNumber(r.input.Q)+' / √(π × '+labNumber(r.input.D)+' × '+labNumber(r.time)+') × exp(−('+labNumber(v.x*1e-4)+')² / (4Dt)) = '+labNumber(v.exact)+' cm⁻³</p>';
  };
  $('sheetResult').onclick=e=>{
   const svg=e.target.closest('svg');if(!svg)return;
   const x=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse()).x;
   $('fickPoint').innerHTML=render(Math.max(0,Math.min(40,Math.round((x-86)*40/660))));
  };
  const term=k=>'<abbr tabindex="0" title="'+esc(labText(terms[k]))+'">'+k+'</abbr>';
  return depCurve(r.rows,'x',['start','exact','numeric'],'µm','cm⁻³',r.rows[r.input.node].x)+
   '<details open><summary>'+term('C')+' = '+term('Q')+' / √(π'+term('D')+term('t')+') exp(−'+term('x')+'²/4Dt)</summary><div id="fickPoint">'+render(r.input.node)+'</div></details>'+
   '<p>Cᵢ → Cᵢ + α (right − left)</p>'+labMetrics({...r.step,'Δt, s':r.dt,'Δx, cm':r.dx})+
   Object.entries(terms).map(([k,s])=>'<details><summary>'+term(k)+'</summary>'+labText(s)+'</details>').join('')+
   '<a href="https://physics.nist.gov/cuu/pdf/JPCRD2022CODATA.pdf#page=44" target="_blank" rel="noopener">q · CODATA 2022</a>';
 }
});
