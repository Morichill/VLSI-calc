'use strict';
// Effective 1D sections: name, polarity, gate coupling, mobility ratio, intrinsic concentration.
const cpTypes=[
 ['nMOS',1,.65,1,1e10],['pMOS',-1,.65,1,1e10],['FD-SOI nMOS',1,.8,.9,1e10],
 ['FD-SOI pMOS',-1,.8,.9,1e10],['Si FinFET',1,.87,.85,1e10],
 ['Si nanosheet FET',1,.94,.8,1e10],['MOSFET · вертикальный|Vertical MOSFET|垂直 MOSFET',1,.52,.75,1e10],
 ['SiC MOSFET',1,.48,.14,1e-8],['JFET n',1,.35,.95,1e10],['JFET p',-1,.35,.95,1e10],
 ['Si NPN',1,0,1,1e10],['Si PNP',-1,0,1,1e10],['SiGe HBT',1,0,1.1,5e10],
 ['LDMOS',1,.45,.85,1e10],['Диод · высокая инжекция|High injection diode|高注入二极管',1,0,1,1e10],
 ['Фотодиод Si|Si photodiode|硅光电二极管',1,0,1,1e10],['Лавинный диод|Avalanche diode|雪崩二极管',1,0,1,1e10],
 ['GaN HEMT',1,.75,1.35,1e-10],['IGBT · буфер|Buffered IGBT|缓冲层 IGBT',1,.5,.8,1e10],
 ['Боковой BJT|Lateral BJT|横向双极晶体管',1,0,.7,1e10]
];
function cpProfile(p,route){
 const k=+p.kind,[,sign,gate]=cpTypes[k],base=[10,11,12,19].includes(k);
 const L=route?route.rows.at(-1).x:p.L;
 labCheck(L>0&&L<1e5,dvMissing);
 const N=trGrid(21,i=>{
  const x=L*i/20;
  if(route){
   const rows=route.rows,j=rows.findIndex(q=>q.x>=x);
   if(j<0)return rows.at(-1).N;
   if(!j)return rows[0].N;
   const a=rows[j-1],b=rows[j];
   return a.N+(b.N-a.N)*(x-a.x)/(b.x-a.x);
  }
  if(base)return sign*p.N*(i<7?10:i<=13?-.2:.5);
  if(k===18)return p.N*(i<4?10:i<15?.03:i<18?1:-2);
  if(k===13&&i>10&&i<18)return p.N*.08;
  if(gate)return sign*p.N*(i<4||i>16?10:1);
  return p.N*(i<5?-1:i>15?1:k===14?.002:k===15?0:.05);
 });
 labCheck(N.every(Number.isFinite),dvMissing);
 return {N,L,base,gate,stage:route?.stage??null};
}
// Slotboom variables u=n/(ni exp(ψ/Vt)), v=p/(ni exp(-ψ/Vt)).
// Face fluxes are SG conductances times differences of u and v.
function cpSolve(p,profile,bias,control){
 const {N,L,gate,base}=profile,k=+p.kind,[,,,ratio,ni]=cpTypes[k];
 const vt=trKB*300,h=L*1e-4/20,area=p.area*1e-8;
 const potential=N.map((d,i)=>{
  const x=i/20,b=base?(i<=10?control*2*x:control+(bias-control)*(2*x-1)):bias*x;
  return Math.asinh(d/(2*ni))+(b+gate*control*4*x*(1-x))/vt;
 });
 const n0=potential.map(v=>ni*Math.exp(v)),p0=potential.map(v=>ni*Math.exp(-v));
 const faces=trGrid(20,i=>{
  const jump=potential[i+1]-potential[i],field=Math.abs(jump)*vt/h;
  const mu=m=>m*ratio/Math.hypot(1,m*ratio*field/p.vsat);
  const gn=mu(p.mn)*vt/h*n0[i]*phBernoulli(-jump);
  const gp=mu(p.mp)*vt/h*p0[i]*phBernoulli(jump);
  return {x:(i+.5)*L/20,field,gn,gp};
 });
 const tn=p.tn*1e-9,tp=p.tp*1e-9,n1=ni*Math.exp(p.trap/vt),p1=ni*Math.exp(-p.trap/vt);
 let iterations=0,minStep=1,maxError=0;
 function leg(start,end,V0,V1){
  const len=end-start,dim=2*(len-1);
  const a=faces.slice(start,end);
  const boundary=(s,V)=>Math.exp(-s*V/vt);
  const R=['gn','gp'].map(key=>a.map(f=>1/f[key]));
  // Robin contacts add finite surface resistance to the two outer faces.
  for(let t=0;t<2;t++){
   const eq=t?p0:n0;
   if(!start&&p.left==='finite')R[t][0]+=1/(p.speed*eq[0]);
   if(end===20&&p.right==='finite')R[t][len-1]+=1/(p.speed*eq[20]);
  }
  const limits=[1,-1].map(s=>[boundary(s,V0),boundary(s,V1)]);
  const values=R.map((r,t)=>{
   const sum=trSum(r),[left,right]=limits[t];
   return trGrid(len+1,i=>(left*trSum(r.slice(i))+right*trSum(r.slice(0,i)))/sum);
  });
  function sources(i){
   const j=i+start,n=n0[j]*values[0][i],holes=p0[j]*values[1][i];
   const den=tp*(n+n1)+tn*(holes+p1);
   const rate=(n*holes-ni*ni)/den;
   const generation=(base||gate?p.G:control)+(k===16?p.avalanche*Math.exp(-p.critical/a[i].field):0);
   return {net:rate-generation,dn:(holes-rate*tp)*n0[j]/den,dp:(n-rate*tn)*p0[j]/den};
  }
  function system(build){
   const A=build?trGrid(dim,()=>Array(dim).fill(0)):null,b=[];
   let norm=0;
   for(let i=1;i<len;i++){
    const {net,dn,dp}=sources(i);
    for(let t=0;t<2;t++){
     const j=(i-1)*2+t,c=values[t],l=1/R[t][i-1],r=1/R[t][i];
     const residual=l*(c[i]-c[i-1])+r*(c[i]-c[i+1])+h*net;
     const scale=(l+r)*c[i]+l*c[i-1]+r*c[i+1]+h*Math.abs(net)+1e-100;
     norm=Math.max(norm,Math.abs(residual)/scale);
     if(build){
      const diag=l+r+h*(t?dp:dn);
      A[j][j]=1;
      if(i>1)A[j][j-2]=-l/diag;
      if(i<len-1)A[j][j+2]=-r/diag;
      A[j][j+(t?-1:1)]=h*(t?dn:dp)/diag;
      b[j]=-residual/diag;
     }
    }
   }
   return {A,b,norm};
  }
  for(let iter=0;iter<=60;iter++){
   const {A,b,norm}=system(true);
   if(norm<1e-10){maxError=Math.max(maxError,norm);break}
   labCheck(iter<60,phConvergence);
   const delta=phDense(A,b),old=values.map(v=>v.slice());
   let step=p.damping;
   for(let j=0;j<dim;j++)if(delta[j]<0)step=Math.min(step,-.95*old[j%2][1+(j>>1)]/delta[j]);
   for(;;){
    labCheck(step>1e-12,phConvergence);
    for(let j=0;j<dim;j++)values[j%2][1+(j>>1)]=old[j%2][1+(j>>1)]+step*delta[j];
    if(system(false).norm<norm)break;
    step*=.5;
   }
   iterations++;minStep=Math.min(minStep,step);
  }
  // Reconstruct conservative currents from continuity and the two contact
  // values. Direct subtraction loses precision on highly conducting faces.
  const offset=[0];
  for(let i=1;i<len;i++)offset.push(offset.at(-1)+h*sources(i).net);
  const current=R.map((r,t)=>{
   const [left,right]=limits[t];
   const f=(right-left-trSum(r.map((v,i)=>v*offset[i])))/trSum(r);
   return offset.map(o=>(t?-1:1)*phQ*area*(f+o));
  });
  a.forEach((face,i)=>{
   face.direct=phQ*area*((values[0][i+1]-values[0][i])/R[0][i]-(values[1][i+1]-values[1][i])/R[1][i]);
   face.In=current[0][i];face.Ip=current[1][i];face.I=face.In+face.Ip;
   face.RminusG=i?sources(i).net:null;
  });
 }
 if(base){leg(0,10,0,control);leg(10,20,control,bias)}
 else leg(0,20,0,bias);
 const left=faces[0].I,right=-faces.at(-1).I,third=base?faces[10].I-faces[9].I:0;
 const rawSum=faces[0].direct-faces.at(-1).direct+(base?faces[10].direct-faces[9].direct:0);
 return {bias,control,left,right,third,sum:left+right+third,rawSum,iterations,minStep,maxError,faces};
}
function carrierPath(p){
 labCheck(Number.isInteger(p.steps));
 const profile=cpProfile(p,p.source==='route'?dvProfile():null);
 const controls=profile.base||profile.gate?[-p.control,0,p.control]:[0,p.G,2*p.G];
 const rows=[],paths=[];
 for(const control of controls){
  for(let j=-p.steps;j<=p.steps;j++){
   const {faces,...point}=cpSolve(p,profile,j*p.V/p.steps,control);
   rows.push(point);
   if(j===p.steps)paths.push(faces);
  }
 }
 const ref=labNumericLines(p.data,3);
 labCheck(ref.length<=300);
 const errors=ref.map(([control,bias,measured])=>{
  const index=controls.findIndex(v=>Math.abs(v-control)<=1e-9*Math.max(1,Math.abs(v)));
  labCheck(index>=0&&Math.abs(bias)<=p.V&&Math.abs(measured)<1e6,
   'Проверьте диапазон V и уровень управления|Check voltage range and control level|请检查电压范围和控制电平');
  const x=(bias/p.V+1)*p.steps,j=Math.min(2*p.steps-1,Math.floor(x)),i=index*(2*p.steps+1)+j;
  const model=rows[i].right+(rows[i+1].right-rows[i].right)*(x-j);
  return {control,bias,measured,model,error:model-measured};
 });
 return {profile,rows,paths,errors,controls,rmse:errors.length?Math.sqrt(trSum(errors.map(v=>v.error**2))/errors.length):null};
}

