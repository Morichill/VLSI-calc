'use strict';
// Demonstration equivalents, not process or package datasheets.
// Length (µm), cross section (µm²), k, volumetric heat capacity (MJ/m³K),
// end resistances (K/W), total resistance (ohm), TCR (/K), current (mA),
// centre and width of the dominant electrical resistance, second centre.
const etDevices=[
 ['Резистор на Si|Si resistor|硅电阻',100,200,130,1.65,120,100,100,.001,8,.50,.23],
 ['Резистор на мембране|Membrane resistor|膜上电阻',100,12,4,2,900,900,250,.001, .5,.50,.2],
 ['Нагреватель Pt|Pt heater|铂加热器',150,15,72,2.85,500,500,24,.00385,6,.45,.28],
 ['Нагреватель TiN|TiN heater|TiN 加热器',80,8,24,2.7,800,400,80,.001,2,.56,.25],
 ['Алюминиевая дорожка|Al trace|铝导线',100,5,220,2.42,300,800,.6,.004,25,.62,.08],
 ['Медная шина|Cu bus|铜母线',500,180,395,3.45,50,80,.05,.0039,500,.3,.12],
 ['Вольфрамовый переход|W via|钨通孔',2,.4,165,2.6,2000,500,.32,.0045,40,.8,.09],
 ['Цепочка via|Via chain|通孔链',16,2,110,3.1,1200,900,1.8,.003,18,.24,.055,.76],
 ['Контакт NiSi|NiSi contact|NiSi 接触',1,.5,25,2.4,4000,800,4,.002,10,.23,.09],
 ['Контакт TiSi₂|TiSi₂ contact|TiSi₂ 接触',1,.6,32,2.6,2800,600,3,.0025,10,.3,.08],
 ['Транзистор SOI|SOI transistor|SOI 晶体管',3,1,25,1.65,8000,2000,150,.003,1.5,.67,.1],
 ['Массив FinFET|FinFET array|FinFET 阵列',2,.6,40,1.7,6000,3000,70,.003,2,.35,.08,.65],
 ['Диод SiC|SiC diode|SiC 二极管',180,1e6,370,2.2,12,1,.08,.002,12000,.14,.08],
 ['Ключ GaN|GaN switch|GaN 开关',100,4e5,150,3,18,1.5,.06,.004,9000,.09,.055],
 ['Мощный MOSFET|Power MOSFET|功率 MOSFET',220,2e6,125,1.65,20,1,.03,.005,20000,.2,.1],
 ['Ячейка IGBT|IGBT cell|IGBT 单元',160,5e5,120,1.65,12,1.8,.12,.002,7000,.25,.12,.78],
 ['Кристалл на керамике|Die on ceramic|陶瓷基板芯片',800,4e6,26,2.7,25,1.2,.25,.002,5000,.15,.1],
 ['Кристалл на припое|Soldered die|焊接芯片',450,3e6,55,2.2,25,.65,.15,.003,8000,.2,.12],
 ['Теплораспределитель|Heat spreader|均热板',1500,16e6,300,3.2,5,.25,.05,.003,20000,.1,.07],
 ['Многокристальная сборка|Multi-die module|多芯片组件',4000,6e6,160,2.7,1.2,.8,.08,.003,15000,.22,.07,.72]
].map(([name,length,area,k,cv,left,right,R,alpha,I,x,width,x2=0])=>{
 const duration=(left+right+length*1e6/(k*area))*length*area*cv*1e-6;
 return {name,length,area,k,cv,left,right,R,alpha,I,x,width,x2,on:duration/4,off:duration};
});

