'use strict';
function dvSoft(x){return Math.max(x,0)+Math.log1p(Math.exp(-Math.abs(x)))}
deviceLab({name:'planarIV',title:'Планарный МОП|Planar MOSFET|平面 MOSFET',
 hint:'Два прямоугольника на активной маске вдоль x или размеры зазора L и перекрытия W. Боковая диффузия ΔL с каждой стороны. Компактная модель плавного перехода к инверсии. Исток заземлён, напряжения заданы по модулю, VB запирает подложку. Порог по току I*, SS в интервале I*/1000… I*/100.|Two active mask rectangles along x or gap L and common width W. Lateral diffusion ΔL per side. Smooth inversion compact model. Grounded source, voltage magnitudes, reverse body bias VB. Threshold at I*, SS from I*/1000 to I*/100.|当前掩膜选沿 x 的两个矩形，或输入间距 L 与重叠宽度 W。单侧横向扩散 ΔL。平滑反型紧凑模型。源极接地，电压取幅值，衬底反偏 VB。在 I* 提取阈值，在 I*/1000 到 I*/100 提取摆幅。',
 fields:[['kind','MOS',[['n','nMOS'],['p','pMOS']]],['geo','Геометрия|Geometry|几何',[['manual','L, W'],['mask','Маска|Mask|掩膜']]],['src','№ S',1,1,1e5],['drn','№ D',2,1,1e5],['L','L, µm',.6,.01,100],['W','W, µm',4,.01,1000],['dl','ΔL, µm',.05,0,10],phTemp,['tox','SiO₂, nm',5,.5,100],['VB','VB, V',0,0,5],['Vt','Vth₀, V',.45,.05,2],['gamma','γ, √V',.4,0,2],['d','η, V/V',.06,0,.5],['n','n',1.4,1,3],['lo','Vd₁, V',.05,.001,3],['hi','Vd₂, V',1.2,.01,5],['ref','I*, µA',1,1e-6,1000]],
 run({kind,geo,src,drn,L,W,dl,T,tox,VB,Vt,gamma,d,n,lo,hi,ref}){
  const s=kind==='n'?1:-1;
  let masks;
  if(geo==='mask'){
   const a=dvRect(src),b=dvRect(drn);
   L=b[0]-a[2];W=Math.min(a[3],b[3])-Math.max(a[1],b[1]);masks=[a,b];
  }else masks=[[0,0,W/2,W],[W/2+L,0,W+L,W]];
  const Le=L-2*dl;
  labCheck(Le>0&&W>0&&hi>lo,'Нужны Leff > 0, W > 0 и Vd₂ > Vd₁.|Require Leff > 0, W > 0 and Vd₂ > Vd₁.|要求 Leff > 0、W > 0 且 Vd₂ > Vd₁。');
  const vt=trKB*T,mu=(s>0?480:200)*(300/T)**1.5,Cox=phEps*3.9/(tox*1e-7);
  const scale=2*n*mu*Cox*W/Le*vt**2,base=Vt+gamma*(Math.sqrt(.7+VB)-Math.sqrt(.7));
  function current(g,v){
   const u=(g-base+d*v)/(2*n*vt);
   return scale*(dvSoft(u)**2-dvSoft(u-v/(2*vt))**2);
  }
  const extract=(v,level)=>phRoot(g=>current(g,v)-ref*1e-6*level,-5,10);
  const v1=extract(lo,1),v2=extract(hi,1),SS=1e3*(extract(lo,.01)-extract(lo,.001));
  const max=Math.max(hi,base+.8,v1+.2),min=Math.min(-.2,extract(hi,.001)-.1);
  const rows=trGrid(181,i=>{
   const g=min+(max-min)*i/180,low=current(g,lo),high=current(g,hi);
   const gm=v=>(current(g+.0001,v)-current(g-.0001,v))/.0002;
   return {Vg:s*g,Id1:s*low,Id2:s*high,lg1:phLog(low),lg2:phLog(high),gm1:gm(lo),gm2:gm(hi)};
  });
  const gates=trGrid(5,i=>s*max*(i+1)/5);
  const output=trGrid(101,i=>{
   const v=hi*i/100,r={Vd:s*v};
   gates.forEach((g,j)=>r['I'+j]=s*current(s*g,v));return r;
  });
  return {rows,masks,output,gates,L,W,Le,body:-s*VB,source:0,v1:s*v1,v2:s*v2,SS,DIBL:1e3*(v1-v2)/(hi-lo),gm:Math.max(...rows.map(v=>v.gm2))};
 },
 view(r){const paths=r.masks.map(v=>maskBox(...v));return labMetrics({'W, µm':r.W,'Leff, µm':r.Le,'VB, V':r.body,'Vth₁, V':r.v1,'Vth₂, V':r.v2,'SS, mV/dec':r.SS,'DIBL, mV/V':r.DIBL,'gm max, S':r.gm})+
 maskDrawing([[[paths[0]],'#54c9c3'],[[paths[1]],'#6fafff']],maskBounds(paths),null)+
 depCurve(r.rows,'Vg',['Id1','Id2'],'Vg, V','A',r.v1)+depCurve(r.rows,'Vg',['lg1','lg2'],'Vg, V','lg Id',r.v2)+depCurve(r.rows,'Vg',['gm1','gm2'],'Vg, V','S')+
 depCurve(r.output,'Vd',r.gates.map((g,i)=>['I'+i,labNumber(g,3)+' V']),'Vd, V','Id, A')}
});
