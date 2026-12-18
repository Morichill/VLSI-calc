'use strict';
physicsLab({name:'contactIV',title:'Контакты|Contacts|接触',
 hint:'Два параллельных сегмента Si. f — доля первого, k масштабирует ρc второго. ρb — сопротивление тела на площадь. P=1 даёт свободный барьер Φn, P=0 закрепляет его на Φ₀. E снижает барьер выбранного носителя. Положительная полярность прямая. При управлении током поиск ограничен ±10 В на сегментах.|Two parallel Si segments. f is first area fraction, k scales second ρc. ρb is bulk resistance times area. P=1 gives free Φn, P=0 pins it at Φ₀. E lowers the selected carrier barrier. Forward bias positive. Current control searches ±10 V across segments.|两个并联硅接触区。f 为第一区面积比，k 为第二区 ρc 倍数。ρb 为体电阻与面积乘积。P=1 对应自由势垒 Φn，P=0 钉扎于 Φ₀。E 降低所选载流子势垒。正电压为正向。电流控制时接触区电压范围 ±10 V。',
 fields:[phTemp,['kind','Контакт|Contact|接触',[['ohm','Омический|Ohmic|欧姆'],['n','Schottky n'],['p','Schottky p']]],['mode','Задано|Control|控制',[['V','V'],['I','I']]],['V','V, V',.4,-5,5],['I','I, mA',1,-1000,1000],['S','S, µm²',100,.01,1e6],['f','f',.6,.01,.99],['rho','ρc, Ω cm²',1e-5,0,1],['k','k',3,.01,100],['bulk','ρb, Ω cm²',1e-4,1e-8,5],['Rs','Rs, Ω',10,0,1e5],['barrier','Φn, eV',.72,.01,1.15],['pin','P',.7,0,1],['fixed','Φ₀, eV',.6,.01,1.15],['E','E, V/cm',1e4,0,1e6]],
 run({T,kind,mode,V,I,S,f,rho,k,bulk,Rs,barrier,pin,fixed,E}){
  const area=S*1e-8,vt=trKB*T,n=pin*barrier+(1-pin)*fixed,p=phSi(T).Eg-n;
  const lowering=kind==='ohm'?0:Math.sqrt(phQ*E/(4*Math.PI*11.7*phEps));
  const effective=(kind==='p'?p:n)-lowering;
  labCheck(kind==='ohm'||(p>0&&effective>0));
  const Js=kind==='ohm'?null:(kind==='n'?112:32)*T*T*Math.exp(-effective/vt);
  function branch(U,r,share){
    const R=bulk+r;
    const diode=kind==='ohm'||U===0?0:phRoot(x=>x+R*Js*Math.expm1(x/vt)-U,Math.min(U,0),Math.max(U,0));
    const J=kind==='ohm'?U/R:Js*Math.expm1(diode/vt);
    return {I:J*area*share,J,diode,drop:J*r,body:J*bulk};
  }
  function sample(U){
    const a=branch(U,rho,f),b=branch(U,k*rho,1-f),total=a.I+b.I;
    return {U,V:U+Rs*total,total,I1:a.I,I2:b.I,lead:Rs*total,a,b};
  }
  const target=mode==='V'?V:I*.001;
  const U=target===0?0:phRoot(x=>{const y=sample(x);return (mode==='V'?y.V:y.total)-target},-10,10);
  const point=sample(U);
  const rows=trGrid(81,i=>{
    const {V,total,I1,I2,lead}=sample(U?U*i/80:(i-40)*.001);
    return {V,total,I1,I2,lead};
  });
  return {n,p,lowering,effective:Js?effective:null,Js,point,rows};
 },
 view(r){const a=r.point;return labMetrics({'Φn, eV':r.n,Φp:r.p,'ΔΦ':r.lowering,'Φ*':r.effective,'Js, A/cm²':r.Js,'V, V':a.V,'I, A':a.total,I1:a.I1,I2:a.I2,'V Rs':a.lead,'V ρ1':a.a.drop,'V ρ2':a.b.drop,'V d1':a.a.diode,'V d2':a.b.diode})+depCurve(r.rows,'V',['total','I1','I2'],'V','A')}
});
