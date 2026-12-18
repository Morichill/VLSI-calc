'use strict';
Object.assign(strings,{
 nitPol:'Полярность|Polarity|极性',nitGap:'Смещения относительно GaN|Offsets from GaN|相对 GaN 的带阶',
 nitHint:'Ось z направлена из ненапряжённого GaN в слой. Psp, e₃₁, e₃₃ взяты из Bernardini et al. (1997). Остальные параметры учебные. Деформации вводятся долями. Доля Qc задаёт разбиение ΔEg между зонами. Зонная схема не учитывает изгиб и экранирование.|z points from relaxed GaN into the layer. Psp, e₃₁, e₃₃ from Bernardini et al. (1997). Other inputs are illustrative. Enter fractional strains. Qc splits the gap difference between bands. Band bending and screening are omitted.|z 轴从弛豫 GaN 指向薄层。Psp、e₃₁、e₃₃ 来自 Bernardini 等（1997）。其他参数为教学示例。应变用小数表示，Qc 用于分配带隙差。忽略能带弯曲和屏蔽。'
});
// Polarization branch and sign convention of Bernardini et al., Phys. Rev. B 56, R10024 (1997).
const nitBase={
  GaN:{rho:6.15,Psp:-.029,e31:-.49,e33:.73,Eg:3.4},
  AlN:{rho:3.255,Psp:-.081,e31:-.60,e33:1.46,Eg:6.1},
  InN:{rho:6.81,Psp:-.032,e31:-.57,e33:.97,Eg:.7}
};
for(const [formula,end,alloy] of [['GaN','GaN',false],['AlN','AlN',false],['InN','InN',false],['AlGaN','AlN',true],['InGaN','InN',true]]){
  const code=formula+'.wz',base=nitBase.GaN,target=nitBase[end];
  const mass=formulaMass(end),refMass=formulaMass('GaN');
  const mix=(key,x)=>interpolateMat(base[key],target[key],x);
  const derived=p=>{
    const x=alloy?p.x:1,M=interpolateMat(refMass,mass,x);
    return {molar_g_mol:M,rho:M/interpolateMat(refMass/base.rho,mass/target.rho,x),composition:{Ga:1-x,[end.slice(0,-1)]:x,N:1}};
  };
  const source=alloy?'Vₘ(GaN) ↔ Vₘ('+end+') · NSM':matNSM+end+'/basic.html'+(end==='InN'?' · ≈ 298.15 K':'');
  materialTemplate(code,formula,'wurtzite',target.rho,0,source,'300 K only');
  const defaults={polarity:'Ga',epsX:0,epsY:0,epsZ:0,e15:0,gxz:0,gyz:0,Qc:.7};
  if(alloy)Object.assign(defaults,{x:.25,bow:end==='AlN' ? .7 : 1.4});
  const limits={polarity:['Ga','N'],epsX:[-.1,.1],epsY:[-.1,.1],epsZ:[-.1,.1],gxz:[-.1,.1],gyz:[-.1,.1],e15:[-5,5],Qc:[0,1],x:[0,1],bow:[0,3]};
  matModels.set(code,{
    read:p=>matParams(p,defaults,limits),
    form:p=>'<small>'+tr('nitHint')+'</small>'+matSelect('polarity',tr('nitPol'),[['Ga','Ga (+c)'],['N','N (−c)']])+
      (alloy?matField('x','x ('+end.slice(0,-1)+')',p.x)+matField('bow',tr('alloyB'),p.bow):'')+
      Object.entries({epsX:'εxx',epsY:'εyy',epsZ:'εzz',gxz:'γxz',gyz:'γyz',e15:'e₁₅, C/m²',Qc:'Qc'}).map(([k,l])=>matField(k,l,p[k])).join(''),
    derive:alloy?derived:undefined,
    calc:p=>{
      const x=alloy?p.x:1,sign=p.polarity==='Ga'?1:-1;
      const e31=mix('e31',x),e33=mix('e33',x),Psp=mix('Psp',x);
      const tensor=[[0,0,0,0,p.e15,0],[0,0,0,p.e15,0,0],[e31,e31,e33,0,0,0]];
      const strain=[p.epsX,p.epsY,p.epsZ,p.gyz,p.gxz,0];
      const piezo=tensor.map(row=>sign*row.reduce((s,z,j)=>s+z*strain[j],0));
      const charge=sign*(base.Psp-Psp)-piezo[2];
      const Eg=mix('Eg',x)-(p.bow||0)*x*(1-x),dEc=p.Qc*(Eg-base.Eg);
      return {tensor_C_m2:tensor,spontaneous_C_m2:sign*Psp,piezo_C_m2:piezo,bound_C_m2:charge,bound_e_cm2:charge/1.602176634e-19/1e4,
        Eg_eV:Eg,dEc_eV:dEc,dEv_eV:dEc-(Eg-base.Eg),reference:'10.1103/PhysRevB.56.R10024'};
    },
    show:r=>{
      const m=r.result.model,e=m.tensor_C_m2;
      const y=v=>177-v*23;
      const levels=[['Ec',base.Eg,m.dEc_eV,'#2a599d'],['Ev',0,m.dEv_eV,'#098576']];
      const graph=levels.map(([name,v,d,col])=>'<path d="M35 '+y(v)+'H320V'+y(v+d)+'H630" stroke="'+col+'" stroke-width="2" fill="none"/><text x="5" y="'+y(v)+'">'+name+'</text><text x="640" y="'+y(v+d)+'">'+fmt(d,4)+' eV</text>').join('');
      $('matResult').innerHTML=matTable({'Psp, C/m²':m.spontaneous_C_m2,'e₃₁, C/m²':e[2][0],'e₃₃, C/m²':e[2][2],'Ppz,z, C/m²':m.piezo_C_m2[2],'σ, C/m²':m.bound_C_m2,'σ/q, cm⁻²':m.bound_e_cm2,'Eg, eV':m.Eg_eV})+
        '<small>'+tr('nitGap')+' · DOI '+m.reference+'</small><svg viewBox="0 0 750 246" width="100%" style="fill:#21446a;font-size:14px"><path d="M320 8V226" stroke="#9bafc1" stroke-dasharray="4 4"/>'+graph+'<text x="112" y="239">GaN</text><text x="460" y="239">'+formula+'</text></svg>';
    }
  });
}
