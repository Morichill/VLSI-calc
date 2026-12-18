'use strict';
courseLab({name:'probeBench',title:'Зондовый стол|Probe station|探针台',
 hint:'Выберите щуп и нажмите на контакт. Параллельная RC-цепь. Ограничение действует на амплитуду тока до оцифровки. Все данные синтетические.|Pick a probe then click a pad. Parallel RC network. Compliance limits amplitude before digitizing. Synthetic data only.|选择探针再点击触点。并联 RC 电路。量化前限制电流振幅。所有数据均为合成数据。',
 fields:[courseField('hi','HI',['A','B','C']),courseField('lo','LO',['B','C','A']),
 ['R','R_AB, Ω',1e4,1,1e12],['C','C_AB, pF',100,0,1e9],['f','f, Hz',1000,0,1e10],
 ['limit','I max, µA',100,1e-6,1e9],['bits','ADC, bit',12,2,24],['noise','σ, µA',.1,0,1e6],['zero','I₀, µA',.2,-1e6,1e6],
 courseField('fault','Контакт|Contact|接触',[['ok','R = 0'],['bad','R = 1 MΩ'],['open','∞']]),rsSeed],
 setup({id,calculate}){
  const plate=document.createElement('div');plate.className='measureTools';
  let probe='hi';
  for(const k of ['HI','LO','A','B','C']){
   const b=document.createElement('button');b.id='pad'+k;b.textContent=k;
   b.onclick=()=>{
    if(k.length===2)probe=k.toLowerCase();
    else{$(id(probe)).value=k;calculate();probe=probe==='hi'?'lo':'hi'}
    for(const key of ['hi','lo'])$('pad'+key.toUpperCase()).classList.toggle('primary',key===probe);
   };plate.append(b);
  }
  $(id('hi')).parentNode.parentNode.before(plate);$('padHI').click();
  courseLink('benchCSV','CSV · Synthetic ↓',()=>{if(!$('sheetJSON').disabled)$('sheetCSV').click()});
 },
 run({hi,lo,R,C,f,limit,bits,noise,zero,fault,seed}){
  labCheck(hi!==lo&&Number.isInteger(bits),'Короткое замыкание или разрядность|Short circuit or ADC bits|短路或位数错误');
  const rng=rsRandom(seed),ratio=[hi,lo].includes('C')?2:1,dc=ratio/R,ac=2*Math.PI*f*C*1e-12*ratio;
  const contact=fault==='bad'?1e6:0,Y=Math.hypot(dc,ac);
  const gain=fault==='open'?0:Y/Math.hypot(1+contact*dc,contact*ac);
  const lsb=2*limit/(2**bits-1),clip=v=>Math.max(-limit,Math.min(limit,v));
  const rows=trGrid(101,i=>{
   const V=(i-50)/25,truth=V*Y*1e6,signal=V*gain*1e6,limited=clip(signal);
   const measured=Math.round((clip(limited+zero+noise*rsNormal(rng))+limit)/lsb)*lsb-limit;
   return {synthetic:true,V,truth,measured,compliance:Math.abs(signal)>limit};
  });
  return {synthetic:true,rows,lsb,gain,truth:rows.map(v=>v.truth),readings:rows.map(v=>v.measured)};
 },
 view:r=>labMetrics({HI:r.input.hi,LO:r.input.lo,'µA/LSB':r.lsb,'|Y|, S':r.gain,'I max':r.rows.filter(v=>v.compliance).length})+
  depCurve(r.rows,'V',['truth','measured'],'V','µA · synthetic')
});
