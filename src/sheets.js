'use strict';
Object.assign(strings,{
 thinInput:'Фиксировать|Hold constant|保持不变',sheetNote:'Учебный стек одинаковых листов. Плотность и проводимость вдоль плоскости вводятся на один слой. Зазоры входят в общую высоту и поперечное сопротивление. Объёмная плотность относится к материалу без зазоров.|Illustrative stack of equal sheets. In-plane conductance and density are per layer. Gaps add to height and transverse resistance. Bulk density excludes gaps.|相同薄层的教学模型。面内电导和密度按每层输入。间隙计入总厚度和横向电阻，体密度不含间隙。',
 igzoNote:'Показана плотность доступных состояний от края Ec вглубь щели. Заселённость не вычисляется. Параметры двух экспонент можно заменить измеренными.|Available states from Ec into the gap. Occupancy is not computed. Replace the two exponential components with measured parameters.|从 Ec 向带隙内显示可用态密度，不计算占据率。两组指数参数可替换为实测值。',
 thinLayers:'Число листов|Sheets|层数',thinGap:'Зазор, нм|Gap, nm|间隙，nm',thinHeight:'Толщина, нм|Thickness, nm|厚度，nm'
});
for(const [code,formula,phase,rho,thick,sheet,transverse] of [
  ['graphene','C','graphene',2.26,.335,.001,100],
  ['MoS2','MoS2','2H',5.06,.65,2e-5,.1],
  ['WSe2','WSe2','2H',9.32,.7,1e-5,.05],
  ['hBN','BN','hexagonal',2.1,.333,1e-16,1e-10]
]){
  registerLab({code:code+'.sheet',formula,phase,rho,source:'Example · 300 K',help:'sheetNote',
    fields:{layers:[1,[1,1000],()=>tr('thinLayers')],t:[thick,[.001,1e4],()=>tr('thinHeight')],
      gap:[0,[0,1e3],()=>tr('thinGap')],fix:['3D',[['3D','n (cm⁻³)'],['2D','nₛ (cm⁻²)']],()=>tr('thinInput')],
      density:[1e18,[0,1e24],'n, cm⁻³'],sheetN:[1e12,[0,1e18],'nₛ, cm⁻²'],
      sheetG:[sheet,[0,1e6],'G□, S'],sigmaZ:[transverse,[1e-30,1e10],'σ⊥, S/m'],gapZ:[.01,[1e-30,1e10],'σ gap, S/m']},
    calc:p=>{
      if(!Number.isInteger(p.layers))throw Error('matInvalid');
      const n=p.layers,d=p.t*n,g=p.gap*(n-1),G=p.sheetG*n;
      const perLayer=p.fix==='3D'?p.density*p.t*1e-7:p.sheetN;
      const RA=(d/p.sigmaZ+g/p.gapZ)*1e-9;
      return {height_nm:d+g,sheet_cm2:perLayer*n,bulk_cm3:perLayer/(p.t*1e-7),conductance_S:G,
        sheet_Ohm:G?1/G:null,parallel_S_m:G/((d+g)*1e-9),transverse_S_m:(d+g)*1e-9/RA,RA_Ohm_m2:RA};
    },
    show:r=>{
      const m=r.result.model;
      $('mat_density').disabled=r.params.fix==='2D';$('mat_sheetN').disabled=r.params.fix==='3D';
      $('matResult').innerHTML=matTable({'H, nm':m.height_nm,'Σnₛ, cm⁻²':m.sheet_cm2,'n, cm⁻³':m.bulk_cm3,'ΣG□, S':m.conductance_S,'R□, Ω':m.sheet_Ohm??'∞','σ∥, S/m':m.parallel_S_m,'σ⊥, S/m':m.transverse_S_m,'R⊥A, Ω·m²':m.RA_Ohm_m2});
    }});
}
function igzoDOS(p,e){return p.tail*Math.exp(-e/p.Et)+p.deep*Math.exp(-e/p.Ed)}
registerLab({code:'IGZO.amorphous',formula:'InGaZnO4',phase:'amorphous',rho:6.1,source:'Example · 300 K',help:'igzoNote',
  fields:{tail:[3e18,[0,1e25],'Nₜ, cm⁻³ eV⁻¹'],Et:[.04,[.0001,5],'Eₜ, eV'],deep:[2.8e17,[0,1e25],'Nᴅ, cm⁻³ eV⁻¹'],Ed:[.77,[.0001,5],'Eᴅ, eV'],spanE:[1,[.001,3],'Ec − E, eV'],t:[20,[.01,1e5],()=>tr('thinHeight')]},
  calc:p=>{
    const integral=(N,E)=>-N*E*Math.expm1(-p.spanE/E);
    const D=integral(p.tail,p.Et)+integral(p.deep,p.Ed);
    return {states_cm3:D,states_cm2:D*p.t*1e-7,dos_end:igzoDOS(p,p.spanE)};
  },
  show:r=>{
    const p=r.params,m=r.result.model;
    const points=Array.from({length:201},(_,i)=>({depth_eV:p.spanE*i/200,g_cm3_eV:igzoDOS(p,p.spanE*i/200)}));
    $('matResult').innerHTML=matTable({'∫g dE, cm⁻³':m.states_cm3,'t∫g dE, cm⁻²':m.states_cm2})+
      '<svg width="100%" viewBox="0 0 730 160"><path d="M65 15V130H700" stroke="#7396ab" fill="none"/><polyline fill="none" stroke="#008783" stroke-width="2" points="'+points.map((v,i)=>(65+i*3.15)+','+(130-110*v.g_cm3_eV/(p.tail+p.deep||1))).join(' ')+'"/><text x="10" y="14">'+exp(p.tail+p.deep)+'</text><text x="60" y="150">0</text><text x="290" y="150">Ec − E, eV</text><text x="675" y="150">'+p.spanE+'</text></svg><button id="igzoCsv">CSV ↓</button>';
    $('igzoCsv').onclick=()=>matCurveCSV('IGZO.csv',points);
  }});
