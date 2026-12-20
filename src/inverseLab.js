'use strict';
// Each forward map returns the observable and its derivative in physical units.
// The background is additive except for gate work function (oxide thickness term).
const invModels=(()=>{
 const kb=8.617333262e-5;
 const slope=(x,p)=>[p*x,x];
 const length=(x,p)=>{const y=Math.exp(-x/p);return [y,y*x/p**2]};
 const rate=(x,p)=>{const y=Math.exp(-x*p);return [y,-x*y]};
 const arr=(x,p)=>[-p/(kb*x),-1/(kb*x)];
 const reciprocal=(x,p)=>[x/p,-x/p**2];
 const list=[
 ['Активация диффузии|Diffusion activation|扩散激活能','Eₐ, eV','T, K','ln(D/D₀)',950,1400,3.2,1,5,'−p/(kBT)',arr],
 ['Предэкспонента окисления|Oxidation prefactor|氧化前因子','A, nm/s','T, K','v, nm/s',900,1300,1e5,1e3,3e5,'p exp(−1 eV/kBT)',(x,p)=>slope(Math.exp(-1/(kb*x)),p)],
 ['Сегрегация Ge|Ge segregation|Ge 偏析','L, nm','z, nm','C/C₀',0,40,9,1,40,'exp(−z/p)',length],
 ['Прилипание|Sticking|黏附','s','F/N','θ',0,6,.42,.001,1,'1 − exp(−pF/N)',(x,p)=>[1-Math.exp(-p*x),x*Math.exp(-p*x)]],
 ['Десорбция|Desorption|解吸','k, s⁻¹','t, s','θ/θ₀',0,50,.08,.005,.4,'exp(−pt)',rate],
 ['Карбидизация|Carbonization|碳化','v, nm/s','t, s','d, nm',0,90,.7,.01,3,'pt',slope],
 ['Боковой захват|Lateral capture|横向捕获','k','h, nm','Δx, nm',0,250,.35,.01,1.5,'ph',slope],
 ['Релаксация дислокаций|Dislocation relaxation|位错弛豫','L, µm','z, µm','ρ/ρ₀',0,8,2,.1,10,'exp(−z/p)',length],
 ['Анизотропия зёрен|Grain anisotropy|晶粒各向异性','a','φ, °','v/v₀',0,90,.24,-.9,.9,'1 + p cos(4φ)',(x,p)=>{const c=Math.cos(x*Math.PI/45);return [1+p*c,c]}],
 ['Поверхностная рекомбинация|Surface recombination|表面复合','S, cm/s','W, µm','1/τ, s⁻¹',50,500,450,0,2000,'2p/W',(x,p)=>slope(2e4/x,p)],
 ['Время жизни|Carrier lifetime|载流子寿命','τ, µs','t, µs','Δn/Δn₀',0,200,45,2,200,'exp(−t/p)',length],
 ['Плотность ловушек|Trap density|陷阱密度','Nₜ, cm⁻³','v, cm/s','1/τ, s⁻¹',2e6,2e7,2e13,1e11,1e14,'p σv, σ = 10⁻¹⁵ cm²',(x,p)=>slope(1e-15*x,p)],
 ['Заряд оксида|Oxide charge|氧化层电荷','Nₒₓ, cm⁻²','t ox, nm','ΔV, V',2,80,2e11,-1e12,1e12,'−qp t/εₒₓ',(x,p)=>slope(-1.602176634e-19*x*1e-7/3.453e-13,p)],
 ['Работа выхода затвора|Gate work function|栅功函数','Φ, eV','t ox, nm','Vfb, V',2,60,4.6,3,6,'p − 4.1 + B t/60',(x,p)=>[p-4.1,1]],
 ['Барьер Шоттки|Schottky barrier|肖特基势垒','Φ, eV','T, K','ln(Js/A*T²)',260,450,.72,.1,1.5,'−p/(kBT)',arr],
 ['Контактное сопротивление|Contact resistivity|接触电阻率','ρc, Ω cm²','A, µm²','R, Ω',2,100,2e-6,1e-9,1e-5,'p/A',(x,p)=>slope(1e8/x,p)],
 ['Теплоотдача|Heat transfer|换热','h, W/(m² K)','q, W/m²','ΔT, K',100,3000,70,10,500,'q/p',reciprocal],
 ['Тепловая граница|Boundary conductance|界面热导','G, MW/(m² K)','q, MW/m²','ΔT, K',1,200,85,5,500,'q/p',reciprocal],
 ['Оптическая толщина|Optical thickness|光学厚度','nd, nm','λ, nm','R',400,950,620,50,1800,'0.5 + 0.35 cos(4πp/λ)',(x,p)=>{const w=4*Math.PI/x;return [.5+.35*Math.cos(w*p),-.35*w*Math.sin(w*p)]}],
 ['Остаточное напряжение|Residual stress|残余应力','σ, MPa','t, nm','κ, m⁻¹',20,500,-230,-1000,1000,'6pt/(M h²), M = 180 GPa, h = 500 µm',(x,p)=>slope(6e-3*x/(180e9*(500e-6)**2),p)]
 ];
 return list.map(([name,parameter,X,Y,left,right,truth,lo,hi,formula,forward],i)=>({
  name,parameter,X,Y,left,right,truth,lo,hi,formula,forward,background:i===13?x=>x/60:()=>1
 }));
})();
function invSample(m,seed,noise){
 const rng=rsRandom(seed),grid=trGrid(17,i=>m.left+(m.right-m.left)*(i+1)/18);
 const y=grid.map(x=>m.forward(x,m.truth)[0]);
 const amplitude=Math.max(...y)-Math.min(...y)||Math.abs(y[0]);
 const B=.04*amplitude;
 return {B,points:grid.map((x,i)=>{
  const s=noise*amplitude*(1+.2*(i%3));
  return [x,y[i]+B*m.background(x)+s*rsNormal(rng),s];
 })};
}
function invRun(p){
 const m=invModels[+p.mode],span=p.hi-p.lo,free=p.background==='fit';
 labCheck(Number.isInteger(p.seed)&&p.lo>=m.lo&&p.hi<=m.hi&&span>0,'p min / p max');
 const simulation=!p.data.trim(),sample=simulation?invSample(m,p.seed,p.noise):null;
 const data=sample?sample.points:labNumericLines(p.data,3);
 labCheck(data.length>=3&&data.length<=500&&data.every(([x,y,s])=>x>=m.left&&x<=m.right&&s>0),
  '3 ≤ N ≤ 500 · σ > 0 · '+m.left+' ≤ x ≤ '+m.right);
 data.sort((a,b)=>a[0]-b[0]);
 const obs=data.map(([x,y,s])=>({x,y,s,h:m.background(x)}));
 const C=trSum(obs.map(r=>(r.h/r.s)**2));
 // Eliminate the linear nuisance coefficient exactly for each target value.
 function evaluate(u){
  const parameter=p.lo+u*span;
  let A=0,H=0,rhs=0;
  const samples=obs.map(({x,y,s,h})=>{
   const [f,d]=m.forward(x,parameter),j=d*span/s;
   A+=j*j;H+=j*h/s;rhs+=(y-f)*h/s**2;
   return {f,j};
  });
  const B=free?rhs/C:p.fixed;
  let chi=0,gradient=0;
  const rows=samples.map(({f,j},i)=>{
   const {x,y,s,h}=obs[i],fit=f+B*h,z=(fit-y)/s;
   chi+=z*z;gradient+=2*j*z;
   return {x,y,s,fit,z};
  });
  return {u,parameter,B,A,H,chi,gradient,rows};
 }
 // Retain scalar profile entries only, even for long CSV series.
 const grid=trGrid(161,i=>{
  const {rows,...point}=evaluate(i/160);
  return point;
 });
 // Starts explore distinct basins. Backtracking keeps each step downhill.
 function descend(start){
  let r=evaluate(start.u);
  for(let iter=0;iter<80;iter++){
   const curvature=free?r.A-r.H*r.H/C:r.A;
   if(curvature<=1e-12*r.A||!curvature)break;
   let du=Math.max(-.1,Math.min(.1,-r.gradient/(2*curvature)));
   let next=r;
   for(let j=0;j<24;j++){
    const u=Math.max(0,Math.min(1,r.u+du));
    if(Math.abs(u-r.u)<1e-12)break;
    const trial=evaluate(u);
    if(trial.chi<r.chi){next=trial;break}
    du*=.5;
   }
   if(next===r)break;
   r=next;
  }
  return r;
 }
 const min=(a,b)=>a.chi<b.chi?a:b;
 const starts=[...trGrid(7,i=>grid[8+i*24]),grid.reduce(min)];
 const fits=starts.map(descend),best=fits.reduce(min);
 const {A,H,parameter,B,chi,rows}=best;
 const info=free?A-H*H/C:A;
 const identifiable=A>0&&info>1e-10*A;
 const correlation=A>0?-H/Math.sqrt(A*C):null;
 const sigma=identifiable?span/Math.sqrt(info):null;
 const profile=[...grid,best].sort((a,b)=>a.u-b.u).map(v=>({p:v.parameter,delta:v.chi-chi,B:v.B}));
 const probe=Math.max(.001,Math.min(.999,best.u+.0005)),eps=1e-6;
 const central=(evaluate(probe+eps).chi-evaluate(probe-eps).chi)/(2*eps);
 const analytic=evaluate(probe).gradient;
 const gradientError=Math.abs(analytic-central)/Math.max(1,Math.abs(central),Math.abs(analytic));
 const s=data.map(r=>r[2]).sort((a,b)=>a-b)[Math.floor(data.length/2)];
 const candidates=trGrid(101,i=>{
  const x=m.left+(m.right-m.left)*i/100,j=m.forward(x,parameter)[1]*span/s,h=m.background(x)/s;
  const gain=free?(j-H*h/C)**2/(1+h*h/C):j*j;
  return {x,gain};
 });
 const next=candidates.reduce((a,b)=>a.gain>b.gain?a:b);
 return {rows,parameter,B,chi,profile,identifiable,correlation,sigma,
  fixedSigma:A>0?span/Math.sqrt(A):null,truth:simulation?m.truth:null,referenceB:sample?.B??null,
  edge:best.u<1e-8||best.u>1-1e-8,gradientError,central,analytic,probe,candidates,next,s,
  starts:fits.map((v,i)=>({initial:starts[i].parameter,p:v.parameter,B:v.B,chi:v.chi}))};
}

