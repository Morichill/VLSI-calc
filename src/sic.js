'use strict';
Object.assign(strings,{
 carbideFace:'Грань|Face|晶面',carbideSite:'Позиция|Site|晶格位点',carbideAngle:'Угол с осью c, °|Angle to c, °|与 c 轴夹角，°',
 sicHelp:'Сравнение при 300 K. Модель невырожденного полупроводника с неполной ионизацией N и Al. Для 6H позиции k усреднены. Заряд заполненных акцепторных ловушек рассчитан при заданной заселённости. Скорости роста оксида, подвижности и параметры ловушек задаются для учебного сравнения граней.|300 K nondegenerate model with partial ionization of N and Al. The 6H k sites are averaged. Filled acceptor trap charge uses the specified occupancy. Oxidation rates, mobilities and traps are illustrative inputs for face comparison.|300 K 非简并模型，考虑 N、Al 不完全电离。6H 的 k 位点取平均。按输入占据率计算受主陷阱电荷。氧化速率、迁移率和陷阱参数为教学示例。',
 sicRates:'Условные скорости, нм/мин|Illustrative rates, nm/min|示例速率，nm/min',
 sicTrial:'Энергии 3C и 6H — учебные значения.|3C and 6H energies are illustrative.|3C 和 6H 能量为教学示例。'
});
const sicPhases={
 '4H':[3.211,3.26,1.7e19,2.5e19,61.4,125.5,197.9,201.3],
 '6H':[3.21,3.02,8.9e19,2.5e19,80,140,230,240],
 '3C':[3.21,2.36,1.5e19,1.2e19,55,55,250,250]
};
function sicBalance(p,phase){
  const [,gap,Nc,Nv]=sicPhases[phase],kT=8.617333262e-5*300;
  const h=p.site==='h',ed=gap-(h?p.Nh:p.Nk)*.001,ea=(h?p.Alh:p.Alk)*.001;
  let lo=-1,hi=gap+1,n,holes,donors,acceptors,F;
  for(let i=0;i<90;i++){
    F=(lo+hi)/2;
    n=Nc*Math.exp((F-gap)/kT);holes=Nv*Math.exp(-F/kT);
    donors=p.Nd/(1+2*Math.exp((F-ed)/kT));
    acceptors=p.Na/(1+4*Math.exp((ea-F)/kT));
    if(holes+donors>n+acceptors)lo=F;else hi=F;
  }
  const cubic=phase==='3C';
  const mu=cubic?p.muT:p.muT+(p.muL-p.muT)*Math.cos(p.angle*Math.PI/180)**2;
  const carbon=p.face==='C',dit=carbon?p.ditC:p.ditSi;
  return {F_eV:F,n,p:holes,Nd_ion:donors,Na_ion:acceptors,mu_cm2_Vs:mu,sigmaN_S_cm:1.602176634e-19*mu*n,
    Qit_C_cm2:-1.602176634e-19*dit*p.occupancy*p.band,oxide_nm:(carbon?p.rateC:p.rateSi)*p.minutes};
}
for(const [phase,[rho,gap,Nc,Nv,Nh,Nk,Alh,Alk]] of Object.entries(sicPhases)){
  const code='SiC.'+phase,cubic=phase==='3C';
  materialTemplate(code,'SiC',phase,rho,0,matNSM+'SiC/basic.html','300 K only');
  const defaults={face:'Si',site:cubic?'k':'h',Nd:1e16,Na:1e14,Nk,Alk,muT:800,ditSi:1e12,ditC:2e12,occupancy:.5,band:.1,rateSi:1,rateC:3,minutes:10};
  if(!cubic)Object.assign(defaults,{Nh,Alh,muL:950,angle:0});
  const ranges={face:['Si','C'],site:cubic?['k']:['h','k'],Nd:[0,1e18],Na:[0,1e18],Nk:[0,1000],Nh:[0,1000],Alk:[0,1000],Alh:[0,1000],
    muT:[1,1e5],muL:[1,1e5],angle:[0,90],ditSi:[0,1e16],ditC:[0,1e16],occupancy:[0,1],band:[0,gap],rateSi:[0,1e4],rateC:[0,1e4],minutes:[0,1e4]};
  matModels.set(code,{
    read:p=>matParams(p,defaults,ranges),
    form:p=>{
      const fields={Nd:'N, cm⁻³',Na:'Al, cm⁻³',Nh:'N(h), meV',Nk:'N(k), meV',Alh:'Al(h), meV',Alk:'Al(k), meV',muT:cubic?'μ, cm²/(V·s)':'μ⊥, cm²/(V·s)',muL:'μ∥, cm²/(V·s)',angle:tr('carbideAngle'),ditSi:'Dᵢₜ Si, cm⁻²/eV',ditC:'Dᵢₜ C, cm⁻²/eV',band:'ΔE, eV',occupancy:'fᵢₜ',rateSi:'v(Si), nm/min',rateC:'v(C), nm/min',minutes:'t, min'};
      return '<small>'+tr('sicHelp')+' '+(phase==='4H'?'Kimoto & Cooper, Appendix A · N(k) 125.5 meV':tr('sicTrial'))+'</small>'+
        matSelect('face',tr('carbideFace'),[['Si','Si'],['C','C']])+matSelect('site',tr('carbideSite'),ranges.site.map(k=>[k,k]))+
        Object.keys(fields).filter(k=>k in p).map(k=>matField(k,fields[k],p[k])).join('');
    },
    calc:p=>sicBalance(p,phase),
    show:r=>{
      const m=r.result.model;
      $('matResult').innerHTML=matTable({'Eꜰ − Eᵥ, eV':m.F_eV,'n, cm⁻³':m.n,'p, cm⁻³':m.p,'Nᴅ⁺, cm⁻³':m.Nd_ion,'Nᴀ⁻, cm⁻³':m.Na_ion,'μₙ, cm²/(V·s)':m.mu_cm2_Vs,'σₙ, S/cm':m.sigmaN_S_cm,'Qᵢₜ, C/cm²':m.Qit_C_cm2,'SiO₂, nm':m.oxide_nm});
    }
  });
}
