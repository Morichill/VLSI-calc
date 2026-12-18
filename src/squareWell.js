'use strict';
nanoLab({name:'squareWell',title:'Квантовая яма|Quantum well|量子阱',
 hint:'Массы в m₀. В конечной яме внешние стенки отстоят от границ на b. Контролируйте вероятность в хвостах и сходимость при увеличении b. В спектре показаны только связанные уровни ниже барьера. S — матрица скалярных произведений.|Masses in m₀. Finite well has outer walls at distance b. Check tail probability and convergence as b increases. Only bound levels below the barrier are shown. S is the overlap matrix.|质量以 m₀ 表示。有限势阱两侧外壁距离为 b。增大 b 检查尾部概率和收敛性。仅显示势垒以下的束缚能级。S 为重叠矩阵。',
 fields:[['wall','Стенки|Walls|势垒',[['finite','Конечные|Finite|有限'],['hard','∞']]],['L','L, nm',10,1,50],['V','V₀, eV',.35,.005,5],['b','b, nm',12,1,60],['m','m',.067,.01,2],['mb','mb',.092,.01,2],nqCount],
 run({wall,L,V,b,m,mb,count}){
  const hard=wall==='hard';
  function profile(width,full){
   const h=width/160,pad=hard?0:Math.max(8,Math.round(b/h));
   labCheck(pad<=2400,'Сократите b относительно L.|Reduce b relative to L.|减小 b 与 L 的比值。');
   const x=trGrid(160+2*pad,i=>(i-pad+.5)*h);
   const pot=x.map(t=>t<0||t>width?V:0);
   const modes=nqModes(pot,pot.map(v=>v?mb:m),h,count,full,hard?Infinity:V);
   return {h,x,pot,modes,pad};
  }
  const {h,x,pot,modes,pad}=profile(L,true);
  labCheck(modes.length,'Нет связанного уровня. Увеличьте b или V₀.|No bound state. Increase b or V₀.|无束缚态，请增大 b 或 V₀。');
  const S=modes.map(v=>modes.map(w=>nqDot(v.psi,w.psi)*h));
  const levels=modes.map(({E,psi,residual})=>({E,residual,tail:h*trSum(psi.map((v,i)=>pot[i]?v*v:0)),decay:hard?0:Math.sqrt(nqK/(mb*(V-E)))}));
  const rows=x.map((x,i)=>{
   const r={x,V:pot[i]};
   modes.forEach(({psi,E},j)=>{r['E'+j]=E;r['ψ'+j]=psi[i];r['P'+j]=psi[i]**2});
   return r;
  });
  const spectrum=trGrid(25,i=>{
   const width=L*(.6+i/30),v=profile(width,false);
   return Object.fromEntries([['L',width],...v.modes.map((q,j)=>['E'+j,q.E])]);
  });
  return {rows,levels,S,spectrum,h,pad:pad*h};
 },
 view(r){const keys=k=>r.levels.map((_,j)=>[k+j,k+(j+1)]);
 return r.levels.map((v,i)=>labMetrics({['E'+(i+1)+', eV']:v.E,'P out':v.tail,'δ, nm':v.decay,'Sii':r.S[i][i]})).join('')+
 depCurve(r.rows,'x',['V',...keys('E')],'nm','eV')+depCurve(r.rows,'x',keys('ψ'),'nm','nm⁻¹ᐟ²')+depCurve(r.rows,'x',keys('P'),'nm','nm⁻¹')+
 depCurve(r.spectrum,'L',keys('E'),'L, nm','eV',r.input.L)+'<h4>S</h4><table>'+r.S.map(row=>'<tr>'+row.map(x=>'<td>'+labNumber(x)+'</td>').join('')+'</tr>').join('')+'</table>'}
});