// Jacobi rotations for the symmetric conductance matrix of equal-volume cells.
function etModes(diag,g){
 const n=diag.length,identity=i=>trGrid(n,j=>Number(i===j));
 const V=trGrid(n,identity),A=trGrid(n,i=>trGrid(n,j=>i===j?diag[i]:Math.abs(i-j)===1?-g:0));
 const rotate=(row,i,j,c,s)=>{
  const a=row[i],b=row[j];row[i]=c*a-s*b;row[j]=s*a+c*b;
 };
 for(let sweep=0;sweep<60;sweep++){
  let changed=false;
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
   const h=A[i][j];
   if(Math.abs(h)<1e-15*g)continue;
   changed=true;
   const d=(A[j][j]-A[i][i])/(2*h),t=(d<0?-1:1)/(Math.abs(d)+Math.hypot(d,1));
   const c=1/Math.hypot(1,t),s=c*t;
   for(let k=0;k<n;k++){
    rotate(V[k],i,j,c,s);
    if(k===i||k===j)continue;
    rotate(A[k],i,j,c,s);A[i][k]=A[k][i];A[j][k]=A[k][j];
   }
   A[i][i]-=t*h;A[j][j]+=t*h;A[i][j]=A[j][i]=0;
  }
  if(!changed)return diag.map((_,i)=>({lambda:A[i][i],v:V.map(row=>row[i])}));
 }
 throw new RangeError(phConvergence);
}
function etTau(series,continuous){
 const target=series[0][1]/Math.E;
 for(let j=1;j<series.length;j++){
  const [a,y]=series[j-1],[b,z]=series[j];
  if(z>target)continue;
  if(!continuous)return a+(b-a)*(y-target)/(y-z);
  // Locate the first bracketed crossing independently of chart resolution.
  let lo=a,hi=b;
  for(let k=0;k<55;k++){
   const mid=(lo+hi)/2;
   if(continuous(mid)>target)lo=mid;else hi=mid;
  }
  return (lo+hi)/2;
 }
 return null;
}
function etRun(p){
 const n=16*Number(p.refine??1);
 labCheck([16,32,64].includes(n));
 const dx=p.length/n,vol=dx*p.area*1e-18,C=vol*p.cv*1e6;
 const g=p.k*p.area*1e-6/dx,L=1/(p.left+.5/g),R=1/(p.right+.5/g);
 const dot=(a,b)=>trSum(a.map((x,i)=>x*b[i]));
 const data=labNumericLines(p.data,2);
 labCheck(Number.isInteger(p.cycles)&&data.length<=1500&&data.every(([t,y],i)=>
  (i?t>data[i-1][0]:t===0&&y>p.T)&&y>0&&y<=2000),
  'CSV · t₀ = 0, T₀ > T amb, tᵢ₊₁ > tᵢ, N ≤ 1500');
 const peak=(i,x)=>Math.exp(-.5*(((i+.5)/n-x)/p.width)**2);
 const shape=trGrid(n,i=>.1+peak(i,p.x)+(p.x2?peak(i,p.x2):0));
 const total=trSum(shape),w=shape.map(a=>a/total),P=p.R*(p.I*.001)**2;
 const diag=w.map((_,i)=>i===0?g+L:i===n-1?g+R:2*g);
 const passive=etModes(diag,g),active=etModes(diag.map((d,i)=>d-p.alpha*P*w[i]),g);
 labCheck([...active,...passive].every(m=>m.lambda>0),phConvergence);
 // Collocated input and readout give nonnegative Foster residues.
 const branches=passive.map(({lambda,v})=>{
  const K_W=dot(w,v)**2/lambda,tau_us=C/lambda*1e6;
  return {K_W,tau_us,J_K:K_W?tau_us*1e-6/K_W:null};
 }).filter(m=>m.K_W>0).sort((a,b)=>b.tau_us-a.tau_us);
 const Rth=trSum(branches.map(m=>m.K_W));
 const foster=branches.filter(m=>m.K_W>Rth*1e-14);
 const step=trGrid(101,i=>{
  const us=6*foster[0].tau_us*(i/100)**3;
  return {us,Z:trSum(foster.map(m=>-m.K_W*Math.expm1(-us/m.tau_us)))};
 });
 const exposure=p.exposure??0;
 labCheck(exposure>=0&&exposure<p.off&&(!exposure||data.every(([us])=>us<=p.off-exposure)),
  '0 ≤ Δt < t off · t + Δt ≤ t off');
 let y=w.map(()=>0),time=0,hot={K:p.T},cooling,coolAt,cameraAt;
 const rows=[],periods=[];
 function record(on){
  const max=Math.max(...y),i=y.indexOf(max),mean=dot(y,w);
  const W=on?P*(1+p.alpha*mean):0;
  labCheck(max+p.T<1200&&1+p.alpha*max>0,phConvergence);
  rows.push({us:time,Tmax:p.T+max,Tavg:p.T+mean,W,left_W:L*y[0],right_W:R*y[n-1],x_um:(i+.5)*dx});
  if(p.T+max>hot.K){
   hot={K:p.T+max,us:time,x_um:(i+.5)*dx,profile:y.map((a,j)=>({
    x_um:(j+.5)*dx,T:p.T+a,r_ohm:p.R*w[j]*(1+p.alpha*a),
    sigma_S_m:dx*1e6/(p.area*p.R*w[j]*(1+p.alpha*a)),q_W_m3:on?P*w[j]*(1+p.alpha*a)/vol:0
   }))};
  }
 }
 for(let cycle=0;cycle<p.cycles;cycle++){
  const initial=trSum(y)*C;
  let input=0,left=0,right=0;
  for(const on of [true,false]){
   const duration=on?p.on:p.off;
   const modes=(on?active:passive).map(({lambda,v})=>({
    v,start:dot(y,v),target:on?P*dot(w,v)/lambda:0,tau:C/lambda
   }));
   if(!on){
    cooling=[[0,dot(w,y)]];
    const weights=modes.map(({v,start,tau})=>[dot(v,w)*start,tau*1e6]);
    // Timestamp denotes shutter opening. Integrate each exponential
    // over the full exposure without subtracting nearly equal temperatures.
    const aperture=weights.map(([a,t])=>{
     const x=exposure/t;
     return [a*(x?-Math.expm1(-x)/x:1),t];
    });
    cameraAt=us=>aperture.reduce((sum,[a,t])=>sum+a*Math.exp(-us/t),0);
    coolAt=us=>weights.reduce((sum,[a,t])=>sum+a*Math.exp(-us/t),0);
   }
   record(on);
   // Exact modal evolution and integrals for each rectangular segment.
   const integral=Array(n).fill(0);
   for(let j=1;j<=64;j++){
    const us=duration*(j/64)**3,dt=us*1e-6;
    y=Array(n).fill(0);
    for(const {v,start,target,tau} of modes){
     const u=dt/tau,f=-Math.expm1(-u),a=start*(1-f)+target*f;
     const area=start*tau*f+target*(u<1e-4?dt*u*(.5-u/6+u*u/24):dt-tau*f);
     for(let i=0;i<n;i++){
      y[i]+=v[i]*a;
      if(j===64)integral[i]+=v[i]*area;
     }
    }
    time+=duration*(j**3-(j-1)**3)/64**3;
    record(on);
    if(!on)cooling.push([us,dot(w,y)]);
   }
   if(on)input=P*(duration*1e-6+p.alpha*dot(w,integral));
   left+=L*integral[0];right+=R*integral[n-1];
  }
  const stored=C*trSum(y)-initial,out=left+right,error=(input-stored-out)/input;
  labCheck(Math.abs(error)<1e-6&&out>0,phConvergence);
  periods.push({cycle:cycle+1,input,stored,left,right,leftShare:left/out,rightShare:right/out,error});
 }
 const tau=etTau(cooling,coolAt),sampledTau=etTau(cooling),observed=data.length?etTau(data.map(([t,T])=>[t,T-p.T])):null;
 const camera=exposure?cooling.map(([us])=>{
  const t=us/p.off*(p.off-exposure);
  return [t,cameraAt(t)];
 }):cooling;
 const cameraTau=exposure?etTau(camera,cameraAt):tau;
 const comparison=data.length?[
  ...camera.map(([us,d])=>({us,model:d/camera[0][1]})),
  ...data.map(([us,T])=>({us,experiment:(T-p.T)/(data[0][1]-p.T)}))
 ].sort((a,b)=>a.us-b.us):[];
 return {rows,step,foster,periods,Rth,hot,tau,camera,cameraTau,sampledTau,comparison,observed,delta:cameraTau!=null&&observed!=null?cameraTau-observed:null,
  balance:Math.max(...periods.map(v=>Math.abs(v.error))),cooling};
}

