'use strict';
// Demonstration inputs, not reference optical constants. Each layer has
// thickness, n and k at the blue and red ends, and an active-region flag.
const psModes=(()=>{
 const si=[3000,4.7,.28,3.54,.0002,1],ox=[95,1.48,0,1.45,0,0],nit=[72,2.1,0,1.98,0,0];
 const metal=[100,.6,4,1.4,8,0],ito=[65,2,.03,1.8,.01,0],aSi=[12,4,.65,3.6,.02,0];
 const mode=(name,films,S=1000,lo=400,hi=1050,ns=1.5,L=10)=>({
  name,stack:films.map(row=>row.join(' ')).join('\n'),S,lo,hi,ns,L
 });
 return [
  mode('Фотодиод Si|Si photodiode|Si 光电二极管',[si]),
  mode('Фотодиод Ge|Ge photodiode|Ge 光电二极管',[[1500,4.6,.55,4.1,.005,1]],3000,800,1750),
  mode('Фотоприёмник SiGe|SiGe detector|SiGe 探测器',[ox,[2000,4.3,.25,3.8,.001,1]],1500,600,1350,3.5),
  mode('Si p–i–n|Si p–i–n|Si p–i–n',[[75,4.7,.29,3.54,.001,0],[5000,...si.slice(1)],[120,4.7,.3,3.54,.001,0]],200,400,1050,1.5,50),
  mode('Плёнка Si на стекле|Si on glass|玻璃上的硅膜',[[350,...si.slice(1)]],2000),
  mode('Элемент PERC|PERC cell|PERC 电池',[nit,si,ox,metal],150),
  mode('Элемент TOPCon|TOPCon cell|TOPCon 电池',[nit,si,[1.5,...ox.slice(1)],[110,4.6,.35,3.55,.004,0],metal],40),
  mode('Гетеропереход a-Si:H/c-Si|a-Si:H/c-Si junction|a-Si:H/c-Si 异质结',[ito,aSi,si,aSi,ito],30),
  mode('Двусторонний Si|Bifacial Si|双面硅',[nit,si,ox],90,400,1050,1),
  mode('Фотодиод SOI|SOI photodiode|SOI 光电二极管',[[260,...si.slice(1)],[480,...ox.slice(1)]],500,400,1050,3.5),
  mode('УФ-датчик SiC|SiC UV sensor|SiC 紫外传感器',[ox,[800,3.1,.34,2.7,.001,1]],3000,220,380,2.6,1),
  mode('УФ-датчик GaN|GaN UV sensor|GaN 紫外传感器',[[650,2.8,.45,2.4,.001,1]],2000,240,365,1.77,1),
  mode('Фотодиод GaAs|GaAs photodiode|GaAs 光电二极管',[nit,[1700,4.4,.65,3.6,.001,1]],5000,450,870,3.5,3),
  mode('Поглотитель InGaAs|InGaAs absorber|InGaAs 吸收层',[ox,[1800,3.8,.23,3.5,.001,1]],2200,900,1650,3.2,5),
  mode('Фотокатод|Photocathode|光电阴极',[[50,1.5,0,1.45,0,0],[35,3,.8,2,.04,1],metal],1000,300,750,1.5,.02),
  mode('Si с SiNₓ|Si with SiNₓ|Si 与 SiNₓ',[nit,si],350),
  mode('Двойное просветление Si|Dual AR on Si|硅双层减反膜',[ox,nit,si],350),
  mode('Чёрный Si|Black Si|黑硅',[[100,1.25,.01,1.2,0,0],[120,1.9,.04,1.6,0,0],[160,3,.12,2.6,.0001,0],si],12000),
  mode('Текстурированный Si|Textured Si|织构硅',[[250,2.3,.08,2,.0001,0],si],6000),
  mode('Резонаторный детектор|Cavity detector|谐振腔探测器',[ox,nit,ox,nit,[180,...si.slice(1)],nit,ox,nit,ox,metal],450)
 ];
})();

