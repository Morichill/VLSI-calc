'use strict';
// Each entry defines a one-dimensional acquisition, not an instrument driver.
// Coordinate, signal, native range, scale and example model shape.
const dlMethods=[
 ['SIMS|SIMS|SIMS','depth','nm','concentration','cm⁻³',0,500,1e18,'decay'],
 ['SRP|SRP|SRP','depth','µm','resistance','Ω',0,3,200,'step'],
 ['XPS|XPS|XPS','energy','eV','intensity','cps',90,110,4000,'double'],
 ['XRR|XRR|XRR','angle','°','reflectivity','1',.1,3,.8,'fringe'],
 ['Раман|Raman|拉曼','shift','cm⁻¹','intensity','cps',480,560,1200,'peak'],
 ['Фотолюминесценция|Photoluminescence|光致发光','wavelength','nm','intensity','cps',850,1150,6000,'double'],
 ['Эллипсометрия|Ellipsometry|椭偏','wavelength','nm','psi','°',350,950,45,'osc'],
 ['Рентгеновская дифракция|XRD|X射线衍射','2theta','°','intensity','cps',26,30,1e4,'peak'],
 ['Вольт-фарадная|C–V|电容电压','voltage','V','capacitance','pF',-4,4,50,'step'],
 ['Вольт-амперная|I–V|电流电压','voltage','V','current','mA',0,.8,10,'exp'],
 ['Холл|Hall|霍尔','field','T','voltage','mV',-1,1,2,'linear'],
 ['Четыре зонда|Four-point probe|四探针','current','mA','voltage','mV',-10,10,50,'linear'],
 ['Профилометрия|Profilometry|轮廓仪','distance','µm','height','nm',0,100,150,'step'],
 ['АСМ|AFM|原子力显微镜','distance','µm','height','nm',0,5,12,'osc'],
 ['SEM|SEM|扫描电子显微镜','distance','nm','intensity','counts',0,500,200,'edge'],
 ['TEM|TEM|透射电子显微镜','distance','nm','intensity','counts',0,20,180,'osc'],
 ['EBSD|EBSD|电子背散射衍射','distance','µm','misorientation','°',0,25,18,'edge'],
 ['ИК-спектроскопия|Infrared|红外光谱','wavenumber','cm⁻¹','absorbance','1',800,1300,.9,'double'],
 ['Терморефлектометрия|Thermoreflectance|热反射','time','ns','dR/R','1',0,100,1e-4,'decay'],
 ['Кварцевый датчик|Quartz sensor|石英传感器','time','s','frequency','Hz',0,60,350,'fall']
];
const dlUnits=[
 {nm:1,'µm':1000,mm:1e6,m:1e9},{'cm⁻³':1,'m⁻³':1e-6},{'Ω':1,'kΩ':1e3},
 {eV:1,keV:1000},{'°':1,deg:1,rad:180/Math.PI},{'1':1,'%':.01},
 {V:1,mV:.001,'µV':1e-6},{A:1,mA:.001,'µA':1e-6},{T:1,mT:.001},
 {pF:1,nF:1000,F:1e12},{ns:1,'µs':1e3,ms:1e6,s:1e9},{Hz:1,kHz:1e3},
 {'cm⁻¹':1,'m⁻¹':.01},{cps:1,kcps:1000},{counts:1}
];
function dlExample(i){
 const [,x,xu,y,yu,lo,hi,A,kind]=dlMethods[i],span=hi-lo;
 const fn=t=>{
  const peak=(m,w)=>Math.exp(-.5*((t-m)/w)**2);
  return A*({decay:Math.exp(-4*t),step:.15+.8/(1+Math.exp((t-.5)*18)),double:.07+.62*peak(.41,.05)+.38*peak(.61,.04),
   peak:.06+.9*peak(.5,.045),fringe:Math.exp(-4*t)*(.72+.25*Math.cos(32*t)),osc:.55+.36*Math.sin(13*t),
   exp:Math.exp(6*(t-1)),linear:t-.5,edge:.1+.8*Number(t>.5),fall:-t*t})[kind];
 };
 const coord=x+' ['+xu+']',unit=' ['+yu+']',f=v=>Number(v.toPrecision(10));
 const model=[coord+';model'+unit,...trGrid(121,j=>[f(lo+span*j/120),f(fn(j/120))].join(';'))].join('\n');
 const data=[[coord,y+unit,'blank'+unit,'sigma'+unit,'sigma_blank'+unit].join(';'),...trGrid(41,j=>{
  const t=.1+.8*j/40,blank=A*(.04+.01*t);
  const reading=blank+1.12*fn(t-.02)+A*(.004*Math.sin(3*j)+(j===30?.09:0));
  return [lo+span*t,reading,blank,A*.009,A*.003].map(f).join(';');
 })].join('\n');
 return {data,model,range:f(.05*span),width:f(.008*span),instrument:'DEMO-'+(i+1),date:'2026-01-01',gain:1,offset:0,ug:.002,uo:f(.001*A)};
}
function dlRead(text,method,model){
 const [,x,xu,y,yu]=method,{table}=rsRead(text,'auto'),header=table.shift();
 const bad='Проверьте заголовки и единицы|Check column names and units|请检查列名及单位';
 labCheck(table.length>=3&&table.length<=1000,'3 ≤ N ≤ 1000');
 const cols=(model?[x,'model']:[x,y,'blank','sigma','sigma_blank']).map((name,k)=>{
  const choices=[name.toLowerCase(),...(k===0?['x']:k===1?['y']:[])];
  const matches=[];
  header.forEach((v,j)=>{
   const m=v.match(/^(.+?)\s*\[([^\]]+)\]$/);
   if(m&&choices.includes(m[1].trim().toLowerCase()))matches.push([j,m[2].trim()]);
  });
  labCheck(matches.length===1,bad);
  const [index,raw]=matches[0],target=k?yu:xu;
  const unit=raw.replace(/μ|u(?=[msVA])/g,'µ').replace(/\^?-3$/,'⁻³').replace(/\^?-1$/,'⁻¹');
  const group=dlUnits.find(g=>Object.hasOwn(g,target));
  labCheck(group&&Object.hasOwn(group,unit),bad);
  return {name,index,unit,target,factor:group[unit]/group[target]};
 });
 const points=table.map(row=>cols.map(({index,factor})=>{
  const s=row[index].replace(',','.'),v=Number(s)*factor;
  labCheck(s!==''&&Number.isFinite(v));return v;
 })).sort((a,b)=>a[0]-b[0]);
 labCheck(points.every((v,i)=>(!i||v[0]>points[i-1][0])&&(model||v[3]>0&&v[4]>=0)),
  'Уникальные X, σ > 0, σ blank ≥ 0|Unique X, σ > 0, σ blank ≥ 0|X 唯一，σ > 0，空白 σ ≥ 0');
 return {cols,points};
}
function dlWeights(points){
 return points.map((_,j)=>(points[Math.min(points.length-1,j+1)][0]-points[Math.max(0,j-1)][0])/2);
}
function dlRun(p){
 const m=dlMethods[+p.mode],raw=dlRead(p.data,m,false),model=dlRead(p.model,m,true);
 labCheck(p.instrument.length>0&&p.instrument.length<=100&&/^\d{4}-\d\d-\d\d$/.test(p.date)&&
  Number.isFinite(Date.parse(p.date))&&new Date(p.date).toISOString().slice(0,10)===p.date,'ID · YYYY-MM-DD');
 const a=model.points,w=dlWeights(a),obs=raw.points,weights=dlWeights(obs);
 labCheck(obs[0][0]-p.range>=a[0][0]&&obs.at(-1)[0]+p.range<=a.at(-1)[0],
  'Расширьте диапазон модели или уменьшите сдвиг|Extend model or reduce shift range|请扩大模型范围或减小偏移');
 // Gaussian line spread on the model grid with trapezoidal mass weights.
 const response=a.map(([x,v])=>{
  if(!p.width)return [x,v];
  let total=0,sum=0;
  for(let i=0;i<a.length;i++){
   const h=(x-a[i][0])/p.width;
   if(Math.abs(h)>6)continue;
   const mass=w[i]*Math.exp(-.5*h*h);
   total+=mass;sum+=mass*a[i][1];
  }
  return [x,sum/total];
 });
 const rows=obs.map(([x,signal,blank,s,bs])=>{
  const corrected=p.gain*(signal-blank)+p.offset;
  const independent=p.gain*Math.hypot(s,bs);
  return {x,signal,blank,corrected,independent,sigma:Math.hypot(independent,p.ug*(signal-blank),p.uo)};
 });
 function trial(shift){
  let j=0,num=0,den=0;
  const value=rows.map(({x,corrected,sigma})=>{
   const t=x-shift;
   while(j<response.length-2&&response[j+1][0]<t)j++;
   const [l,u]=response[j],[r,v]=response[j+1],y=u+(v-u)*(t-l)/(r-l);
   num+=(corrected/sigma)*(y/sigma);den+=(y/sigma)**2;
   return y;
  });
  if(!den)return null;
  const scale=Math.max(0,num/den);
  const cost=trSum(rows.map((r,i)=>((r.corrected-value[i]*scale)/r.sigma)**2));
  return {shift,scale,cost,value};
 }
 let best=trial(0);
 if(p.range)for(let i=-50;i<=50;i++){
  const t=trial(p.range*(i/50));
  if(t&&(!best||t.cost<best.cost))best=t;
 }
 labCheck(best&&best.scale>0,'Model · scale > 0');
 rows.forEach((r,i)=>{
  r.predicted=best.value[i]*best.scale;
  r.z=(r.corrected-r.predicted)/r.sigma;
  r.outlier=Number(Math.abs(r.z)>p.limit);
  r.upper=p.limit;r.lower=-p.limit;
 });
 const integral=key=>trSum(rows.map((r,j)=>r[key]*weights[j]));
 const area=integral('corrected');
 const noise=Math.sqrt(trSum(rows.map((r,j)=>(weights[j]*r.independent)**2)));
 const calibration=p.ug*(integral('signal')-integral('blank')),zero=p.uo*trSum(weights);
 const uncertainty=Math.hypot(noise,calibration,zero);
 return {protocol:'VLSI-Lab-1',columns:raw.cols,modelColumns:model.cols,rows,response,
  passport:{instrument:p.instrument,date:p.date,gain:p.gain,offset:p.offset,ug:p.ug,uo:p.uo,width:p.width},
  atLimit:p.range>0&&Math.abs(best.shift)===p.range,
  shift:best.shift,scale:best.scale,area,noise,calibration,zero,uncertainty,
  rmsZ:Math.sqrt(best.cost/rows.length),outliers:trSum(rows.map(r=>r.outlier))};
}

