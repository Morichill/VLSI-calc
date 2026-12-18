'use strict';
deviceLab({name:'testKeys',title:'Тестовые структуры|Test structures|测试结构',
 hint:'TLM по строкам — зазор (мкм) и измеренное R (Ом). Одна колонка создаёт синтетические данные из R□ и ρc. Для утечки задайте S (мкм²), P (мкм), I (пА). RK по Кельвину и Rvia по цепочке за вычетом проводников. Гребёнка имеет m зазоров g длиной l. Карта использует выбранный кристалл проекта.|TLM rows give gap (µm) and measured R (Ω). A single column generates data from R□ and ρc. Leakage rows give area (µm²), perimeter (µm), current (pA). Kelvin RK and via chain de-embedded from wiring. Comb has m gaps g of length l. Map uses selected project die.|TLM 每行输入间距 (µm) 和实测电阻 (Ω)，单列则由方阻与接触电阻率生成。漏电输入面积 (µm²)、周长 (µm)、电流 (pA)。开尔文 RK 及扣除布线的通孔链。梳状结构有 m 个宽 g 长 l 的间隙。使用项目中选定的芯片。',
 fields:[['W','W, µm',100,1,1000],['L','Lc, µm',12,.1,1000],['Rs','R□, Ω',200,.01,1e6],['rho','ρc, Ω cm²',2e-5,1e-10,1],['I','IK, mA',1,.001,100],['V','VK, mV',6.3,0,1000],['count','N via',40,1,500],['chain','RΣ, Ω',22,0,1e8],['wire','Rw, Ω',2,0,1e8],['m','m',12,1,50],['g','g, µm',2,.01,100],['l','l, µm',100,1,1e4],['iso','Riso, GΩ',10,.001,1e9],['data','TLM · d [R]','2\n5\n10\n20\n40'],['leak','S, P, I','100 40 6\n400 80 16\n900 120 30']],file:'data',
 run({W,L,Rs,rho,I,V,count,chain,wire,m,g,l,iso,data,leak}){
  labCheck(Number.isInteger(count)&&Number.isInteger(m)&&chain>=wire&&data);
  const factor=t=>t/Math.tanh(L/t),target=Math.sqrt(rho/Rs)*1e4;
  const synthetic=!/[,;\s]/.test(data.split('\n')[0].trim());
  const samples=labNumericLines(data,synthetic?1:2).map(([d,r])=>[d,synthetic?Rs*(2*factor(target)+d)/W:r]).sort((a,b)=>a[0]-b[0]);
  labCheck(samples.length>=3&&samples.length<=30&&samples.every(([d,r],i)=>d>0&&r>0&&(!i||d>samples[i-1][0])));
  const fit=dvFit(samples),sheet=fit.slope*W,Rc=fit.intercept/2;
  labCheck(sheet>0&&Rc>0,'Нужны положительные наклон и отсечка TLM.|Positive TLM slope and intercept required.|TLM 斜率和截距须为正。');
  const LT=phRoot(t=>factor(t)-Rc*W/sheet,1e-12,1e9),contact=sheet*(LT*1e-4)**2;
  let start=L;
  const rows=samples.map(([d,R])=>{
   const x=start+d;start=x+L;
   return {d,R,fit:fit.slope*d+fit.intercept,x};
  });
  const current=labNumericLines(leak,3);
  labCheck(current.every(([a,p])=>a>0&&p>0));
  const split=dvFit(current.map(([a,p,i])=>[a/p,i/p]));
  const wafer=docs[active].wafer||waferDefaults,grid=waferGeometry(wafer);
  const die=grid.dies.find(d=>d.id===(wafer.die||'0,0'))||grid.dies[0];
  const keys=['TLM','K','Via','S/P','Comb'].map((key,i)=>({key,x:die.x+(i-2)*wafer.chipW/5,y:die.y}));
  return {rows,synthetic,fit,sheet,Rc,LT,contact,Kelvin:V/I,via:(chain-wire)/count,JA:split.slope,JP:split.intercept,split,
   isolation:iso*m*l/g,die,keys,wafer:{r:grid.r,dies:grid.dies.map(v=>[v.x,v.y])},start};
 },
 view(r){
  const a=r.input,w=675/r.start,scale=78/r.wafer.r;
  const comb=trGrid(a.m+1,i=>dvLine(520+(i%2)*20,125+i*66/a.m,626+(i%2)*20,125+i*66/a.m,i%2?'#168878':'#3264a6',Math.min(5,35/a.m))).join('');
  const via=trGrid(Math.min(a.count,14),i=>dvBox(208+17*i,151,10,11,'#297e80')).join('');
  const map=r.wafer.dies.map(([x,y])=>dvBox(108+x*scale,89-y*scale,2,2,'#6291bd')).join('');
  return labMetrics({'R□, Ω':r.sheet,'Rc, Ω':r.Rc,'LT, µm':r.LT,'ρc, Ω cm²':r.contact,'RMS, Ω':r.fit.rms,'RK, Ω':r.Kelvin,'Rvia, Ω':r.via,'JA, pA/µm²':r.JA,'JP, pA/µm':r.JP,'R□ iso, GΩ':r.isolation})+
   dvSvg(dvBox(22,24,675,50,'#bee5ef')+[0,...r.rows.map(v=>v.x)].map(x=>dvBox(22+x*w,20,a.L*w,58,'#317d88')).join('')+dvLabel(360,101,'TLM · '+labNumber(r.start)+' µm')+
   dvBox(42,147,105,20,'#64bdaa')+dvBox(85,119,18,76,'#87b4e5')+dvBox(87,150,14,14,'#16486b')+dvLabel(28,159,'I+')+dvLabel(94,115,'I−')+dvLabel(160,159,'V+')+dvLabel(94,212,'V−')+
   dvLine(203,157,447,157,'#83a9c8',4)+via+dvLabel(328,195,'× '+a.count)+comb+dvLine(520,123,520,192)+dvLine(646,123,646,192),224)+
   depCurve(r.rows,'d',['R','fit'],'µm','Ω')+
   dvSvg('<circle cx="109" cy="90" r="80" stroke="#7c9bb5" fill="none"/>'+map+'<circle cx="'+(109+r.die.x*scale)+'" cy="'+(90-r.die.y*scale)+'" r="4" fill="#bf5011"/>'+
   r.keys.map((v,i)=>dvLabel(414,29+30*i,v.key+'   ('+labNumber(v.x)+', '+labNumber(v.y)+') mm')).join(''),180);
 }
});