function invView(r){
 const t=labText,m=invModels[+r.input.mode];
 const series=r.rows[0].x===r.rows.at(-1).x?
  depCurve(r.rows.map((v,i)=>({...v,i})),'i',['y','fit'],'#',m.Y):
  depCurve(r.rows,'x',[['y',t('Опыт|Observed|观测')],['fit',t('Подгонка|Fit|拟合')]],m.X,m.Y);
 const warning=!r.identifiable?t('Параметр неотделим от фона или отклик нечувствителен.|Parameter confounded with background or zero sensitivity.|参数与背景混淆或灵敏度为零。'):
 r.edge?t('Минимум на границе диапазона.|Minimum at search boundary.|最小值在边界。'):'';
 return '<p>'+m.formula+(m===invModels[13]?'':' + B')+' · '+m.X+' → '+m.Y+'</p>'+
 (warning?'<p role="alert">'+warning+'</p>':'')+
 labMetrics({[m.parameter]:r.identifiable?r.parameter:null,'B':r.B,'χ²':r.chi,
  [t('Эталон|Reference|参考值')]:r.truth,'B₀':r.referenceB,'σ p':r.sigma,'σ p (B const)':r.fixedSigma,'ρ(p, B)':r.correlation})+
 series+
 depCurve(r.profile,'p',['delta'],m.parameter,'Δχ²',r.parameter)+
 labMetrics({[t('Следующий X|Next X|下一个 X')]:r.next.x,'σ Y':r.s,'ΔI':r.next.gain})+
 depCurve(r.candidates,'x',['gain'],m.X,'ΔI',r.next.x)+
 labMetrics({'u':r.probe,'∂χ²/∂u':r.analytic,'Δχ²/Δu':r.central,'ε':r.gradientError})+
 '<details><summary>'+t('Стартовые точки|Initial values|初始值')+'</summary>'+rsTable(r.starts)+'</details>';
}
researchLab({
 name:'inverse',title:'Обратные задачи|Inverse problems|反问题',
 hint:'Пустой CSV создаёт зашумлённый эталон. Для своих данных укажите X, Y, σ без заголовка. B — фон. Оценки σ и корреляции локальные. При смене задачи проверьте единицы CSV.|Empty CSV generates a noisy reference. Supply X, Y, σ without headers. B is background. Local σ and correlation. Check CSV units when changing tasks.|空 CSV 生成带噪参考。输入无表头 X、Y、σ。B 为背景。标准差和相关性为局部估计。切换任务时检查单位。',
 fields:[['mode','Параметр|Parameter|参数',invModels.map((m,i)=>[String(i),m.name])],
 ['lo','p min',1,-1e15,1e15],['hi','p max',5,-1e15,1e15],
 ['background','Фон|Background|背景',[['fit','Оценить|Fit|拟合'],['fixed','Задать|Fix|固定']]],
 ['fixed','B',0,-1e25,1e25],['noise','σ / ΔY',.01,.0001,.3],rsSeed,['data','CSV · X, Y, σ','']],
 file:'data',run:invRun,view:invView,
 setup({id}){
  const el=k=>$(id(k));
  function update(){
   const m=invModels[+el('mode').value];
   el('lo').value=m.lo;el('hi').value=m.hi;
   el('data').parentElement.firstChild.textContent='CSV · '+m.X+' ['+m.left+' … '+m.right+'] · '+m.Y+' · σ';
  }
  el('mode').onchange=update;update();
  el('background').onchange=()=>{el('fixed').disabled=el('background').value!=='fixed'};
  el('background').onchange();
 }
});
