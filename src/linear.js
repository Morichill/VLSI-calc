'use strict';
Object.assign(strings,{
 matrixLab:'Линейная система|Linear system|线性系统',solveFail:'Нет сходимости. Проверьте допуск, K и выбранный метод.|No convergence. Check tolerance, K and method.|未收敛。请检查容差、K 与方法。',
 zeroPivot:'Нулевой диагональный элемент или опорный элемент|Zero diagonal or pivot|零对角元或主元',
 scaleRows:'Масштабирование|Scaling|缩放',dualSystem:'Свободные и связанные частицы|Free and bound particles|自由与束缚粒子',
 matrixHelp:'Один неявный шаг до t. Обратимый захват с обеими константами 0,5 с⁻¹ добавляет второй блок неизвестных. Для CG задайте K = 1. Показывается относительная невязка исходной системы. Оценка памяти для чисел и индексов без накладных расходов JS.|Single implicit step to t. Reversible trapping at 0.5 s⁻¹ each way adds a second block. CG requires K = 1. Residuals use the original system. Storage estimates exclude JS overhead.|单步隐式求解到 t。双向速率均为 0.5 s⁻¹ 的可逆俘获增加第二组未知量。CG 要求 K = 1。显示原系统相对残差，存储估计不含 JS 开销。'
});
function packCSR(rows){
  const n=rows.length,ptr=new Int32Array(n+1),col=[],val=[];
  rows.forEach((r,i)=>{
    for(const [j,v] of [...r].sort((a,b)=>a[0]-b[0])){
      if(!Number.isFinite(v)||j<0||j>=n)throw Error('solveFail');
      if(v!==0){col.push(j);val.push(v)}
    }
    ptr[i+1]=val.length;
  });
  return {n,ptr,col:Int32Array.from(col),val:Float64Array.from(val)};
}
function csrApply({n,ptr,col,val},x){
  const out=new Float64Array(n);
  for(let i=0;i<n;i++)for(let k=ptr[i];k<ptr[i+1];k++)out[i]+=val[k]*x[col[k]];
  return out;
}
// For this diffusion operator I - dt L is an M-matrix. No row pivoting.
// ILU(0) restricts the update to the existing nonzero pattern.
function sparseFactors(rows,incomplete){
  const lu=rows.map(r=>new Map(r)),n=lu.length;
  for(let j=0;j<n;j++){
    const pivot=lu[j].get(j);
    if(!Number.isFinite(pivot)||Math.abs(pivot)<1e-30)throw Error('zeroPivot');
    for(let i=j+1;i<n;i++){
      if(!lu[i].has(j))continue;
      const a=lu[i].get(j)/pivot;
      lu[i].set(j,a);
      for(const [k,v] of lu[j])if(k>j&&(!incomplete||lu[i].has(k)))lu[i].set(k,(lu[i].get(k)||0)-a*v);
    }
  }
  return b=>{
    const x=Float64Array.from(b);
    for(let i=0;i<n;i++)for(const [j,v] of lu[i])if(j<i)x[i]-=v*x[j];
    for(let i=n-1;i>=0;i--){
      for(const [j,v] of lu[i])if(j>i)x[i]-=v*x[j];
      x[i]/=lu[i].get(i);
    }
    return x;
  };
}
function linearSolve(rows,rhs,{method='LU',scale=false,ilu=false,tol=1e-9,krylov=30}={}){
  const n=rows.length,original=packCSR(rows),history=[];
  const weights=rows.map((r,i)=>{
    const d=r.get(i);
    if(!d)throw Error('zeroPivot');
    if(method==='CG'&&(d<=0||[...r].some(([j,v])=>v!==(rows[j].get(i)||0))))throw Error('solveFail');
    return scale?1/Math.sqrt(Math.abs(d)):1;
  });
  const mat=rows.map((r,i)=>new Map([...r].map(([j,v])=>[j,v*weights[i]*weights[j]])));
  const b=Float64Array.from(rhs,(v,i)=>v*weights[i]),a=packCSR(mat);
  const multiply=x=>csrApply(a,x),dot=(x,y)=>x.reduce((s,v,i)=>s+v*y[i],0);
  const norm=x=>Math.sqrt(dot(x,x)),size=norm(rhs)||1;
  const diff=(v,w)=>v.map((z,i)=>z-w[i]);
  function axpy(x,r,y){for(let i=0;i<n;i++)x[i]+=r*y[i]}
  let x=new Float64Array(n),solution;
  function check(){
    solution=x.map((v,i)=>v*weights[i]);
    const res=norm(diff(rhs,csrApply(original,solution)))/size;
    if(!Number.isFinite(res))throw Error('solveFail');
    history.push(res);
    return res<=tol;
  }
  const result=()=>({solution,history,nnz:a.val.length});
  if(check())return result();
  if(method==='LU'){
    x=sparseFactors(mat,false)(b);
    if(check())return result();
    throw Error('solveFail');
  }
  const pre=ilu?sparseFactors(mat,true):z=>z.slice();
  if(method==='CG'){
    let r=b.slice(),p=pre(r),rho=dot(r,p);
    for(let j=0;j<4*n;j++){
      const q=multiply(p),den=dot(p,q);
      if(den<=0)break;
      axpy(x,rho/den,p);axpy(r,-rho/den,q);
      if(check())return result();
      const z=pre(r),next=dot(r,z);
      axpy(z,next/rho,p);p=z;rho=next;
    }
  }else if(method==='GMRES'){
    const m=Math.min(n,krylov);
    for(let restart=0;restart<40;restart++){
      const base=x.slice(),r=pre(diff(b,multiply(x))),beta=norm(r);
      const v=[r.map(t=>t/beta)],h=[],cs=[],sn=[],g=new Float64Array(m+1);
      g[0]=beta;
      for(let j=0;j<m;j++){
        const w=pre(multiply(v[j])),col=new Float64Array(m+1);
        h.push(col);
        for(let i=0;i<=j;i++){col[i]=dot(w,v[i]);axpy(w,-col[i],v[i])}
        const sub=norm(w);col[j+1]=sub;
        if(sub>0)v.push(w.map(t=>t/sub));
        for(let i=0;i<j;i++){
          const u=col[i],z=col[i+1];
          col[i]=cs[i]*u+sn[i]*z;col[i+1]=cs[i]*z-sn[i]*u;
        }
        const den=Math.hypot(col[j],sub);
        if(!den)throw Error('solveFail');
        cs[j]=col[j]/den;sn[j]=sub/den;col[j]=den;
        g[j+1]=-sn[j]*g[j];g[j]*=cs[j];
        const y=g.slice();x=base.slice();
        for(let i=j;i>=0;i--){
          for(let k=i+1;k<=j;k++)y[i]-=h[k][i]*y[k];
          y[i]/=h[i][i];axpy(x,y[i],v[i]);
        }
        if(check())return result();
        if(!sub)break;
      }
    }
  }
  throw Error('solveFail');
}
function diffusionMatrix(sys,dual){
  const {initial,rows,source,T}=sys,n=rows.length,b=source(T);
  const rhs=initial.map((v,i)=>v+T*b[i]);
  const jac=rows.map((r,i)=>{
    const row=new Map([...r].map(([j,v])=>[j,-v*T]));
    row.set(i,1+row.get(i)+(dual ? .5*T : 0));
    if(dual)row.set(i+n,-.5*T);
    return row;
  });
  if(dual)for(let i=0;i<n;i++){
    jac.push(new Map([[i,-.5*T],[i+n,1+.5*T]]));rhs.push(0);
  }
  return {jac,rhs};
}
function linearLabOptions(){
  return '<details id="matrixPanel"><summary>'+tr('matrixLab')+'</summary><small>'+tr('matrixHelp')+'</small><div class="measureTools"><select id="linMethod"><option>LU</option><option>CG</option><option>GMRES</option></select>'+checkBox('linScale',tr('scaleRows'),true)+checkBox('linIlu','ILU(0)',false)+checkBox('linDual',tr('dualSystem'),true)+'<button id="linRun">'+tr('matrixLab')+'</button><span id="linSize"></span></div></details>';
}
function linearMemory(){
  const n=+$('bc_n').value*($('linDual').checked?2:1);
  $('linSize').textContent=n>=4&&n<=320?'CSR ≤ '+(12*n*5+4*(n+1))+' B · LU ≤ '+(12*n*n+4*(n+1))+' B':'';
  $('linIlu').disabled=$('linMethod').value==='LU';
}
function solveLinearLab(sys){
  const dual=$('linDual').checked,{jac,rhs}=diffusionMatrix(sys,dual),n=sys.initial.length;
  const {solution,history,nnz}=linearSolve(jac,rhs,{method:$('linMethod').value,scale:$('linScale').checked,ilu:$('linIlu').checked});
  const trace=history.map((v,i)=>(55+650*i/(history.length-1||1))+','+(18-9*Math.log10(Math.max(1e-16,v)))).join(' ');
  $('bcResult').innerHTML='<p>N = '+jac.length+' · nnz = '+nnz+' · ‖Ax − b‖ / ‖b‖ = '+exp(history.at(-1))+'</p><svg width="100%" viewBox="0 0 740 200"><path d="M48 14V167H713" fill="none" stroke="#63778a"/><text x="7" y="20">1</text><text x="6" y="161">10⁻¹⁶</text><text x="52" y="187">0</text><text x="695" y="187">'+(history.length-1)+'</text><polyline points="'+trace+'" fill="none" stroke="#187980" stroke-width="2"/></svg>';
  return 'x_um,free_cm-3,bound_cm-3\n'+Array.from(solution.slice(0,n),(v,i)=>[(i+.5)*sys.dx,v*1e15,dual?solution[i+n]*1e15:0].join(',')).join('\n');
}