// Integrate the normal Poynting flux at cell faces. Redistribute each
// optical cell by overlap, conserving photons even on nonmatching grids.
function psTransfer(src,count){
 const dst=Array(count).fill(0),n=src.length;
 src.forEach((v,i)=>{
  const left=i*count,right=left+count;
  for(let j=Math.floor(left/n);j*n<right;j++)
   dst[j]+=v*(Math.min(right,(j+1)*n)-Math.max(left,j*n))/count;
 });
 return dst;
}
// Rectangular passband, equal photon flux per nm. Split at the midpoint
// until successive eight-point Gauss estimates agree in absolute EQE.
function psBand(fn,lo,hi){
 const x=[.1834346424956498,.525532409916329,.7966664774136267,.9602898564975363];
 const w=[.362683783378362,.3137066458778873,.2223810344533745,.1012285362903763];
 function average(a,b){
  const c=(a+b)/2,d=(b-a)/2;
  return trSum(x.map((v,j)=>w[j]*(fn(c-d*v)+fn(c+d*v))))/2;
 }
 function refine(a,b,base,level){
  const c=(a+b)/2,left=average(a,c),right=average(c,b),value=(left+right)/2;
  if(Math.abs(value-base)<1e-8)return value;
  labCheck(level<7,'Сузьте полосу|Narrow the bandwidth|请减小带宽');
  return (refine(a,c,left,level+1)+refine(c,b,right,level+1))/2;
 }
 return refine(lo,hi,average(lo,hi),0);
}
function psRun(p){
 const films=labNumericLines(p.stack,6),measure=labNumericLines(p.data,2);
 labCheck(p.lo<p.hi&&Number.isInteger(p.cells)&&Number.isInteger(p.points),'λ₁ < λ₂ · N ∈ ℕ');
 labCheck(films.length<=24&&films.filter(f=>f[5]===1).length===1&&films.every(([d,n,k,m,h,a])=>
  d>0&&d<=1e5&&n>0&&m>0&&n<=20&&m<=20&&k>=0&&h>=0&&k<=30&&h<=30&&(a===0||a===1)),
  'Задайте один активный слой (1), остальные 0|Mark exactly one active layer (1), others 0|仅标记一个有源层 (1)，其余为 0');
 labCheck(measure.length<=500&&measure.every(([w,q])=>w>=p.lo&&w<=p.hi&&q>=0&&q<=1),
  'CSV · λ₁ ≤ λ ≤ λ₂, 0 ≤ EQE ≤ 1, N ≤ 500');
 const active=films.findIndex(v=>v[5]),depth=films[active][0],dz=depth/p.cells;
 const grid=trGrid(p.cells,i=>{
  const z=(i+.5)*dz;
  // Competition between extraction and surface loss, then bulk attenuation.
  return {z_nm:z,collection:Math.exp(-z/(1000*p.L))/(1+p.S/p.velocity)};
 });
 const optical=97*Number(p.refine??1);
 labCheck([97,194,388].includes(optical));
 const absorption=[],generation=[];
 function point(w,angle,save){
  const u=(w-p.lo)/(p.hi-p.lo);
  const stack=films.map(([d,n,k,m,h])=>[d,n+(m-n)*u,k+(h-k)*u]);
  const bins=Array(optical).fill(0);
  const [s,t]=['s','p'].map(pol=>nqOptics(stack,w,angle,p.ns,pol,false,(i,sample)=>{
   if(i!==active)return;
   let before=sample(0).flux;
   for(let j=0;j<optical;j++){
    const after=sample(depth*(j+1)/optical).flux;
    bins[j]+=Math.max(0,before-after)/2;before=after;
   }
  }));
  const mapped=psTransfer(bins,p.cells),Aactive=trSum(bins);
  const EQE=trSum(mapped.map((a,j)=>a*grid[j].collection));
  const R=(s.R+t.R)/2,T=(s.T+t.T)/2,A=(s.A+t.A)/2;
  const balance=Math.max(...[s,t].map(v=>Math.abs(v.R+v.T+v.A-1)));
  labCheck(balance<1e-7&&Aactive<=A+1e-7&&Math.abs(trSum(mapped)-Aactive)<1e-9);
  if(save){
   absorption.push(bins);
   generation.push(mapped.map(a=>a*p.flux/(dz*1e-7)));
  }
  return {nm:w,Rs:s.R,Rp:t.R,R,T,A,Aactive,parasitic:A-Aactive,EQE,A_W:EQE*w/1239.841984,balance};
 }
 const rows=trGrid(p.points,i=>{
  const w=i===p.points-1?p.hi:p.lo+(p.hi-p.lo)*i/(p.points-1);
  const v=point(w,p.angle,true),normal=p.angle?point(w,0,false):v;
  return {...v,EQE0:normal.EQE,delta:v.EQE-normal.EQE};
 });
 const band=p.band??0;
 labCheck(band>=0&&band<p.hi-p.lo,'Δλ < λ₂ − λ₁');
 let evaluations=0;
 const instrument=w=>{
  labCheck(++evaluations<=24000,'Разделите спектр на части|Split the spectrum into parts|请分段处理光谱');
  return point(w,p.angle,false).EQE;
 };
 const comparison=measure.map(([nm,observed])=>{
  const lo=nm-band/2,hi=nm+band/2;
  labCheck(lo>=p.lo&&hi<=p.hi,'λ₁ ≤ λ ± Δλ/2 ≤ λ₂');
  const predicted=band?psBand(instrument,lo,hi):instrument(nm);
  return {nm,observed,predicted,residual:predicted-observed};
 }).sort((a,b)=>a.nm-b.nm);
 const rmse=comparison.length?Math.sqrt(trSum(comparison.map(r=>r.residual**2))/comparison.length):null;
 const peak=rows.reduce((a,b)=>a.EQE>b.EQE?a:b);
 return {rows,comparison,rmse,peak,grid,depth,absorption,generation,active,
  error:Math.max(...rows.map(v=>v.balance)),optical};
}