function dlView(r){
 const t=labText,x=r.columns[0].target,y=r.columns[1].target;
 return labMetrics({[t('Сдвиг|Shift|偏移')+' · '+x]:r.shift,[t('Масштаб|Scale|比例')]:r.scale,
  'RMS z':r.rmsZ,[t('Выбросы|Outliers|异常值')]:r.outliers})+
 (r.atLimit?'<p role="alert">'+t('Сдвиг на границе поиска. Проверьте диапазон модели и ± Δx.|Shift at search boundary. Check model coverage and ± Δx.|偏移量位于搜索边界。请检查模型范围和 ± Δx。')+'</p>':'')+
 depCurve(r.rows,'x',[['corrected',t('Опыт|Measured|测量')],['predicted',t('Модель|Model|模型')]],x,y)+
 depCurve(r.rows,'x',['z',['upper','+z'],['lower','−z']],x,'z')+
 labMetrics({['∫ y dx · '+y+' × '+x]:r.area,'u(∫)':r.uncertainty,'u noise':r.noise,'u gain':Math.abs(r.calibration),'u offset':r.zero})+
 '<details><summary>'+t('Паспорт и колонки|Calibration and columns|校准与列')+'</summary>'+rsTable([r.passport])+rsTable(r.columns)+'</details>'+
 '<h4>'+t('Выбросы|Outliers|异常值')+'</h4>'+rsTable(r.rows.filter(v=>v.outlier).map(({x,z,corrected,predicted})=>({x,z,corrected,predicted})),1000);
}
const dlFirst=dlExample(0);
const dlFields=[
 ['mode','Метод|Method|方法',dlMethods.map(([name],i)=>[String(i),name])],
 ['instrument','ID',dlFirst.instrument],['date','YYYY-MM-DD',dlFirst.date],
 ['gain','G',1,1e-12,1e12],['offset','B',0,-1e30,1e30],
 ['ug','u(G)',.002,0,1e12],['uo','u(B)',dlFirst.uo,0,1e30],
 ['width','σ PSF',dlFirst.width,0,1e10],['range','± Δx',dlFirst.range,0,1e10],
 ['limit','|z|',3,.1,100],['data','CSV · Y, blank, sigma, sigma_blank',dlFirst.data],
 ['model','CSV · X, model',dlFirst.model]
];
function dlProtocol(obj){
 labCheck(obj?.protocol==='VLSI-Lab-1'&&obj.input);
 const input={};
 for(const [k,,v,min,max] of dlFields){
  const value=obj.input[k];
  labCheck(Array.isArray(v)?v.some(([id])=>id===value):typeof v==='string'?
   typeof value==='string'&&value.length<=48000:Number.isFinite(value)&&value>=min&&value<=max);
  input[k]=value;
 }
 // Only raw inputs are authoritative. Never restore cached computed values.
 dlRun(input);
 return input;
}
researchLab({
 name:'digitalLab',title:'Цифровая лаборатория|Digital lab|数字实验室',
 hint:'Учебные профили. Смена метода загружает пример. Сохраните работу в JSON перед сменой. Заголовки содержат единицы в [ ]. Коррекция G(Y − blank) + B. σ PSF и сдвиг заданы в единицах X. JSON восстанавливает обработку.|Example profiles. Save JSON before switching methods, which loads a new sample. Headers use [units]. Correction G(Y − blank) + B. PSF σ and shift use X units. JSON replays processing.|教学曲线。切换方法将加载示例，请先保存 JSON。表头使用 [单位]。校正 G(Y − blank) + B。PSF σ 和位移使用 X 单位。JSON 可重放。',
 fields:dlFields,run:dlRun,view:dlView,
 setup({id,calculate,invalidate}){
  const el=k=>$(id(k)),t=labText;
  const assign=values=>{for(const [k,v] of Object.entries(values))el(k).value=v};
  for(const k of ['instrument','date'])el(k).rows=1;
  const clearFiles=()=>{for(const k of ['data','model','protocol'])el(k+'File').value=''};
  const loadExample=()=>{clearFiles();assign({...dlExample(+el('mode').value),limit:3});calculate()};
  el('mode').onchange=loadExample;
  for(const [key,label] of [['data','Измерение|Measurement|测量'],['model','Модель|Model|模型'],['protocol','Повторить JSON|Replay JSON|重放 JSON']]){
   const wrapper=document.createElement('label'),file=document.createElement('input');
   wrapper.textContent=t(label);file.type='file';file.id=id(key+'File');
   const replay=key==='protocol';
   file.accept=replay?'.json':'.csv,.tsv,.txt';wrapper.append(file);
   (replay?el('mode'):el(key)).parentElement.after(wrapper);
   file.onchange=async()=>{
    const f=file.files[0];if(!f)return;
    try{
     labCheck(f.size<=(replay?3000000:48000));
     const text=await f.text();
     if(!file.isConnected||file.files[0]!==f)return;
     if(replay){const values=dlProtocol(JSON.parse(text));clearFiles();assign(values)}
     else el(key).value=text;
     calculate();
    }catch{
     invalidate();$('sheetError').textContent=t('Проверьте файл и версию протокола|Check file and protocol version|检查文件及协议版本');
    }
   };
  }
  const save=document.createElement('button');
  save.type='button';save.id=id('raw');save.textContent=t('Исходный CSV ↓|Raw CSV ↓|原始 CSV ↓');
  save.onclick=()=>download('raw.csv',el('data').value,'text/csv');
  const reset=document.createElement('button');
  reset.type='button';reset.textContent=t('Вернуть пример|Reset sample|重置示例');reset.onclick=loadExample;
  $('sheetCSV').after(save,reset);
 }
});