function etView(r){
 const h=r.hot,t=labText,b=r.periods.at(-1);
 return labMetrics({'T max, K':h.K,'x, µm':h.x_um,'t, µs':h.us,'Rθ, K/W':r.Rth,'max |ΔE/E|':r.balance})+
 depCurve(r.rows,'us',['Tmax','Tavg'],'t, µs','K',h.us)+
 labMetrics({'τ 1/e, µs':r.tau,[t('Камера, мкс|Camera, µs|相机 µs')]:r.cameraTau,[t('Термограмма, мкс|Thermogram, µs|热图, µs')]:r.observed,'Δτ, µs':r.delta})+
 '<small>'+t('Прочерк — нет данных или охлаждение до 1/e не завершилось.|Dash means no data or insufficient cooling to 1/e.|横线表示无数据或未冷却至 1/e。')+'</small>'+
 (r.comparison.length?depCurve(r.comparison,'us',[['model',t('Модель|Model|模型')],['experiment',t('Измерение|Measurement|实测')]],'t, µs','ΔT / ΔT₀',r.cameraTau??-1):'')+
 depCurve(h.profile,'x_um',['T'],'x, µm','K',h.x_um)+
 '<h4>'+t('Последний период|Final cycle|末周期')+'</h4>'+
 labMetrics({'Q in, J':b.input,'ΔU, J':b.stored,'← %':100*b.leftShare,'→ %':100*b.rightShare})+
 depCurve(r.rows,'us',['W','left_W','right_W'],'t, µs','W')+
 '<h4>'+t('Сеть Фостера без обратной связи|Foster network without feedback|无反馈 Foster 网络')+'</h4>'+
 depCurve(r.step,'us',['Z'],'t, µs','K/W')+
 '<details><summary>'+t('Параметры ветвей|Branch parameters|支路参数')+'</summary><table style="width:100%;text-align:right"><thead><tr><th>R, K/W</th><th>C, J/K</th><th>τ, µs</th></tr></thead><tbody>'+
 r.foster.map(a=>'<tr>'+[a.K_W,a.J_K,a.tau_us].map(v=>'<td>'+labNumber(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></details>';
}
physicsLab({
 name:'pulseHeat',title:'Импульсный нагрев|Pulsed heating|脉冲加热',
 hint:'Учебный 1D эквивалент. I — ток импульса. Координаты центров и ширина заданы в долях длины, x₂ = 0 отключает второй центр. CSV охлаждения без заголовка с момента выключения, время в мкс и взвешенная температура в K.|Illustrative 1D equivalent. Pulse current I. Centres and width are fractions of length, x₂ = 0 disables the second. Headerless cooling CSV from switch-off, time in µs and weighted temperature in K.|教学一维等效模型。I 为脉冲电流。中心和宽度均为长度比例，x₂ = 0 关闭第二中心。无标题冷却 CSV 从断电开始，时间单位 µs，加权温度单位 K。',
 fields:[['mode','Устройство|Device|器件',etDevices.map((d,i)=>[String(i),d.name])],
 ['refine','Тепловая сетка|Thermal mesh|热网格',[['1','16'],['2','32'],['4','64']]],
 ['T','T amb, K',300,100,800],['length','L, µm',100,.01,1e5],['area','A, µm²',200,.001,1e9],
 ['k','κ, W/(m K)',130,.01,5000],['cv','Cv, MJ/(m³ K)',1.65,.01,20],
 ['left','Rθ ←, K/W',120,0,1e7],['right','Rθ →, K/W',100,0,1e7],
 ['R','R₀, Ω',100,1e-6,1e7],['alpha','α, K⁻¹',.001,-.01,.02],['I','I, mA',8,1e-5,1e6],
 ['x','x₁/L',.5,0,1],['x2','x₂/L',0,0,1],['width','σ/L',.23,.03,2],
 ['on','t on, µs',etDevices[0].on,1e-7,1e10],['off','t off, µs',etDevices[0].off,1e-7,1e10],
 ['cycles','Периоды|Cycles|周期数',3,1,20],['exposure','Экспозиция с начала кадра, мкс|Exposure from frame start, µs|帧起始曝光 µs',0,0,1e10],['data','CSV · t (µs), T (K)','']],
 file:'data',run:etRun,view:etView,mount:r=>observationPanel(r,false),
 setup({id}){
  const el=k=>$(id(k));
  el('mode').onchange=()=>{
   el('data').value='';$('sheetFile').value='';
   for(const [k,v] of Object.entries(etDevices[+el('mode').value]))if(k!=='name')el(k).value=v;
  };
 }
});
