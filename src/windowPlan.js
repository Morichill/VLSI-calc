'use strict';
// Four physical factors per exercise. Bounds, targets and synthetic coefficients
// are illustrative. Coefficients use coded coordinates in [-1,1].
const wpFactors={
 T:['T (°C)',450,650],P:['P (Pa)',20,80],F:['F (sccm)',40,160],rpm:['ω (rpm)',200,800],
 E:['E (eV)',50,200],t:['t (min)',5,25],v:['v (nm/min)',1,5],x:['Ge (%)',5,25],
 H:['h (nm)',50,200],j:['J (mA/cm²)',10,50],hf:['HF (%)',5,20],bath:['T (°C)',15,35],
 anneal:['T (°C)',850,1050],dose:['D (10¹³ cm⁻²)',1,5],ion:['E (keV)',20,80],tilt:['θ (°)',0,8],
 uv:['D (mJ/cm²)',30,70],z:['z (µm)',-.5,.5],dev:['t (s)',30,90],resist:['h (µm)',.5,1.5],
 w:['W (µm)',1,5],l:['L (µm)',.5,1.5],ox:['tox (nm)',5,15],n:['N (10¹⁶ cm⁻³)',1,9],
 trap:['Dit (10¹¹ cm⁻² eV⁻¹)',1,5],U:['U (V)',1,3],C:['C (fF)',5,25],area:['A (µm²)',50,250],
 wave:['λ (nm)',600,900],dep:['d (µm)',2,10],ar:['AR (nm)',50,110],surf:['S (cm/s)',100,500],
 I:['I (mA)',5,25],R:['Rth (K/W)',50,250],amb:['Ta (°C)',20,60],duty:['Duty (%)',20,80],
 metal:['h (µm)',.3,1.2],temp:['T (°C)',75,125],h:['h (µm)',.5,2],gap:['g (µm)',1,3]
};
// [title, response, low, high, factor IDs, nominal, response scale, linear
// terms, AB..CD pair terms, diagonal terms].
const wpTopics=[
 ['Равномерность толщины|Thickness uniformity|厚度均匀性','CV (%)',0,3,'T P F rpm',1.8,.7,[.3,.4,-.5,-.4],[.2,-.1,0,.4,0,.1],[.6,.7,.5,.4]],
 ['Минимум шероховатости|Minimum roughness|最小粗糙度','Ra (nm)',0,2,'T E F t',1,.5,[-.5,.4,.3,.2],[.4,0,.2,-.1,0,.1],[.6,.7,.5,.2]],
 ['Снижение плотности дислокаций|Dislocation reduction|降低位错密度','ρ (10⁶ cm⁻²)',0,5,'T x v H',3,1,[-.6,.7,.2,.4],[-.2,0,0,.3,.5,0],[.5,.4,.3,.5]],
 ['Целевая пористость|Target porosity|目标孔隙率','φ (%)',38,42,'j hf bath t',40,4,[1,-.7,.3,.5],[.4,0,.1,0,-.2,0],[.2,-.2,.1,.3]],
 ['Размер зёрен|Grain size|晶粒尺寸','d (nm)',60,80,'T t H v',70,12,[.9,.6,.4,-.5],[.3,.1,0,0,-.2,.1],[.2,.2,0,.1]],
 ['Минимум прогиба пластины|Minimum bow|最小翘曲','bow (µm)',-10,10,'T P H v',1,7,[.7,-.5,1,.3],[.2,.5,0,-.3,0,.2],[.4,0,.2,.2]],
 ['Критический размер маски|Mask critical dimension|掩模关键尺寸','CD (nm)',480,520,'uv z dev resist',500,23,[-1,.1,-.6,.4],[.3,.2,0,0,.4,0],[.2,1,.1,.2]],
 ['Глубина перехода|Junction depth|结深','xj (µm)',.25,.35,'anneal t ion dose',.3,.05,[1,.6,.7,.3],[.4,.1,.2,0,0,.1],[.5,-.1,.1,0]],
 ['Листовое сопротивление|Sheet resistance|方块电阻','R□ (Ω)',80,120,'dose anneal t ion',100,20,[-1,-.6,-.3,.1],[.3,0,.1,.2,0,.1],[.5,.3,.1,0]],
 ['Контактное сопротивление|Contact resistance|接触电阻','Rc (Ω)',0,.5,'dose T t w',.31,.1,[-.7,-.4,-.2,-.8],[.2,0,.3,.2,0,0],[.3,.5,.1,.4]],
 ['Пороговое напряжение|Threshold voltage|阈值电压','Vt (V)',.55,.65,'ox n trap l',.6,.06,[.7,.8,-.4,.3],[.4,-.2,0,0,.1,0],[0,-.2,.1,-.2]],
 ['Подпороговый наклон|Subthreshold swing|亚阈值摆幅','SS (mV/dec)',60,90,'ox n trap l',78,6,[.8,.4,.7,-.3],[.2,.4,0,0,.1,0],[.1,0,.1,.2]],
 ['Ток утечки|Leakage current|漏电流','Ioff (nA)',0,5,'ox trap l U',3,1,[-.8,.6,-.7,.6],[-.2,.1,-.2,0,.2,-.2],[.5,.2,.4,.3]],
 ['Напряжение пробоя|Breakdown voltage|击穿电压','Vbr (V)',40,60,'n dep trap gap',50,8,[-1,.6,-.3,.4],[-.3,0,.1,0,0,.2],[.4,-.1,0,0]],
 ['Время переключения|Switching time|开关时间','tp (ps)',0,100,'w l U C',72,15,[-.8,.6,-.6,.9],[-.2,0,-.3,0,.2,-.2],[.4,.2,.3,.1]],
 ['Спектральная чувствительность|Spectral responsivity|光谱响应度','R (A/W)',.3,.55,'wave dep ar surf',.43,.04,[.5,.4,.1,-.3],[.2,.4,0,0,-.1,.1],[-.5,-.2,-.7,0]],
 ['Квантовая эффективность|Quantum efficiency|量子效率','QE (%)',75,95,'wave dep ar surf',84,5,[.1,.6,.2,-.5],[.3,.5,0,0,-.1,0],[-.6,-.3,-.9,-.1]],
 ['Максимальная температура|Peak temperature|最高温度','Tmax (°C)',20,90,'I R amb duty',69,10,[.8,.5,1,.6],[.3,0,.4,0,.2,0],[.4,0,0,.1]],
 ['Срок службы проводника|Conductor lifetime|导线寿命','log₁₀(t/h)',4,6,'I temp w metal',5,.5,[-.8,-1,.6,.5],[.1,0,0,0,0,.1],[.2,.1,-.2,-.1]],
 ['Разброс ёмкости|Capacitance spread|电容离散度','CV (%)',0,4,'ox area gap n',2.4,.65,[-.6,-.4,-.3,.2],[.2,0,0,.1,0,0],[.4,.3,.2,.1]]
];
const wpPairs=[[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]];
const wpNames=['1','A','B','C','D','AB','AC','AD','BC','BD','CD','AA','BB','CC','DD','Block'];
const wpBasis=(x,b)=>[1,...x,...wpPairs.map(([i,j])=>x[i]*x[j]),...x.map(v=>v*v),b];
const wpDot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const wpMean=a=>a.reduce((s,v)=>s+v,0)/a.length;
const wpSigns=i=>[0,1,2,3].map(j=>(i>>j)&1?1:-1);
function wpDesign(seed){
 const random=rsRandom(seed),runs=[];
 for(const batch of [1,2,3]){
  const block=[];
  const add=(kind,x)=>block.push({batch,kind,x});
  if(batch<3){
   for(let i=0;i<16;i++){
    const [a,b,c,d]=wpSigns(i);
    add(a*b*c*d===1?'D=ABC':'D=-ABC',[a,b,c,d]);
   }
   for(let j=0;j<4;j++)for(const sign of [-1,1])add('axis',[0,1,2,3].map(k=>j===k?sign:0));
   for(let j=0;j<3;j++)add('center',[0,0,0,0]);
  }else{
   for(let i=0;i<8;i++){
    const x=Array.from({length:4},()=>1.6*random()-.8);
    add('test',x);add('test',x);
   }
  }
  runs.push(...rsShuffle(block,random));
 }
 return runs.map((v,i)=>({...v,run:i+1}));
}
// Fixed full-rank augmented design, coded factors only. Orthogonalize
// the columns and solve R beta = Q' y without using validation responses.
function wpFit(rows){
 const X=rows.map(r=>wpBasis(r.x,r.batch===1?-1:1)),y=rows.map(r=>r.y);
 const Q=[],R=[],beta=[];
 for(let j=0;j<wpNames.length;j++){
  const col=X.map(v=>v[j]);
  R[j]=[];
  for(let k=0;k<j;k++){
   const a=R[k][j]=wpDot(Q[k],col);
   for(let i=0;i<col.length;i++)col[i]-=a*Q[k][i];
  }
  const norm=R[j][j]=Math.hypot(...col);
  labCheck(norm>1e-8);
  Q.push(col.map(v=>v/norm));
 }
 for(let j=Q.length-1;j>=0;j--){
  let v=wpDot(y,Q[j]);
  for(let k=j+1;k<Q.length;k++)v-=R[j][k]*beta[k];
  beta[j]=v/R[j][j];
 }
 return beta;
}