function cpView(r){
 const t=labText,profile=r.profile,faces=r.paths[2];
 const unit=profile.base||profile.gate?'V':'cm⁻³s⁻¹';
 const lines=r.controls.map((v,j)=>['I'+j,labNumber(v,3)+' '+unit]);
 const curve=trGrid(2*r.input.steps+1,i=>{
  const q={V:r.rows[i].bias};
  for(let j=0;j<3;j++)q['I'+j]=r.rows[i+j*(2*r.input.steps+1)].right;
  return q;
 });
 const comparison=r.errors.length>1?labPlot(r.errors.map((v,i)=>({...v,index:i+1})),'index',
  [['measured',t('Измерение|Measured|测量')],['model',t('Расчёт|Model|计算')]],'№','A'):'';
 const series=['In','Ip'].map((key,j)=>{
  const y=43+72*j,col=labColors[j],max=Math.max(1e-100,...faces.map(q=>Math.abs(q[key])));
  return dvLabel(24,y+4,key)+faces.map((q,i)=>{
   const x=48+32*i,d=Math.sign(q[key]),w=1+6*Math.sqrt(Math.abs(q[key])/max);
   return '<g><title>'+labNumber(q.x)+' µm · '+labNumber(q[key])+' A</title>'+
    dvLine(x-12*d,y,x+9*d,y,col,w)+
    (d?'<polygon points="'+(x+14*d)+','+y+' '+(x+4*d)+','+(y-7)+' '+(x+4*d)+','+(y+7)+'" fill="'+col+'"/>':'')+'</g>';
  }).join('');
 }).join('');
 const worst=key=>Math.max(...r.rows.map(q=>Math.abs(q[key])));
 return '<h3>'+esc(t(cpTypes[+r.input.kind][0]))+' · '+(profile.stage?'ICECREM #'+profile.stage:t('Пример|Example|示例'))+'</h3>'+
 labMetrics({'L, µm':profile.L,'max |ΣI|, A':worst('sum'),'max |ΣI direct|, A':worst('rawSum'),'max R':worst('maxError'),
 'min α':Math.min(...r.rows.map(q=>q.minStep)),'RMSE, A':r.rmse})+
 labPlot(curve,'V',lines,'V','I right, A')+
 '<h3>'+t('Токи вдоль сечения|Section currents|截面电流')+' · '+r.input.V+' V · '+labNumber(r.controls[2])+' '+unit+'</h3>'+
 dvSvg(series+dvLabel(48,155,'0')+dvLabel(360,155,'x, µm')+dvLabel(674,155,labNumber(profile.L)),174)+
 '<small>'+t('Стрелки показывают направление тока. Толщина нормирована отдельно для каждого носителя.|Arrows show conventional current direction. Thickness is normalized separately per carrier.|箭头表示电流方向，线宽按载流子类型分别归一化。')+'</small>'+
 labPlot(faces,'x',[['In','In'],['Ip','Ip'],['I','ΣI']],'µm','A')+
 labPlot(profile.N.map((N,i)=>({N,x:profile.L*i/20})),'x',[['N','N']],'µm','cm⁻³')+
 (r.errors.length?'<h3>ΔI · A</h3>'+comparison+rsTable(r.errors,300):'')+rsTable(r.rows,150);
}
const cpContact=[['ohmic','Омический|Ohmic|欧姆'],['finite','Конечная скорость|Finite velocity|有限速度']];
deviceLab({
 name:'carrierPath',title:'Перенос · семейство ВАХ|Transport · I–V family|输运 · 伏安特性族',
 hint:'Учебное 1D-сечение при 300 K с заданным потенциалом. Профиль ICECREM заменяет N и L. CSV без заголовка — управление (−U, 0, U либо 0, G, 2G для диодов), напряжение и ток правого контакта в А.|Illustrative 1D section at 300 K with prescribed potential. ICECREM replaces N and L. Headerless CSV rows use control (−U, 0, U or 0, G, 2G for diodes), voltage and right current in A.|300 K 给定电势一维教学模型。ICECREM 替代 N 和 L。无表头 CSV 输入控制量（−U、0、U，二极管为 0、G、2G）、电压和右端电流 A。',
 fields:[['kind','Прибор|Device|器件',cpTypes.map(([label],i)=>[String(i),label])],dvRoute,
 ['N','N, cm⁻³',1e16,1e12,1e19],['L','L, µm',1,.01,100],['area','S, µm²',1,.001,1e6],
 ['left','Слева|Left|左端',cpContact],['right','Справа|Right|右端',cpContact],['speed','s, cm/s',1e5,1,1e8],
 ['control','U, V',.04,.001,.2],['V','±V',.08,.001,.3],['steps','N / ±V',5,1,20],
 ['mn','µn, cm²/Vs',900,1,1e5],['mp','µp, cm²/Vs',300,1,1e5],['vsat','vsat, cm/s',1e7,1e4,1e9],
 ['tn','τn, ns',25,.01,1e6],['tp','τp, ns',50,.01,1e6],['trap','Et − Ei, eV',.02,-.4,.4],
 ['G','G, cm⁻³s⁻¹',0,0,1e25],['avalanche','G₀, cm⁻³s⁻¹',1e21,0,1e25],['critical','E₀, V/cm',2e5,1,1e7],
 ['damping','α',1,.4,1],['data','U / G, V, I (A)','']],file:'data',run:carrierPath,view:cpView,
 setup({id}){
  const e=k=>$(id(k));
  function update(){
   const k=+e('kind').value,route=e('source').value==='route';
   const diode=k>=14&&k<=16;
   for(const [key,show] of Object.entries({L:!route,N:!route,control:!diode,avalanche:k===16,critical:k===16})){
    const el=e(key);el.parentElement.style.display=show?'':'none';
    if(!show&&!el.validity.valid)el.value=el.defaultValue;
   }
  }
  e('kind').onchange=()=>{
   const k=+e('kind').value;
   e('G').value=k>=14&&k<=16?1e18:0;
   update();
  };
  e('source').onchange=update;update();
 }
});
