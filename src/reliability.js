'use strict';
// Observable change, example limit, time exponent, reversible fraction, stress exponent.
// Examples are illustrative. No material lifetime is inferred from a preset alone.
const lifeModes=[
 ['SiO₂ · TDDB','ΔIg, µA',1,1,0,4],['HfO₂ · TDDB','ΔIg, µA',2,1,0,3.8],
 ['NBTI','|ΔVt|, mV',50,.32,.55,2],['PBTI','|ΔVt|, mV',40,.38,.48,2.2],
 ['HCI · nMOS','−Δgm, %',10,.55,.12,3],['HCI · pMOS','−Δgm, %',10,.6,.16,2.8],
 ['Al · EM','ΔR, %',10,1,0,1.8],['Cu · EM','ΔR, %',12,1,0,2],
 ['Via · пустоты|Via voids|通孔空洞','ΔR, %',15,1.2,0,2.3],
 ['Миграция под напряжением|Stress migration|应力迁移','ΔR, %',8,.8,0,1.5],
 ['Усталость контактов|Contact fatigue|接触疲劳','ΔR, %',20,1.1,0,2.6],
 ['Деламинация|Delamination|分层','ΔA, %',5,1.3,0,2.1],
 ['Трещины Si₃N₄|Si₃N₄ cracks|氮化硅裂纹','Δl, µm',5,1.4,0,2.4],
 ['Облучение · утечка|Radiation leakage|辐照漏电','ΔI, nA',100,.9,.2,1.2],
 ['BOX · заряд|BOX charge|埋氧层电荷','|ΔVfb|, mV',80,.65,.3,1.8],
 ['SiC · контакт|SiC contact|SiC 接触','ΔRc, %',15,.7,.08,2.2],
 ['GaN · коллапс тока|GaN current collapse|GaN 电流崩塌','−ΔId, %',20,.45,.65,2.5],
 ['SOI · саморазогрев|SOI self-heating|SOI 自热','ΔT, K',40,.6,.75,1.9],
 ['Poly-Si · дрейф|Poly-Si drift|多晶硅漂移','|ΔR|, %',5,.5,.1,1.4],
 ['Память · потеря заряда|Memory charge loss|存储电荷损失','−ΔQ, %',20,.72,0,2.7]
];
// log normal upper tail without subtracting nearly equal probabilities.
function lifeLogQ(z){
 if(z===0)return -Math.LN2;
 if(z>4){
  let r=0;
  for(let i=40;i>=1;i--)r=i/(z+r);
  return -.5*z*z-.5*Math.log(2*Math.PI)-Math.log(z+r);
 }
 const t=1/(1+.2316419*Math.abs(z));
 const poly=t*(.319381530+t*(-.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))));
 const l=-.5*z*z-.5*Math.log(2*Math.PI)+Math.log(poly);
 return z>=0?l:Math.log1p(-Math.exp(l));
}
function lifeFit(sample){
 const logs=sample.map(v=>Math.log(v.time)),events=logs.filter((_,i)=>sample[i].event);
 const d=events.length,mean=trSum(events)/d,max=Math.max(...logs);
 const err='Для режимов 1 и 2 нужны отказы в разные моменты времени|Modes 1 and 2 require distinct failure times|模式 1 和 2 需要不同失效时间';
 labCheck(d>=2&&Math.max(...events)-Math.min(...events)>1e-5,err);
 // Weibull profile likelihood, scaled by the largest log time.
 let lo=1e-5,hi=1e6;
 for(let j=0;j<75;j++){
  const k=(lo+hi)/2;
  let sum=0,moment=0;
  for(const x of logs){const weight=Math.exp(k*(x-max));sum+=weight;moment+=weight*x}
  if(1/k+mean>moment/sum)lo=k;else hi=k;
 }
 const shape=(lo+hi)/2,lnEta=max+Math.log(trSum(logs.map(x=>Math.exp(shape*(x-max))))/d)/shape;
 const weibull={shape,eta:Math.exp(lnEta),median:Math.exp(lnEta+Math.log(Math.LN2)/shape),
  aic:4-2*d*(Math.log(shape)+(shape-1)*mean-shape*lnEta-1)};
 // Lognormal likelihood in inverse scale a and intercept b, z=a(log t−mean)+b.
 let a=Math.sqrt(d/trSum(events.map(x=>(x-mean)**2))),b=0;
 function stats(a,b){
  let ll=d*(Math.log(a)-mean-.5*Math.log(2*Math.PI)),u=d/a,v=0,aa=d/(a*a),ab=0,bb=0;
  for(let i=0;i<logs.length;i++){
   const x=logs[i]-mean,z=a*x+b;
   let g=z,w=1;
   if(sample[i].event)ll-=z*z/2;
   else{
    const l=lifeLogQ(z);ll+=l;
    g=Math.exp(-.5*z*z-.5*Math.log(2*Math.PI)-l);w=g*(g-z);
   }
   u-=g*x;v-=g;aa+=w*x*x;ab+=w*x;bb+=w;
  }
  return {ll,u,v,aa,ab,bb};
 }
 for(let i=0;i<60;i++){
  const {ll,u,v,aa,ab,bb}=stats(a,b),det=aa*bb-ab*ab;
  const da=(bb*u-ab*v)/det,db=(aa*v-ab*u)/det;
  let step=1;
  while(step>1e-10&&(a+step*da<=0||stats(a+step*da,b+step*db).ll<ll))step*=.5;
  a+=step*da;b+=step*db;
  if(step*(Math.abs(da/a)+Math.abs(db))<1e-7)break;
  labCheck(i<59,'MLE · lognormal');
 }
 const mu=mean-b/a,sigma=1/a;
 const lognormal={mu,sigma,median:Math.exp(mu),aic:4-2*stats(a,b).ll};
 return {weibull,lognormal};
}
function lifeKM(sample){
 const obs=sample.slice().sort((a,b)=>a.time-b.time),rows=[{time:0,risk:obs.length,fail:0,censor:0,S:1,low:1,high:1}];
 let S=1,g=0;
 for(let i=0;i<obs.length;){
  const time=obs[i].time,risk=obs.length-i;
  let fail=0,censor=0;
  while(i<obs.length&&obs[i].time===time){if(obs[i++].event)fail++;else censor++}
  S*=1-fail/risk;
  if(risk>fail)g+=fail/(risk*(risk-fail));
  const m=S>0&&S<1?1.96*Math.sqrt(g)/Math.abs(Math.log(S)):0;
  rows.push({time,risk,fail,censor,S,low:S**Math.exp(m),high:S**Math.exp(-m)});
 }
 return rows;
}
function lifeCycle(p,stress){
 const rows=[{time:0,on:0,permanent:0,after:0,peak:0}];
 let reversible=0,peak=0;
 for(let i=1;i<=p.cycles;i++){
  const dose=i*p.on*stress**p.power/p.t0;
  const permanent=p.scale*(1-p.rev)*dose**p.beta;
  reversible+=p.scale*p.rev*(dose**p.beta-((i-1)/i*dose)**p.beta);
  const on=permanent+reversible;
  reversible*=Math.exp(-p.read/p.tau);
  const after=permanent+reversible;
  peak=Math.max(peak,p.detect==='on'?on:after);
  rows.push({time:i*(p.on+p.read),on,permanent,after,peak});
 }
 return rows;
}
function lifeSample(p,curve,mode){
 // Deterministic stratified log-susceptibility factors, no random state.
 return trGrid(p.count,i=>{
  const u=(i+[0,.5,.37,.63][mode])/p.count,sensitivity=Math.exp(p.scatter*Math.log(u/(1-u)));
  const hit=curve.find(q=>q.peak*sensitivity>=p.limit);
  return {mode,time:hit?hit.time-(p.detect==='on'?p.read:0):curve.at(-1).time-(p.detect==='on'?p.read:0),event:hit?1:0};
 });
}
function lifeRun(p){
 labCheck([p.count,p.cycles].every(Number.isInteger)&&p.x1<p.x2,'X₁ < X₂ · N ∈ ℕ');
 const stresses=[p.x1,p.x2,p.x3],curves=stresses.map(x=>lifeCycle(p,x));
 const data=labNumericLines(p.data,3);
 labCheck(!p.data||data.length>0);
 labCheck(data.length<=1000&&data.every(([m,t,e])=>[1,2,3].includes(m)&&t>0&&t<1e15&&[0,1].includes(e)),
  'CSV · режим 1–3, время > 0, отказ 1 или цензура 0|CSV · mode 1–3, time > 0, failure 1 or censor 0|CSV · 模式 1–3、时间 > 0、失效 1 或删失 0');
 const groups=stresses.map((_,j)=>data.length?data.filter(row=>row[0]===j+1).map(([mode,time,event])=>({mode,time,event})):lifeSample(p,curves[j],j+1));
 labCheck(groups.every(v=>v.length>0),'CSV · 1, 2, 3');
 const km=groups.map(lifeKM),fits=groups.slice(0,2).map(lifeFit);
 const aic=k=>fits[0][k].aic+fits[1][k].aic;
 const model=aic('weibull')<=aic('lognormal')?'weibull':'lognormal';
 const [first,second]=fits.map(v=>v[model]),AF=first.median/second.median;
 const exponent=Math.log(AF)/Math.log(p.x2/p.x1);
 const predict=x=>first.median*(p.x1/x)**exponent;
 const forecast=predict(p.x3),use=predict(p.use);
 labCheck([forecast,use].every(v=>v>0&&Number.isFinite(v)),'X₁, X₂, X₃');
 const observed=km[2].find(q=>q.S<=.5)?.time??null;
 const summaries=groups.map((g,i)=>({mode:i+1,X:stresses[i],N:g.length,fail:trSum(g.map(v=>v.event)),
  censored:g.filter(v=>!v.event).length,medianKM:km[i].find(q=>q.S<=.5)?.time??null}));
 const outside=x=>x<p.x1||x>p.x2;
 const survival=(t,k,fit)=>!t?1:k==='weibull'?Math.exp(-((t/fit.eta)**fit.shape)):Math.exp(lifeLogQ((Math.log(t)-fit.mu)/fit.sigma));
 const panels=km.map((table,j)=>table.map(v=>{
  if(j<2)return {...v,W:survival(v.time,'weibull',fits[j].weibull),LN:survival(v.time,'lognormal',fits[j].lognormal)};
  const predicted=survival(v.time*first.median/forecast,model,first);
  return {...v,predicted,error:predicted-v.S};
 }));
 const rows=panels.flatMap((panel,j)=>panel.map(v=>({mode:j+1,time:v.time,risk:v.risk,fail:v.fail,censor:v.censor,
  S:v.S,low:v.low,high:v.high,W:v.W??null,LN:v.LN??null,predicted:v.predicted??null})));
 return {rows,groups,curves,summaries,panels,fits,model,AF,exponent,forecast,use,observed,
  extrapolate3:outside(p.x3),extrapolateUse:outside(p.use),
  beyondTime:forecast>km[2].at(-1).time||use>Math.max(km[0].at(-1).time,km[1].at(-1).time),
  maxError:Math.max(...panels[2].map(v=>Math.abs(v.error))),synthetic:!data.length};
}
function lifePlot(panel,index){
 const t=labText,max=panel.at(-1).time,X=v=>75+650*v.time/max,Y=s=>230-185*s;
 function line(k,steps){
  return panel.map((v,i)=>(i?(steps?'H'+X(v)+'V':'L'+X(v)+' '):'M75 ')+Y(v[k])).join('');
 }
 const band=panel.map((v,i)=>i?'H'+X(v)+'V'+Y(v.high):'M75 '+Y(v.high)).join('')+
  panel.slice().reverse().map((v,i,a)=>i?'V'+Y(v.low)+'H'+X(v):'V'+Y(v.low)).join('')+'Z';
 const curves=index===2?[['predicted',t('Прогноз|Prediction|预测')]]:[['W','Weibull'],['LN','Lognormal']];
 const legend=[['S','KM · 95%'],...curves].map(([key,title],i)=>{
  const x=90+205*i;
  return '<path d="'+line(key,!i)+'" fill="none" stroke="'+labColors[i]+'" stroke-width="2"/>'+
   '<path d="M'+x+' 20h25" stroke="'+labColors[i]+'" stroke-width="3"/><text x="'+(x+32)+'" y="25">'+title+'</text>';
 }).join('');
 const ticks=trGrid(5,j=>'<path d="M75 '+Y(j/4)+'H725" stroke="#d7e3ed"/><text x="66" text-anchor="end" y="'+(Y(j/4)+5)+'">'+j/4+'</text><text x="'+(75+650*j/4)+'" y="251" text-anchor="middle">'+labNumber(max*j/4,4)+'</text>').join('');
 return '<svg class="lifePlot" viewBox="0 0 806 275" width="100%" style="max-height:300px;fill:#28445d;font-size:14px">'+ticks+
 '<path d="'+band+'" fill="#179f9433"/>'+legend+'<text x="20" y="27">S(t)</text><text x="380" y="270">t, s</text></svg>';
}
function lifeView(r){
 const p=r.input,t=labText,[name,key]=lifeModes[+p.mode];
 const warnings=[r.extrapolate3&&'X₃',r.extrapolateUse&&'X use'].filter(Boolean);
 const metrics=r.fits.flatMap((f,i)=>['weibull','lognormal'].map(k=>({mode:i+1,model:k,AIC:f[k].aic,
  median_s:f[k].median,shape:f[k].shape??null,eta:f[k].eta??null,mu:f[k].mu??null,sigma:f[k].sigma??null})));
 return '<h3>'+esc(t(name))+' · '+esc(key)+' ≥ '+labNumber(p.limit)+'</h3>'+
 '<strong>'+t(r.synthetic?'Синтетическая выборка|Synthetic sample|模拟样本':'Испытания из CSV|CSV observations|CSV 观测数据')+'</strong>'+
 (warnings.length?'<p role="alert" style="color:#a63d12">'+warnings.join(', ')+' · '+t('За пределами режимов 1 и 2. Экстраполяция.|Outside modes 1 and 2. Extrapolation.|超出模式 1 和 2 范围，属于外推。')+'</p>':'')+
 (r.beyondTime?'<p role="alert" style="color:#a63d12">'+t('Прогноз t₅₀ выходит за время наблюдения.|Predicted median exceeds follow-up time.|预测中位时间超出观测期。')+'</p>':'')+
 labMetrics({'Model':r.model,'AF₁₂':r.AF,'n':r.exponent,'t₅₀ use, s':r.use,'t₅₀ X₃, s':r.forecast,'KM X₃, s':r.observed,'max |ΔS₃|':r.maxError})+
 rsTable(r.summaries)+rsTable(metrics)+
 '<h3>'+t('Повреждение и восстановление · модель X₁|Damage and recovery · model X₁|损伤与恢复 · 模型 X₁')+'</h3>'+
 labPlot(r.curves[0],'time',[['on',t('До паузы|Before rest|恢复前')],['after',t('После паузы|After rest|恢复后')],['permanent',t('Остаток|Permanent|永久')]],'t cycle, s',key)+
 r.panels.map((v,i)=>'<h3>X'+(i+1)+' · '+r.summaries[i].X+'</h3>'+lifePlot(v,i)).join('')+
 '<small>'+t('KM — оценка Каплана — Мейера. Полоса 95% поточечная. Прочерк — медиана не достигнута.|KM is Kaplan–Meier with pointwise 95% intervals. A dash indicates an unreached median.|KM 为 Kaplan–Meier 估计，带为逐点 95% 区间，横线表示未达到中位数。')+'</small>';
}
nanoLab({
 name:'reliability',title:'Надёжность · три режима|Reliability · three regimes|可靠性 · 三种条件',
 hint:'Учебный прогноз. X — относительная нагрузка. Режимы 1 и 2 для подбора, 3 для проверки. CSV без заголовка заменяет выборку. Столбцы — режим, время в секундах, 1 для отказа или 0 для правой цензуры.|Illustrative prediction. X is relative stress. Fit groups 1 and 2, test group 3. Headerless CSV replaces samples. Enter group, seconds, 1 for failure or 0 for right censoring.|教学预测。X 为相对载荷。第 1、2 组拟合，第 3 组验证。无表头 CSV 替换样本，每行填写组、秒、失效 1 或右删失 0。',
 fields:[['mode','Механизм|Mechanism|机制',lifeModes.map(([s],i)=>[String(i),s])],
 ['limit','Порог|Limit|阈值',1,.00001,1e9],['scale','Δ₀',1,.00001,1e9],['beta','β time',1,.05,4],['rev','f rec',0,0,1],
 ['tau','τ rec, s',50,.001,1e9],['power','n stress',4,.05,10],['t0','t₀, s',1500,.01,1e10],
 ['on','Стресс, с|Stress, s|应力, s',20,.001,1e7],['read','Пауза, с|Rest, s|恢复, s',5,0,1e7],
 ['detect','Контроль|Readout|检测',[['after','После паузы|After rest|恢复后'],['on','До паузы|Before rest|恢复前']]],
 ['cycles','Циклы|Cycles|循环数',120,5,1000],['count','N / X',64,8,300],['scatter','Разброс|Scatter|离散度',.5,.01,2],
 ['x1','X₁',1,.01,100],['x2','X₂',1.4,.01,100],['x3','X₃',1.2,.01,100],['use','X use',.8,.01,100],
 ['data','CSV · X #, t, 1 / 0','']],
 file:'data',run:lifeRun,view:lifeView,
 setup({id}){
  const el=k=>$(id(k));
  function update(reset){
   const [,key,limit,beta,rev,power]=lifeModes[+el('mode').value];
   if(reset)for(const [k,v] of Object.entries({limit,scale:limit,beta,rev,power}))el(k).value=v;
   for(const k of ['limit','scale']){
    const label=el(k).parentElement;
    label.firstChild.textContent=(k==='limit'?labText('Порог|Limit|阈值'):'Δ₀')+' · '+key;
   }
  }
  update(false);el('mode').onchange=()=>update(true);
 }
});