// Bound the fitted quadratic throughout a box using the gradient at its
// center and the absolute second-order remainder (including cross terms).
function wpBox(beta,x,h){
 const gradient=x.map((v,i)=>beta[i+1]+2*beta[i+11]*v);
 wpPairs.forEach(([i,j],k)=>{
  gradient[i]+=beta[5+k]*x[j];gradient[j]+=beta[5+k]*x[i];
 });
 return h*gradient.reduce((s,v)=>s+Math.abs(v),0)+h*h*beta.slice(5,15).reduce((s,v)=>s+Math.abs(v),0);
}
const wpHeader='topic,run,batch,A,B,C,D,y';
function wpRun(p){
 const m=wpTopics[p.mode],h=p.tol/100;
 labCheck(m&&p.low<p.high&&p.low>=-1e8&&p.high<=1e8&&h>=.01&&h<=.5&&p.noise>=0&&p.noise<=50&&
  Number.isInteger(p.seed)&&p.seed>=1&&p.seed<=4294967295);
 const axes=m[4].split(' ').map(k=>wpFactors[k]);
 const physical=x=>x.map((v,i)=>axes[i][1]+(1+v)*(axes[i][2]-axes[i][1])/2);
 const settings=x=>Object.fromEntries(physical(x).map((v,i)=>['ABCD'[i],v]));
 const design=wpDesign(p.seed),rng=rsRandom((p.seed^0x7f123456)>>>0);
 const synthetic=!p.data.trim(),topic=+p.mode+1;
 const truth=[m[5],...[...m[7],...m[8],...m[9],.05].map(v=>m[6]*v)];
 const values=new Map();
 if(!synthetic){
  const lines=p.data.trim().split(/\r?\n/);
  const error='Проверьте CSV, тему и зерно|Check CSV, topic and seed|检查CSV、主题和种子';
  labCheck(lines.shift()===wpHeader&&lines.length===design.length,error);
  for(const line of lines){
   const parts=line.split(',');
   labCheck(parts.length===8&&parts.every(v=>v.trim()&&Number.isFinite(+v)),error);
   const [id,run,batch,...rest]=parts.map(Number),v=design[run-1];
   labCheck(id===topic&&v&&v.batch===batch&&!values.has(run)&&Math.abs(rest[4])<=1e8&&
    physical(v.x).every((a,i)=>Math.abs(a-rest[i])<=1e-7*Math.max(1,Math.abs(a))),error);
   values.set(run,rest[4]);
  }
 }
 for(const v of design){
  const b=v.batch===3?0:v.batch===1?-1:1;
  v.y=synthetic?wpDot(truth,wpBasis(v.x,b))+m[6]*(p.noise/100*rsNormal(rng)+.05*v.x[0]**3):values.get(v.run);
 }
 const train=design.filter(v=>v.batch<3),test=design.filter(v=>v.batch===3);
 const beta=wpFit(train),predict=x=>wpDot(beta,wpBasis(x,0));
 const rows=design.map(v=>{
  const fit=predict(v.x)+beta[15]*[0,-1,1,0][v.batch];
  return {topic,run:v.run,batch:v.batch,...settings(v.x),y:v.y,kind:v.kind,fit,residual:v.y-fit};
 });
 const errors=test.map(v=>v.y-predict(v.x)),bias=wpMean(errors),rmse=Math.sqrt(wpMean(errors.map(v=>v*v)));
 const centers=train.filter(v=>v.kind==='center'),corners=train.filter(v=>v.kind.startsWith('D='));
 const curvature=wpMean(centers.map(v=>v.y))-wpMean(corners.map(v=>v.y));
 const pure=centers.reduce((sum,v)=>{
  const group=centers.filter(c=>c.batch===v.batch);
  return sum+(v.y-wpMean(group.map(c=>c.y)))**2;
 },0)/(centers.length-2);
 const curvatureSE=Math.sqrt(pure*(1/centers.length+1/corners.length));
 const effects=wpNames.map((term,i)=>({term,beta:beta[i],effect:i>=1&&i<=10?2*beta[i]:null}));
 const tested=[],guard=Math.abs(beta[15])+2*rmse;
 let best;
 for(let i=0;i<625;i++){
  const x=[0,1,2,3].map(j=>(Math.floor(i/5**j)%5-2)*.4);
  const fit=predict(x),radius=wpBox(beta,x,h)+guard;
  const min=fit-radius,max=fit+radius,margin=Math.min(min-p.low,p.high-max);
  const reason=x.some(v=>Math.abs(v)+h>1+1e-12)?'bounds':min<p.low&&max>p.high?'both':min<p.low?'low':max>p.high?'high':'ok';
  tested.push({...settings(x),fit,min,max,margin,reason});
  if(reason==='ok'&&(!best||margin>best.margin))best={x,fit,margin};
 }
 const confirmation=[],limits=[];
 if(best){
  const a=physical(best.x.map(v=>v-h)),b=physical(best.x.map(v=>v+h));
  axes.forEach(([axis],j)=>limits.push({axis,min:a[j],center:physical(best.x)[j],max:b[j]}));
  for(let i=0;i<16;i++){
   const x=wpSigns(i).map((s,j)=>best.x[j]+h*s);
   confirmation.push({id:i+1,...settings(x),prediction:predict(x)});
  }
 }
 const rejected=tested.filter(r=>r.reason!=='ok');
 return {synthetic,topic,title:m[0],unit:m[1],axes,rows,curvature,curvatureSE,effects,bias,rmse,guard,limits,confirmation,
  candidates:tested.length,accepted:tested.length-rejected.length,rejected,
  alias:'I=ABCD · A=BCD · B=ACD · C=ABD · D=ABC · AB=CD · AC=BD · AD=BC'};
}
function wpView(r,report=false){
 const t=labText,p=r.input;
 const heading=s=>'<h3>'+esc(t(s))+'</h3>';
 const axis=r.axes.map(([factor,min,max],i)=>({id:'ABCD'[i],factor,min,max}));
 const validation=r.rows.filter(v=>v.batch===3);
 return '<h3>'+esc(t(r.title))+' · '+esc(r.unit)+' ∈ ['+p.low+', '+p.high+']</h3>'+
  labMetrics({[t('Данные|Data|数据')]:r.synthetic?t('Учебные|Synthetic|模拟'): 'CSV',
   [t('Окна|Windows|窗口')]:r.accepted+'/'+r.candidates,RMSE:r.rmse,
   [t('Смещение|Bias|偏差')]:r.bias,[t('Центр − углы|Center − corners|中心 − 角点')]:r.curvature,'SE (Δ)':r.curvatureSE})+
  rsTable(axis)+
  (r.limits.length?heading('Окно с наибольшим запасом|Window with largest margin|最大裕量窗口')+rsTable(r.limits):
   '<p role="status">'+t('На сетке нет допустимого окна. Проверьте допуск и остатки.|No feasible grid window. Check tolerance and residuals.|网格上无可行窗口，请检查容差和残差。')+'</p>')+
  '<p>'+t('Запас на партию и ошибку модели|Batch and model error guard|批次及模型误差余量')+' = '+labNumber(r.guard)+' · |β Block| + 2 RMSE</p>'+
  heading('Остатки третьей партии|Batch 3 residuals|第三批残差')+
  labPlot(validation,'run',[['residual','y − ŷ']],t('Опыт|Run|试验'),r.unit)+
  heading('Смешивание и коэффициенты|Aliases and coefficients|混杂和系数')+
  '<p>'+r.alias+'</p><small>'+t('В дополняющей половине D = −ABC знак смешивания меняется. Коэффициенты рассчитаны по объединённому плану. Эффект = 2β в кодированных координатах.|The D = −ABC half reverses alias signs. Coefficients use both halves. Effect = 2β in coded coordinates.|补充半分数 D = −ABC 使混杂符号反转。使用合并设计拟合，编码效应为 2β。')+'</small>'+
  rsTable(r.effects)+
  (r.confirmation.length?heading('Подтверждение на границах · прогноз|Boundary confirmation · predictions|边界确认 · 预测')+rsTable(r.confirmation):'')+
  heading('Порядок опытов|Run order|试验顺序')+rsTable(r.rows,70)+
  heading('Отклонённые окна|Rejected windows|排除的窗口')+
  '<small>'+t('bounds — за границей фактора, low / high — ниже / выше цели, both — обе границы. Полный список в протоколе.|bounds = factor limit, low / high = below / above target, both = both limits. Full list in report.|bounds 表示因子越界，low / high 表示低于或高于目标，both 表示两端越界。完整列表见报告。')+'</small>'+
  (r.rejected.length?rsTable(r.rejected,report?625:20):'<p>0</p>');
}
function wpProtocol(r){
 const {data,...params}=r.input;
 return '<!doctype html><meta charset="utf-8"><title>'+esc(labText(r.title))+'</title><style>body{font:15px system-ui;color:#183956;max-width:980px;margin:auto;padding:1em}.labMetrics{display:flex;flex-wrap:wrap;gap:14px}tr:nth-child(even){background:#edf5fa}div{max-height:none!important;overflow:visible!important}table{font-size:12px;border-spacing:5px!important;white-space:normal!important}tr,svg{break-inside:avoid}</style><pre>'+esc(JSON.stringify(params,null,2))+'</pre>'+wpView(r,true);
}
researchLab({
 name:'windowPlan',title:'Окно процесса|Process window|工艺窗口',
 hint:'Две партии для обучения и третья для проверки. Без CSV используются учебные отклики. Допуск фактора в процентах от половины диапазона. Сохраните данные перед сменой темы.|Two training batches and one validation batch. Without CSV, responses are synthetic. Tolerance is a percentage of the factor half-range. Save data before changing topic.|两批训练，一批验证。无 CSV 时使用模拟响应。容差为因子半范围的百分比。切换主题前请保存数据。',
 fields:[['mode','Тема|Topic|主题',wpTopics.map(([name],i)=>[String(i),name])],
  ['low','Цель min|Target min|目标下限',0,-1e8,1e8],['high','Цель max|Target max|目标上限',3,-1e8,1e8],
  ['tol','Допуск ±%|Tolerance ±%|容差 ±%',10,1,50],['noise','σ (%)',5,0,50],rsSeed,
  ['data','CSV · topic,run,batch,A,B,C,D,y','']],
 file:'data',run:wpRun,view:r=>wpView(r),
 setup({id,calculate}){
  const mode=$(id('mode'));
  mode.parentNode.classList.add('labWide');
  mode.onchange=()=>{
   const m=wpTopics[mode.value];
   $(id('low')).value=m[2];$(id('high')).value=m[3];
   $(id('data')).value='';$('sheetFile').value='';calculate();
  };
  $('sheetRun').parentNode.insertAdjacentHTML('beforeend','<button id="wpBlank">'+labText('План|Plan|计划')+' CSV ↓</button><button id="wpHTML">'+labText('Протокол|Report|报告')+' HTML ↓</button>');
  $('sheetRoot').addEventListener('input',()=>{$('wpBlank').disabled=$('wpHTML').disabled=true});
 },
 mount:r=>{
  $('wpBlank').disabled=$('wpHTML').disabled=false;
  $('wpBlank').onclick=()=>download('plan-'+r.topic+'.csv',wpHeader+'\n'+r.rows.map(v=>[v.topic,v.run,v.batch,v.A,v.B,v.C,v.D,''].join(',')).join('\n'),'text/csv');
  $('wpHTML').onclick=()=>download('report-'+r.topic+'.html',wpProtocol(r),'text/html');
 }
});
