'use strict';
Object.assign(strings,{
 metalNote:'Учебные значения около 300 K. Для линии поправка на рассеяние у поверхности первого порядка, p — доля зеркальных отражений. Для цилиндрической пробки используется объёмное ρ. Облицовка уменьшает сечение, её собственный ток не учитывается.|Illustrative values near 300 K. First-order line surface scattering, p is specularity. Cylindrical vias use bulk resistivity. Liner reduces cross section, its current is neglected.|约 300 K 示范值。导线采用一阶表面散射修正，p 为镜面反射率。圆柱通孔采用体电阻率。衬层减少截面，忽略衬层电流。',
 metalLiner:'Облицовка|Liner|衬层',metalThin:'Размер сравним с λ. Поправка служит только оценкой.|Dimension comparable to λ. Estimate only.|尺寸与平均自由程相近，仅作估算。',
 metalPlug:'Пробка|Via|通孔',metalLine:'Линия|Line|导线',metalRole:'Назначение|Role|用途',
 metalRoles:'Проводник,Пробка,Адгезия,Барьер,Диффузионный барьер,Электрод,Силицид|Conductor,Via,Adhesion,Barrier,Diffusion barrier,Electrode,Silicide|导线,通孔,黏附层,阻挡层,扩散阻挡层,电极,硅化物'
});
// density, resistivity (micro-ohm cm), path length (nm), work function (eV), role
const metalData=[
 ['Al','fcc',2.70,2.65,16,4.28,0],['Cu','fcc',8.96,1.68,39,4.65,0],
 ['W','bcc',19.25,5.6,12,4.55,1],['Ti','hcp',4.51,42,3,4.33,2],
 ['TiN','cubic',5.22,25,4,4.6,3],['TaN','cubic',14.3,180,2,4.7,4],
 ['Pt','fcc',21.45,10.6,8,5.65,5],['NiSi','orthorhombic',5.85,15,4,4.65,6],
 ['CoSi','B20',6.6,120,2,4.6,6],['CoSi2','cubic',4.95,18,5,4.7,6]
];
function metalLineResistance(p,resistivity=p.bulk,path=p.mfp){
  const liner=p.liner==='—'?0:p.linerT,w=p.width-2*liner,t=p.height-liner;
  if(w<=0||t<=0)throw Error('matInvalid');
  const factor=1+3/8*(1-p.specular)*path*(1/w+1/t);
  const effective=resistivity*factor;
  return {area_nm2:w*t,rho_uOhm_cm:effective,R_Ohm:effective*1e4*p.length/(w*t),sheet_Ohm:10*effective/t,
    sigma_S_m:1e8/effective,thin:Math.min(w,t)<3*path&&p.specular<1};
}
for(const [formula,phase,rho,bulk,mfp,work,role] of metalData){
  const fields={bulk:[bulk,[.001,1e6],'ρ₀, μΩ·cm'],mfp:[mfp,[0,1e4],'λ, nm'],specular:[.3,[0,1],'p'],work:[work,[0,15],'Φ, eV'],
    length:[10,[.001,1e6],'L, μm'],width:[200,[.1,1e7],'w, nm'],height:[150,[.1,1e7],'t, nm'],
    liner:['—',['—','Ti','TiN','TaN'].map(s=>[s,s]),()=>tr('metalLiner')],linerT:[5,[0,1e4],'δ, nm']};
  if(formula==='W')Object.assign(fields,{diam:[120,[.1,1e6],'Ø, nm'],depth:[400,[.1,1e6],'h, nm'],vias:[1,[1,1e6],'N']});
  registerLab({code:formula+'.contact',formula,phase,rho,source:'Example · 300 K',fields,help:'metalNote',
    calc:p=>{
      const line=metalLineResistance(p);
      const refs=metalData.slice(0,2).map(([name,,,r,l])=>({name,...metalLineResistance(p,r,l)}));
      const m={line,refs};
      if(formula==='W'){
        const d=p.diam-(p.liner==='—'?0:2*p.linerT);
        if(d<=0||!Number.isInteger(p.vias))throw Error('matInvalid');
        m.via_Ohm=p.bulk*10*p.depth/(Math.PI*d*d/4*p.vias);
      }
      return m;
    },
    show:r=>{
      const {line,refs,via_Ohm}=r.result.model;
      const data={[tr('metalRole')]:tr('metalRoles').split(',')[role],'ρ, μΩ·cm':line.rho_uOhm_cm,'σ, S/m':line.sigma_S_m,'R□, Ω':line.sheet_Ohm,[tr('metalLine')+', Ω']:line.R_Ohm};
      if(via_Ohm!=null)data[tr('metalPlug')+', Ω']=via_Ohm;
      const max=Math.max(...refs.map(v=>v.R_Ohm));
      $('matResult').innerHTML=matTable(data)+'<svg width="100%" viewBox="0 0 760 95">'+refs.map((v,i)=>'<g transform="translate(0,'+(i*40+5)+')"><text y="21" x="10">'+v.name+'</text><rect x="58" y="0" width="'+500*v.R_Ohm/max+'" height="27" fill="'+(i?'#c17836':'#497da3')+'"/><text x="570" y="21">'+fmt(v.R_Ohm,6)+' Ω</text></g>').join('')+'</svg>'+
        (line.thin||refs.some(v=>v.thin)?'<small id="metalWarning">'+tr('metalThin')+'</small>':'');
    }});
}
