'use strict';
physicsLab({
 name:'poissonFV',title:'Электростатика|Electrostatics|静电学',
 hint:'Два плоских слоя. Между ними листовой заряд σ либо тонкий изолированный электрод с заданным полным зарядом Qf. Опора V₀ слева, ΔV справа. Площадь S. ρ — равномерный объёмный заряд в диэлектрике. E и D вычисляются на гранях по оси x.|Two planar layers separated by sheet charge σ or a floating foil of total charge Qf. Left reference V₀, right bias ΔV. Area S and uniform bulk charge ρ. Face fields E and D along x.|两个平面层之间设置面电荷 σ 或总电荷 Qf 的浮置电极。左侧参考 V₀，右侧偏压 ΔV。面积 S，均匀体电荷 ρ。沿 x 在面上计算 E 和 D。',
 fields:[['a','d₁, µm',.4,.001,100],['b','d₂, µm',.6,.001,100],['e1','εᵣ₁',3.9,1,100],['e2','εᵣ₂',11.7,1,100],['S','S, µm²',100,.01,1e8],['ref','V₀, V',0,-500,500],['bias','ΔV, V',1,-500,500],['rho','ρ, C/m³',0,-1e5,1e5],['mode','Граница|Interface|界面',[['sheet','Лист|Sheet|面电荷'],['gate','Плавающий|Floating|浮置']]],['sigma','σ, µC/m²',0,-1e5,1e5],['Q','Qf, fC',0,-1e5,1e5]],
 run({a,b,e1,e2,S,ref,bias,rho,mode,sigma,Q}){
   const area=S*1e-12,charge=mode==='sheet'?sigma*1e-6:Q*1e-15/area;
   const n=160,m=n/2,h=trGrid(n,i=>(i<m?a:b)*1e-6/m);
   const k=h.map((d,i)=>phEps*100*(i<m?e1:e2)/d);
   const l=[],u=[],diag=[],rhs=[];
   for(let i=1;i<n;i++){
     l.push(-k[i-1]);u.push(-k[i]);diag.push(k[i-1]+k[i]);
     rhs.push(rho*(h[i-1]+h[i])/2+(i===m?charge:0)+(i===n-1?bias*k[i]:0));
   }
   const V=[0,...phTri(l,diag,u,rhs),bias];
   let x=0,energy=0;
   const rows=h.map((d,i)=>{
     const E=(V[i]-V[i+1])/d,D=E*d*k[i];
     const q={x:(x+d/2)*1e6,V:ref+(V[i]+V[i+1])/2,E,D};
     energy+=.5*E*D*d*area;x+=d;return q;
   });
   const left=area*(rows[0].D-rho*h[0]/2),right=area*(-rows.at(-1).D-rho*h.at(-1)/2);
   const bulk=area*x*rho,internal=charge*area,gauss=left+right+bulk+internal;
   const gateLeft=-area*(rows[m-1].D+rho*h[m-1]/2),gateRight=area*(rows[m].D-rho*h[m]/2);
   return {rows,Vf:ref+V[m],left,right,bulk,internal,energy,gauss,gateLeft,gateRight};
 },
 view(r){return labMetrics({'V*, V':r.Vf,'Q₁, C':r.left,'Q₂, C':r.right,'Q*, C':r.internal,'Qρ, C':r.bulk,'W, J':r.energy,'ΣQ, C':r.gauss})+
   trProfile(r.rows,['V'],'V',r.input.a)+trProfile(r.rows,['E'],'V/m')+trProfile(r.rows,['D'],'C/m²')}
});
