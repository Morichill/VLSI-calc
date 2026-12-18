'use strict';
nanoLab({name:'quantumCharge',title:'Шрёдингер — Пуассон|Schrödinger–Poisson|薛定谔–泊松',
 hint:'Плёнка Si между электродами с заданными потенциалами. Непроницаемые стенки, ионизованные доноры. Долины Δ₂ и Δ₄, массы в m₀. EF отсчитан от края зоны при нулевом потенциале. Cq при фиксированном спектре. Классическая кривая Больцмана нормирована на тот же листовой заряд. α — смешивание.|Si film with fixed electrode potentials, hard walls and ionized donors. Δ₂ and Δ₄ valleys, masses in m₀. EF relative to zero-potential band edge. Cq at fixed spectrum. Boltzmann profile scaled to equal sheet charge. α controls mixing.|硅膜两端电势固定，无限势垒，施主完全电离。Δ₂ 和 Δ₄ 谷，质量以 m₀ 表示。EF 相对零电势带边。固定能谱计算 Cq。玻尔兹曼曲线归一化到相同面电荷。α 为混合系数。',
 fields:[phTemp,['L','L, nm',9,2,30],['ND','ND, cm⁻³',1e17,0,1e19],['EF','EF, eV',-.07,-.5,.15],['Va','V₁, V',.04,-.3,.3],['Vb','V₂, V',0,-.3,.3],['ml','mℓ',.916,.05,2],['mt','mt',.19,.05,2],['mix','α',.25,.01,.8],['count','N / Δ',6,1,14]],
 run({T,L,ND,EF,Va,Vb,ml,mt,mix,count}){
  const n=96,h=L/n,vt=trKB*T,k=phQ*(h*1e-7)**2/(11.7*phEps),off=Array(n).fill(-1);
  const diag=trGrid(n,i=>i===0||i===n-1?3:2);
  let phi=trGrid(n,i=>Va+(Vb-Va)*(i+.5)/n),last=null,alpha=mix;
  const history=[];
  for(let it=0;it<400;it++){
   const density=Array(n).fill(0),states=[];
   let Ns=0,Cq=0;
   for(const [g,m,md] of [[2,ml,mt],[4,mt,Math.sqrt(ml*mt)]]){
    const DOS=g*md*1e14/(2*Math.PI*nqK);
    const modes=nqModes(phi.map(v=>-v),Array(n).fill(m),h,count);
    modes.forEach(({E,psi},j)=>{
     const u=(EF-E)/vt,sheet=DOS*vt*dvSoft(u),cq=phQ*DOS/(1+Math.exp(-u));
     Ns+=sheet;Cq+=cq;
     states.push({g,j:j+1,E,sheet,cq});
     psi.forEach((v,i)=>density[i]+=sheet*v*v*1e7);
    });
   }
   const next=phTri(off,diag,off,density.map((v,i)=>k*(ND-v)+(i===0?2*Va:i===n-1?2*Vb:0)));
   const error=Math.max(...phi.map((v,i)=>Math.abs(v-next[i])));
   const dE=last?Math.max(...states.map((v,i)=>Math.abs(v.E-last[i].E))):null;
   history.push({it,error,dE,alpha,Ns});
   if(last&&error<1e-7&&dE<1e-8){
    const sheet=trSum(density)*h*1e-7,weights=phi.map(v=>Math.exp(v/vt)),total=trSum(weights);
    const rows=phi.map((v,i)=>({x:(i+.5)*h,phi:v,Ec:-v,n:density[i],classical:Ns*weights[i]/(total*h*1e-7),rho:phQ*(ND-density[i])}));
    const center=nqDot(rows.map(v=>v.x),density)/trSum(density);
    return {rows,history,states,Ns,sheet,Cq,center,error,dE,cutoff:Math.max(...states.filter(v=>v.j===count).map(v=>v.sheet/Ns))};
   }
   if(it&&error>history[it-1].error*1.03)alpha=Math.max(.003,alpha*.55);
   phi=phi.map((v,i)=>v+Math.min(alpha,.025/(error||1))*(next[i]-v));
   last=states;
  }
  labCheck(false,phConvergence);
 },
 view(r){return labMetrics({'Ns, cm⁻²':r.Ns,'∫n dx':r.sheet,'〈x〉, nm':r.center,'Cq, F/cm²':r.Cq,'ΔE, eV':r.dE,'Δφ, V':r.error,'Nlast/Ns':r.cutoff})+
 depCurve(r.rows,'x',['n',['classical','MB']],'nm','cm⁻³',r.center)+depCurve(r.rows,'x',['Ec'],'nm','eV')+
 depCurve(r.history,'it',['error','dE'],'#','V, eV')+
 '<table><tr><th>Δ</th><th>j</th><th>E, eV</th><th>Ns, cm⁻²</th></tr>'+r.states.map(v=>'<tr>'+[v.g,v.j,v.E,v.sheet].map(t=>'<td>'+labNumber(t)+'</td>').join('')+'</tr>').join('')+'</table>'}
});
