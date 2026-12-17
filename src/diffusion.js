'use strict';
Object.assign(strings,{
 diffusionLab:'Диффузия 1D|1D diffusion|一维扩散', bNone:'Не задано|Unspecified|未设置',bConc:'Концентрация|Concentration|浓度',bFlux:'Поток наружу|Outward flux|外向通量',
 bRobin:'Обмен Робина|Robin exchange|罗宾交换', bPeriodic:'Периодичность|Periodic|周期',bSym:'Симметрия|Symmetry|对称',
 bHint:'Учебная задача. Гауссов пик в слое толщиной 1 мкм, постоянный D. На середине K = C⁺/C⁻. Для Робина задайте внешнюю концентрацию и скорость H. CSV без заголовка заменяет значения на границах, строки t (с), слева, справа с нулевого времени. Между строками линейная интерполяция.|Teaching problem. Gaussian peak in a 1 μm layer, constant D. Midpoint K = C⁺/C⁻. Robin uses external concentration and velocity H. Headerless CSV overrides boundary values using t (s), left, right from zero, linearly interpolated.|教学问题。1 μm 层中的高斯峰，D 恒定。中点 K = C⁺/C⁻。罗宾条件输入外界浓度和速度 H。无表头 CSV 按时间（s）、左值、右值排列，从零开始，线性插值。',
 bBad:'Проверьте размерность, значения, время и пару границ. Нужны две границы. Периодичность задаётся с обеих сторон.|Check units, values, time and boundaries. Specify both boundaries. Periodicity requires a pair.|检查单位、数值、时间及两个边界。周期条件须成对设置。',
 bNegative:'Отрицательная концентрация или превышен лимит шагов|Negative concentration or step limit exceeded|浓度为负或步数超限',
 bBalance:'Ошибка баланса|Balance error|平衡误差',bCalculate:'Рассчитать|Solve|计算',bClear:'Сброс CSV|Clear CSV|清除 CSV'
});
function boundaryLaw(text){
  const lines=text.trim().split(/\r?\n/);
  if(lines.length>5000)throw Error('bBad');
  const values=lines.map(row=>row.split(',').map(x=>x.trim()?Number(x):NaN));
  if(values.some((r,i)=>r.length!==3||!r.every(Number.isFinite)||(i?r[0]<=values[i-1][0]:r[0]!==0)))throw Error('bBad');
  return values;
}
// Cell averages in units of 10^15 cm^-3. Internal face currents in 10^11 cm^-2 s^-1.
function diffusionSystem({n,D,K,H,T,edges,law=[]}){
  const periodic=edges[0].kind==='bPeriodic',dx=1/n;
  if(!Number.isInteger(n)||n<4||n>160||n%2||!(D>0&&K>0&&H>=0&&T>0)||!Number.isFinite(D+K+H+T)||
      edges.length!==2||periodic!==(edges[1].kind==='bPeriodic'))throw Error('bBad');
  const rows=Array.from({length:n},()=>new Map()),initial=rows.map((_,i)=>Math.exp(-.5*(((i+.5)*dx-.32)/.085)**2));
  function add(i,j,v){rows[i].set(j,(rows[i].get(j)||0)+v)}
  function link(i,j,k){
    const a=2*D*k/((1+k)*dx*dx),b=a/k;
    add(i,i,-a);add(i,j,b);add(j,i,a);add(j,j,-b);
  }
  for(let i=1;i<n;i++)link(i-1,i,i===n/2?K:1);
  if(periodic)link(n-1,0,1);
  const faces=edges.map(({kind,value,unit},side)=>{
    const index=side?n-1:0;
    const flux=kind==='bFlux',active=flux||kind==='bConc'||kind==='bRobin';
    if(!active&&!['bPeriodic','bSym'].includes(kind)||active&&(unit!==(flux?'cm-2/s':'cm-3')||
        [value,...law.map(r=>r[side+1])].some(v=>!Number.isFinite(v)||(!flux&&v<0))))throw Error('bBad');
    const g=kind==='bConc'?2*D/dx:kind==='bRobin'?1/(1/H+dx/(2*D)):0;
    add(index,index,-g/dx);
    function src(t){
      if(!active)return 0;
      let v=value;
      if(law.length){
        let l=0,r=law.length;
        while(r-l>1){const mid=(l+r)>>1;if(law[mid][0]<=t)l=mid;else r=mid}
        v=law[l][side+1];
        if(r<law.length)v+=(law[r][side+1]-v)*(t-law[l][0])/(law[r][0]-law[l][0]);
      }
      return flux?-v/1e11:g*v/1e15;
    }
    return {index,src,g};
  });
  function source(t){
    const b=Array(n).fill(0);
    for(const f of faces)b[f.index]=f.src(t)/dx;
    return b;
  }
  function outward(c,t){
    if(periodic){const q=D*(c[n-1]-c[0])/dx;return [-q,q]}
    return faces.map(f=>f.g*c[f.index]-f.src(t));
  }
  const dose=c=>c.reduce((a,b)=>a+b,0)*dx;
  const stops=law.map(r=>r[0]).filter(t=>t>0&&t<T).concat(T);
  return {rows,source,outward,initial,dose,stops,dx,T};
}
function explicitDiffusion(sys){
  const {rows,source,outward,initial,dose,stops}=sys;
  let c=initial.slice(),t=0,steps=0;
  const limit=.95/Math.max(...rows.map((r,i)=>-r.get(i))),flow=[0,0];
  if(sys.T/limit>50000)throw Error('bNegative');
  for(const end of stops)while(t<end){
    if(++steps>50000)throw Error('bNegative');
    const dt=Math.min(end-t,limit),mid=t+dt/2,b=source(mid),q=outward(c,mid);
    c=rows.map((row,i)=>{
      let rate=b[i];for(const [j,v] of row)rate+=v*c[j];
      return c[i]+dt*rate;
    });
    if(c.some(v=>!Number.isFinite(v)||v<0))throw Error('bNegative');
    for(let k=0;k<2;k++)flow[k]+=q[k]*dt;
    t=dt===end-t?end:t+dt;
  }
  return {c,steps,flow,balance:dose(c)-dose(initial)+flow[0]+flow[1]};
}
function diffusionInputs(){
  const edges=[0,1].map(i=>({kind:$('bc'+i).value,value:$('bv'+i).valueAsNumber,unit:$('bu'+i).value}));
  const values=Object.fromEntries(['n','D','T','K','H'].map(k=>[k,$('bc_'+k).valueAsNumber]));
  return {...values,edges};
}
function renderDiffusion(sys,r){
  const max=Math.max(...sys.initial,...r.c);
  const trace=(a,color)=>'<polyline stroke="'+color+'" stroke-width="2" fill="none" points="'+a.map((v,i)=>(40+(i+.5)*690/a.length)+','+(200-165*v/max)).join(' ')+'"/>';
  $('bcResult').innerHTML='<svg viewBox="0 0 760 235" width="100%"><path d="M40 25V200H730M385 25V200" stroke="#a0b0c2" fill="none"/><text x="40" y="18">'+exp(max*1e15)+' cm⁻³</text><text x="40" y="222">0</text><text x="690" y="222">1 µm</text><text x="465" y="18" fill="#b35a0a">0 s</text><text x="560" y="18" fill="#047570">'+fmt(sys.T,6)+' s</text>'+trace(sys.initial,'#dd781e')+trace(r.c,'#00857e')+'</svg>'+
    '<div>Q₀ = '+exp(sys.dose(sys.initial)*1e11)+' · Q = '+exp(sys.dose(r.c)*1e11)+' · ∫J₀dt = '+exp(r.flow[0]*1e11)+' · ∫J₁dt = '+exp(r.flow[1]*1e11)+' cm⁻²</div>'+
    '<p>'+tr('bBalance')+' / Q₀ = '+exp(r.balance/sys.dose(sys.initial))+' · Nₜ = '+r.steps+'</p>';
}
$('diffusionLab').onclick=()=>{
  const kinds=['bNone','bConc','bFlux','bRobin','bPeriodic','bSym'];
  dialog(tr('diffusionLab'),'<div class="scienceLab" id="bcPanel"><small>'+tr('bHint')+'</small><div class="measureTools">'+
    [['n','N',60],['D','D, µm²/s',.01],['T','t, s',1],['K','K',1],['H','H, µm/s',.1]].map(([k,l,v])=>'<label>'+l+'<input type="number" step="any" id="bc_'+k+'" value="'+v+'"></label>').join('')+'</div>'+
    [0,1].map(i=>'<div class="measureTools">x = '+i+' µm<select id="bc'+i+'">'+kinds.map(k=>opt(k,tr(k))).join('')+'</select><input type="number" step="any" value="0" id="bv'+i+'"><select id="bu'+i+'"><option value="cm-3">cm⁻³</option><option value="cm-2/s">cm⁻² s⁻¹</option></select></div>').join('')+
    linearLabOptions()+implicitOptions()+'<div class="measureTools"><label>CSV<input id="bcLaw" type="file" accept=".csv"></label><button id="bcClear">'+tr('bClear')+'</button><button class="primary" id="bcRun">'+tr('bCalculate')+'</button><button id="bcExport">CSV ↓</button></div><div id="bcResult" aria-live="polite"></div></div>');
  for(const i of [0,1]){
    const kind=$('bc'+i);
    kind.value='bSym';
    kind.onchange=()=>{
      $('bu'+i).value=kind.value==='bFlux'?'cm-2/s':'cm-3';
      $('bu'+i).disabled=$('bv'+i).disabled=!['bConc','bFlux','bRobin'].includes(kind.value);
    };
    kind.onchange();
  }
  let csv,version=0;
  function invalidate(){version++;$('bcExport').disabled=true;$('bcResult').replaceChildren()}
  $('bcPanel').oninput=()=>{invalidate();linearMemory()};linearMemory();
  $('bcClear').onclick=()=>{$('bcLaw').value='';invalidate()};
  $('timeRun').onclick=$('linRun').onclick=$('bcRun').onclick=async event=>{
    const mode=event.currentTarget.id;
    invalidate();const id=version;
    try{
      const file=$('bcLaw').files[0];
      if(file&&file.size>512000)throw Error('bBad');
      const law=file?boundaryLaw(await file.text()):[];
      if(id!==version||!$('bcPanel'))return;
      const sys=diffusionSystem({...diffusionInputs(),law});
      if(mode!=='bcRun'){csv=mode==='linRun'?solveLinearLab(sys):solveTimeLab(sys);$('bcExport').disabled=false;return}
      const r=explicitDiffusion(sys);
      renderDiffusion(sys,r);
      csv='x_um,c0_cm-3,c_cm-3\n'+r.c.map((v,i)=>[(i+.5)*sys.dx,sys.initial[i]*1e15,v*1e15].join(',')).join('\n');
      $('bcExport').disabled=false;
    }catch(e){if(id===version&&$('bcResult'))$('bcResult').textContent=tr(['bNegative','zeroPivot','newtonFailure','solveFail'].includes(e.message)?e.message:'bBad')}
  };
  $('bcExport').onclick=()=>download('diffusion.csv',csv,'text/csv');
  $('bcRun').click();
};

