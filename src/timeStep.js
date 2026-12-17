'use strict';
Object.assign(strings,{
 implicitLab:'Неявный расчёт|Implicit integration|隐式积分',
 timeHelp:'c = C / 10¹⁵ см⁻³. Потери задаются членом −k c². Допуск ε относится к абсолютной ошибке за шаг по c. Шаг подстраивается по разнице одного полного и двух половинных шагов и останавливается в узлах CSV. В CSV результата записана невязка последнего шага по ячейкам.|c = C / 10¹⁵ cm⁻³. Loss term −k c². ε is the local absolute tolerance on c. One full step and two half steps control the time step, ending at CSV knots. Output CSV contains final step residuals by cell.|c = C / 10¹⁵ cm⁻³。损失项为 −k c²。ε 为 c 的局部绝对容差。用一个整步与两个半步控制时间步长，在 CSV 节点停步。结果 CSV 包含末步各单元残差。',
 rejectedStep:'Отклонено шагов|Rejected steps|拒绝步数',negTrials:'Проб с C < 0|Trials with C < 0|负浓度试算',
 maxUpdate:'Предел Δc|Limit Δc|限制 Δc',newtonFailure:'Шаг не принят. Проверьте поток, допуск и скорость потерь.|Step failed. Check flux, tolerance and loss rate.|步进失败。请检查通量、容差与损失速率。'
});
function transientDiffusion(sys,{method,k,tol,cap}){
  if(!['BE','CN','BDF2'].includes(method)||!(k>=0&&tol>=1e-9&&tol<=.1&&cap>0)||!Number.isFinite(k+cap))throw Error('bBad');
  const {rows,source,outward,dose,initial,stops,T}=sys,n=initial.length;
  const matrix=packCSR(rows),stats={rejected:0,negative:0,iterations:0,cuts:0,hits:[]};
  const norm=v=>Math.max(...v.map(Math.abs));
  function rates(c,t){
    const v=csrApply(matrix,c),b=source(t);
    return c.map((x,i)=>v[i]+b[i]-k*x*x);
  }
  function flux(c,t){return [...outward(c,t),k*dose(c.map(v=>v*v))]}
  function attempt(old,prev,end){
    const dt=end-old.t,bdf=method==='BDF2'&&prev,theta=method==='CN' ? .5 : 1;
    const ratio=bdf?dt/(old.t-prev.t):0;
    const a=(1+2*ratio)/(1+ratio),b=1+ratio,d=ratio*ratio/(1+ratio);
    const f0=rates(old.c,old.t);
    const constant=old.c.map((u,i)=>-b*u+(bdf?d*prev.c[i]:0)-dt*(1-theta)*f0[i]);
    function residual(c){
      const f=rates(c,end);
      return c.map((x,i)=>a*x+constant[i]-dt*theta*f[i]);
    }
    let c=old.c.slice(),res=residual(c);
    for(let j=0;j<25;j++){
      const size=norm(res);
      if(size<Math.min(tol*.001,1e-11)){
        const q=flux(c,end),q0=flux(old.c,old.t);
        // Integrate the boundary and reaction ledgers with the same formula as c.
        const ledger=old.ledger.map((v,i)=>(b*v-(bdf?d*prev.ledger[i]:0)+dt*(theta*q[i]+(1-theta)*q0[i]))/a);
        return {c,t:end,ledger,res};
      }
      const jac=rows.map((row,i)=>{
        const r=new Map([...row].map(([j,v])=>[j,-dt*theta*v]));
        r.set(i,r.get(i)+a+2*dt*theta*k*c[i]);return r;
      });
      stats.iterations++;
      const direction=sparseFactors(jac,false)(res.map(v=>-v));
      let alpha=Math.min(1,cap/norm(direction)),accepted=false;
      while(alpha>=1e-7){
        const trial=c.map((v,i)=>v+alpha*direction[i]);
        if(trial.some(x=>x<0))stats.negative++;
        else{
          const next=residual(trial);
          if(norm(next)<=(1-1e-4*alpha)*size){
            c=trial;res=next;accepted=true;break;
          }
        }
        alpha*=.5;stats.cuts++;
      }
      if(!accepted)break;
    }
    return null;
  }
  let state={c:initial.slice(),t:0,ledger:[0,0,0]},prev=null,steps=0,dt=T;
  for(const stop of stops){
    prev=null;
    while(state.t<stop){
      if(steps+stats.rejected>3000||stats.iterations>16000)throw Error('newtonFailure');
      const end=dt>=stop-state.t?stop:state.t+dt,mid=(state.t+end)/2;
      if(mid===state.t||mid===end)throw Error('newtonFailure');
      const order=method==='BE'||(method==='BDF2'&&!prev)?1:2;
      const full=attempt(state,prev,end);
      const half=full&&attempt(state,prev,mid);
      const fine=half&&attempt(half,order===1?null:state,end);
      const error=fine?norm(fine.c.map((v,i)=>v-full.c[i]))/(1-2**(-order)):Infinity;
      const growth=Math.min(2,Math.max(.15,.85*(tol/Math.max(1e-30,error))**(1/(order+1))));
      const span=end-state.t;
      if(!fine||!(error<=tol)){
        stats.rejected++;dt=span*(fine?Math.min(.8,growth):.5);continue;
      }
      // Keep accepted full-step history for variable-step BDF2. Failed trials stay local.
      prev=state;state=full;steps++;dt=span*growth;
    }
    stats.hits.push(state.t);
  }
  const balance=dose(state.c)-dose(initial)+state.ledger.reduce((a,b)=>a+b,0);
  return {...state,steps,stats,flow:state.ledger.slice(0,2),loss:state.ledger[2],balance};
}
function implicitOptions(){
  return '<details><summary id="timeOptions">'+tr('implicitLab')+'</summary><small>'+tr('timeHelp')+'</small><div class="measureTools"><select id="integrator"><option value="BE">Euler</option><option value="CN">Crank–Nicolson</option><option>BDF2</option></select>'+
    [['lossRate','k, s⁻¹',.5],['timeTol','ε',.0001],['newtonCap',tr('maxUpdate'),.25]].map(([id,name,v])=>'<label>'+name+'<input type="number" step="any" id="'+id+'" value="'+v+'"></label>').join('')+'<button id="timeRun">'+tr('implicitLab')+'</button></div></details>';
}
function solveTimeLab(sys){
  const r=transientDiffusion(sys,{method:$('integrator').value,k:$('lossRate').valueAsNumber,tol:$('timeTol').valueAsNumber,cap:$('newtonCap').valueAsNumber});
  renderDiffusion(sys,r);
  $('bcResult').insertAdjacentHTML('beforeend','<div id="timeReport">∫R = '+exp(r.loss*1e11)+' cm⁻² · Newton = '+r.stats.iterations+' · '+tr('rejectedStep')+' = '+r.stats.rejected+' · '+tr('negTrials')+' = '+r.stats.negative+' · max |Fᵢ| = '+exp(Math.max(...r.res.map(Math.abs)))+'</div>');
  return 'x_um,c0_cm-3,c_cm-3,residual_scaled\n'+r.c.map((v,i)=>[(i+.5)*sys.dx,sys.initial[i]*1e15,v*1e15,r.res[i]].join(',')).join('\n');
}

