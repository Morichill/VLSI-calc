'use strict';
deviceLab({name:'verticalBjt',title:'Биполярный транзистор|Bipolar transistor|双极晶体管',
 hint:'Вертикальный Si, активный режим. Для профиля выбраны два соседних перехода от поверхности. Обеднение по резким границам, число Гуммеля по нейтральной области. VBE и VCB по модулю. VA по касательной при фиксированном VBE. Частота fT учитывает пролёт через базу и заряд ёмкостей.|Vertical active Si BJT. Use adjacent junctions from the surface. Abrupt depletion edges and neutral base Gummel integral. VBE and VCB magnitudes. Tangent VA at fixed VBE. fT includes base transit and capacitance charging.|垂直硅双极管，正向放大区。从表面选相邻两结。突变结耗尽近似，中性基区计算 Gummel 积分。输入 VBE 与 VCB 幅值。固定 VBE 由切线估计 VA。fT 考虑渡越和结电容。',
 fields:[dvRoute,['index','№ EB',1,1,100],['kind','E/B/C',[['npn','NPN'],['pnp','PNP']]],phTemp,['NE','NE, cm⁻³',1e19,1e15,1e21],['NB','NB, cm⁻³',1e17,1e14,1e20],['NC','NC, cm⁻³',1e16,1e13,1e20],['WE','WE, µm',.3,.01,10],['WB','WB, µm',.5,.01,10],['WC','WC, µm',3,.1,100],['area','S, µm²',100,.01,1e6],['Vbe','VBE, V',.7,.1,1.2],['Vcb','VCB, V',2,0,100],['tau','τB, ns',10,.001,1e5]],
 run({source,index,kind,T,NE,NB,NC,WE,WB,WC,area,Vbe,Vcb,tau}){
  const stage=source==='route'?dvProfile():null;
  let profile;
  if(stage){
   const z=dvJunctions(stage.rows),a=z[index-1],b=z[index];
   labCheck(a&&b,'Нужны два соседних перехода.|Two adjacent junctions required.|需要两个相邻结。');
   kind=a.before>0?'npn':'pnp';
   WE=a.x;WB=b.x-a.x;WC=stage.rows.at(-1).x-b.x;
   NE=kind==='npn'?a.Nd:a.Na;NB=kind==='npn'?a.Na:a.Nd;NC=kind==='npn'?b.Nd:b.Na;
   profile=[[0,0],...stage.rows.filter(v=>v.x>a.x&&v.x<b.x).map(v=>[v.x-a.x,Math.abs(v.N)]),[WB,0]];
  }else profile=[[0,NB],[WB,NB]];
  const sign=kind==='npn'?1:-1,vt=trKB*T,ni=phSi(T).ni,eps=phEps*11.7,A=area*1e-8;
  const DB=(sign>0?900:350)*vt,DE=(sign>0?180:420)*vt,GE=NE*WE*1e-4/DE;
  const barrier=n=>vt*Math.log(n*NB/(ni*ni));
  function depletion(n,v){
   const w=Math.sqrt(2*eps/phQ*(1/NB+1/n)*Math.max(0,barrier(n)+v));
   return {into:w*n/(NB+n)*1e4,w};
  }
  function sample(v,reverse){
   const e=depletion(NE,-v),c=depletion(NC,reverse),end=WB-c.into,W=end-e.into;
   labCheck(W>0,'База полностью обеднена.|Base fully depleted.|基区完全耗尽。');
   let dose=0;
   for(let i=1;i<profile.length;i++){
    const [x,n]=profile[i-1],[y,p]=profile[i],a=Math.max(x,e.into),b=Math.min(y,end);
    if(b>a)dose+=(b-a)*(n+(p-n)*((a+b)/2-x)/(y-x))*1e-4;
   }
   const GB=dose/DB,drive=ni**2*Math.expm1(v/vt),high=drive/NB**2;
   const factor=2/(1+Math.sqrt(1+4*high));
   const transit=(W*1e-4)**2/(2*DB),IC=sign*phQ*A*drive*factor/GB,IB=IC*(GB/GE+transit/(tau*1e-9)),IE=-(IC+IB);
   const gm=Math.abs(IC)/vt*.5*(1+1/Math.sqrt(1+4*high));
   const cap=eps*A*(1/Math.max(e.w,1e-7)+1/Math.max(c.w,1e-7));
   return {Vbe:v*sign,IC,IB,IE,beta:IC/IB,W,GB,dose,high,transit,fT:1/(2*Math.PI*(transit+cap/gm)),lgIC:phLog(Math.abs(IC)),lgIB:phLog(Math.abs(IB))};
  }
  const point=sample(Vbe,Vcb),next=sample(Vbe,Vcb+.001);
  const VA=point.IC*.001/(next.IC-point.IC)-Vcb-Vbe,Von=vt*Math.log1p((NB/ni)**2);
  const rows=trGrid(141,i=>sample(.1+(Math.max(Von+.05,Vbe)-.1)*i/140,Vcb));
  return {rows,kind,stage:stage?.stage??null,WE,WB,WC,point,VA,Von:sign*Von,balance:point.IC+point.IB+point.IE};
 },
 view(r){const p=r.point;return dvSection([[r.kind[0]+' E',r.WE,'#91c5ef'],[r.kind[1]+' B',r.WB,'#f9b4ae'],[r.kind[2]+' C',r.WC,'#91c5ef']])+
 labMetrics({'WB, µm':r.WB,'Wn, µm':p.W,'GB, s/cm⁴':p.GB,'IC, A':p.IC,'IB, A':p.IB,'IE, A':p.IE,'ΣI, A':r.balance,β:p.beta,'VA, V':r.VA,'Vhi, V':r.Von,'fT, Hz':p.fT})+
 depCurve(r.rows,'Vbe',['lgIC','lgIB'],'VBE, V','lg I',r.Von)+depCurve(r.rows,'Vbe',['beta'],'VBE, V','β')+depCurve(r.rows,'Vbe',['fT'],'VBE, V','Hz')}
});
