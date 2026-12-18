'use strict';
physicsLab({name:'trapRates',title:'Рекомбинация|Recombination|复合',
 hint:'Равномерный слой Si. Один уровень на строку, энергия от Ei (эВ), τn и τp (мкс), Nt (см⁻³). Время жизни делится на 1+N/Nᵣ. f₀ — начальное заполнение. δ удаляет долю равновесных носителей до инжекции Δ. S одинаково с двух сторон. Потери на единицу площади за секунду.|Uniform Si layer. One level per line, energy from Ei (eV), τn and τp (µs), Nt (cm⁻³). Lifetimes divided by 1+N/Nᵣ. f₀ initial occupancy. δ removes a fraction of equilibrium carriers before injection Δ. Equal S at both surfaces. Loss per area per second.|均匀硅层。每行一个能级，依次为相对 Ei 的能量 (eV)、τn 和 τp (µs)、Nt (cm⁻³)。寿命除以 1+N/Nᵣ。f₀ 初始占据率。注入 Δ 前移除平衡载流子比例 δ。两面 S 相同。损耗为每秒每单位面积。',
 fields:[phTemp,['N','ND, cm⁻³',1e16,0,1e20],['ref','Nᵣ, cm⁻³',1e17,1e12,1e21],['delta','Δ, cm⁻³',1e14,0,1e21],['remove','δ',0,0,1],['W','W, µm',100,.01,1e4],['S','S, cm/s',10,0,1e7],['B','B, cm³/s',4.73e-15,0,1e-8],['Cn','Cn, cm⁶/s',2.8e-31,0,1e-25],['Cp','Cp, cm⁶/s',9.9e-32,0,1e-25],['f0','f₀',0,0,1],['duration','t, µs',1,.00001,1e5],['data','Et−Ei, τn, τp, Nt','0 100 50 1e12\n0.18 500 200 1e13']],
 run({T,N,ref,delta,remove,W,S,B,Cn,Cp,f0,duration,data}){
  const {Eg,ni}=phSi(T),vt=trKB*T,n0=N/2+Math.hypot(N/2,ni),p0=ni*ni/n0,w=W*1e-4;
  const levels=labNumericLines(data,4);
  labCheck(levels.length&&levels.length<=8);
  const traps=levels.map(([E,tn,tp,Nt])=>{
    labCheck(Math.abs(E)<Eg/2&&[tn,tp,Nt].every(v=>v>0&&v<=1e22));
    return {E,tn:tn*1e-6/(1+N/ref),tp:tp*1e-6/(1+N/ref),Nt,n1:ni*Math.exp(E/vt),p1:ni*Math.exp(-E/vt)};
  });
  function rates(excess,loss){
    const n=n0*(1-loss)+excess,p=p0*(1-loss)+excess;
    const drive=excess*((n0+p0)*(1-loss)+excess)-ni*ni*loss*(2-loss);
    const partial=traps.map(({tn,tp,n1,p1})=>drive/(tp*(n+n1)+tn*(p+p1)));
    const SRH=trSum(partial),Auger=(Cn*n+Cp*p)*drive,rad=B*drive,surface=2*S/w*drive/(n+p+2*ni);
    const total=SRH+Auger+rad+surface;
    return {n,p,partial,SRH,Auger,rad,surface,total,R:Math.max(total,0),G:Math.max(-total,0),tau:!loss&&total>0?excess/total:null};
  }
  const point=rates(delta,remove),area={};
  for(const k of ['SRH','Auger','rad','surface'])area[k]=w*point[k];
  const kinetics=traps.map(({tn,tp,n1,p1,Nt})=>{
    const fill=(point.n/tn+p1/tp)/Nt,empty=(point.p/tp+n1/tn)/Nt;
    return {steady:fill/(fill+empty),rate:fill+empty};
  });
  const rows=trGrid(121,i=>{
    const t=duration*(i/120)**4,row={t};
    kinetics.forEach(({steady,rate},j)=>row['f'+(j+1)]=steady+(f0-steady)*Math.exp(-rate*t*1e-6));
    return row;
  });
  const sweep=trGrid(101,i=>{const lg=8+.13*i;return {lg,...rates(10**lg,0)}});
  return {rows,traps,kinetics,point,area,sweep};
 },
 view(r){const v=r.point;return labMetrics({'R, cm⁻³/s':v.R,G:v.G,'τ, s':v.tau})+'<h4>cm⁻² s⁻¹</h4>'+labMetrics(r.area)+
 depCurve(r.sweep,'lg',['tau'],'lg Δ','τ, s')+depCurve(r.rows,'t',r.traps.map((_,j)=>'f'+(j+1)),'µs','f')}
});