function psView(r){
 const t=labText,v=r.peak;
 const map=trGrid(r.optical,i=>r.absorption.map(a=>a[i])).flat();
 const profile=r.grid.map((cell,j)=>({...cell,G:r.generation[r.rows.indexOf(v)][j]}));
 const measurements=r.comparison.length?
 '<h4>'+t('Монохроматор|Monochromator|单色仪')+'</h4><div style="max-height:180px;overflow:auto"><table style="width:100%;text-align:right"><thead><tr><th>λ, nm</th><th>'+t('Измерено|Measured|实测')+'</th><th>'+t('Расчёт|Predicted|预测')+'</th><th>Δ EQE</th></tr></thead><tbody>'+
 r.comparison.map(a=>'<tr>'+[a.nm,a.observed,a.predicted,a.residual].map(x=>'<td>'+labNumber(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':
 '<small>'+t('Для сравнения добавьте данные монохроматора.|Add monochromator data for comparison.|请添加单色仪数据进行比较。')+'</small>';
 return labMetrics({'λ peak, nm':v.nm,'EQE max':v.EQE,'A/W @ peak':v.A_W,'max |R+T+A−1|':r.error,'RMSE':r.rmse})+
 depCurve(r.rows,'nm',[['EQE','EQE θ'],['EQE0','EQE 0°'],['Aactive','A act']],'λ, nm','1',v.nm)+measurements+
 depCurve(r.rows,'nm',['Rs','Rp','T','A'],'λ, nm','1',v.nm)+
 '<h4>'+t('Поглощение в активном слое|Active layer absorption|有源层吸收')+'</h4>'+
 '<small>λ → '+r.rows[0].nm+' … '+r.rows.at(-1).nm+' nm · z ↓ 0 … '+r.depth+' nm · '+t('синий — минимум, оранжевый — максимум|blue minimum, orange maximum|蓝色最小，橙色最大')+'</small>'+
 lithoMap(map,r.rows.length,r.optical,'ΔA')+
 depCurve(profile,'z_nm',['G'],'z, nm','cm⁻³ s⁻¹ · '+labNumber(v.nm)+' nm');
}
nanoLab({
 name:'photoSpectrum',title:'Спектр и фотогенерация|Spectral response|光谱响应',
 hint:'Учебные плоские слои без рассеяния. Задайте d в нм, n и k на обоих краях спектра, 1 для активного слоя, 0 для остальных. Линейная дисперсия. S — потери на поверхности, v — скорость сбора. CSV монохроматора без заголовка, EQE в долях.|Illustrative planar films without scattering. Enter d in nm, n and k at both spectral endpoints, 1 for the active layer and 0 otherwise. Linear dispersion. Surface loss S and collection velocity v. Headerless monochromator CSV, fractional EQE.|教学平面层模型，不含散射。输入厚度（纳米）、光谱两端的 n、k。仅有源层标 1，其余为 0。线性色散。表面损耗速度 S，收集速度 v。单色仪 CSV 无标题，EQE 为小数。',
 fields:[['mode','Структура|Structure|结构',psModes.map((m,i)=>[String(i),m.name])],
 ['lo','λ₁, nm',400,100,5000],['hi','λ₂, nm',1050,100,5000],['points','N λ',101,3,401],
 ['angle','θ, °',45,0,85],['ns','n sub',1.5,1,10],['stack','d, n₁, k₁, n₂, k₂, active',psModes[0].stack],
 ['refine','Оптическая сетка|Optical mesh|光学网格',[['1','97'],['2','194'],['4','388']]],
 ['cells','N z',40,2,800],['S','S, cm/s',1000,0,1e9],['velocity','v, cm/s',1e5,1,1e9],
 ['L','L, µm',10,.001,1e5],['flux','Φ, cm⁻² s⁻¹',1e15,1,1e25],['band','Полоса прибора Δλ, нм|Instrument bandwidth, nm|仪器带宽 nm',0,0,4900],['data','CSV · λ (nm), EQE','']],
 file:'data',run:psRun,view:psView,mount:r=>observationPanel(r,true),
 setup({id}){
  const el=k=>$(id(k));
  el('mode').onchange=()=>{
   el('data').value='';$('sheetFile').value='';
   const m=psModes[+el('mode').value];
   for(const k of ['lo','hi','ns','S','L','stack'])el(k).value=m[k];
  };
 }
});
