'use strict';

function spectralCoatingMap(result,key,label){
 const {wavelengths,angles,rows}=result,nx=wavelengths.length,ny=angles.length;
 const left=45,top=12,w=228,h=135,dx=w/nx,dy=h/ny;
 const color=value=>{
  const p=Math.max(0,Math.min(1,value));
  return 'rgb('+[246-234*p,249-136*p,252-118*p].map(Math.round).join(' ')+')';
 };
 const txt=(x,y,text,align='middle')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+align+'">'+esc(text)+'</text>';
 const cells=rows.map((r,i)=>{
  const x=left+(i%nx)*dx,y=top+(ny-1-Math.floor(i/nx))*dy;
  return '<rect data-value="'+r[key]+'" x="'+x+'" y="'+y+'" width="'+dx+'" height="'+dy+'" fill="'+color(r[key])+'"><title>'+
   esc(labNumber(r.wavelengthNm)+' nm · '+labNumber(r.angleDeg)+'° · '+key+' '+labNumber(r[key]))+'</title></rect>';
 }).join('');
 const ticks=txt(left,164,labNumber(wavelengths[0]))+
  (nx>1?txt(left+w,164,labNumber(wavelengths.at(-1))):'')+
  txt(40,top+h,labNumber(angles[0]),'end')+(ny>1?txt(40,top+9,labNumber(angles.at(-1)),'end'):'');
 return '<div><h4>'+label+'</h4><svg data-map="'+key+'" role="img" aria-label="'+label+
  '" viewBox="0 0 295 208" width="100%" style="max-height:250px;font-size:10px;fill:currentColor">'+
  cells+ticks+txt(159,180,'λ · nm')+txt(6,87,'θ · °','start')+
  '<defs><linearGradient id="spectralScale'+key+'"><stop stop-color="'+color(0)+'"/>'+
  '<stop offset="1" stop-color="'+color(1)+'"/></linearGradient></defs>'+
  '<rect x="45" y="188" width="228" height="9" fill="url(#spectralScale'+key+')" stroke="#7993a6"/>'+
  txt(39,196,'0','end')+txt(278,196,'1','start')+'</svg></div>';
}

researchLab({
 name:'spectralCoating',title:'Спектральный отклик покрытия|Spectral coating response|涂层光谱响应',
 hint:'Отражение, пропускание и поглощение по углу и длине волны.|Reflection, transmission and absorption across angle and wavelength.|随角度和波长变化的反射率、透射率和吸收率。',
 fields:[['spec','Оптический стек · JSON|Optical stack · JSON|光学叠层 · JSON',/*SPECTRAL_COATING_EXAMPLE*/'']],
 file:'spec',
 run:({spec})=>({...solveSpectralCoating(spec),input:undefined}),
 view(result){
  const t=labText,c=result.conditions,point=result.rows[Math.floor(result.wavelengths.length/2)];
  const mode=c.coherence==='coherent'?t('Когерентный|Coherent|相干'):t('Фазовое усреднение|Phase averaged|相位平均');
  const other=c.coherence==='coherent'?t('Усреднить фазу|Average phase|平均相位'):t('Когерентный расчёт|Use coherent model|使用相干模型');
  const button=Number.isInteger(c.averagedLayer)?'<button id="spectralCoatingMode">'+other+'</button>':'';
  return '<div id="spectralCoatingSummary">'+labMetrics({
   [t('Режим|Mode|模式')]:mode,[t('Поляризация|Polarization|偏振')]:c.polarization,
   'λ · nm':point.wavelengthNm,'θ · °':point.angleDeg,R:point.R,T:point.T,A:point.A,
   [t('Макс. невязка|Maximum balance error|最大平衡误差')]:result.maximumBalanceError
  })+'</div>'+button+'<div id="spectralCoatingMaps" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px">'+
   spectralCoatingMap(result,'R',t('Отражение|Reflection|反射'))+
   spectralCoatingMap(result,'T',t('Пропускание|Transmission|透射'))+
   spectralCoatingMap(result,'A',t('Поглощение|Absorption|吸收'))+'</div>';
 },
 mount(result){
  const button=$('spectralCoatingMode');
  if(button)button.onclick=()=>{
   const c=result.conditions,coherence=c.coherence==='coherent'?'phase-averaged':'coherent';
   $('spectralCoating_spec').value=JSON.stringify({...c,coherence},null,2);
   $('sheetRun').click();
  };
 }
});
