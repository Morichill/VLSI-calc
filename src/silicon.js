'use strict';
Object.assign(strings,{
 siCZ:'Рост кристалла|Crystal growth|晶体生长',siFace:'Ориентация|Orientation|晶向',
 siTrap:'Ловушки на границах зёрен|Grain boundary traps|晶界陷阱',siGrain:'Зерно, нм|Grain, nm|晶粒，nm',
 siAmorph:'Аморфная фаза, параметры кристаллической решётки неприменимы.|Amorphous phase, no crystal lattice parameters.|非晶相，晶格参数不适用。',
 siStack:'Создать SOI|Create SOI|生成 SOI',siBulk:'Основа, мкм|Handle, µm|基底，μm',
 siHint:'CZ и FZ задают учебные начальные Oᵢ и C. Они не меняют команду SUBSTR. Коэффициенты ICECREM приведены для исходной модели окисления. Стек SOI можно проверить перед сохранением.|CZ and FZ set illustrative initial Oᵢ and C without modifying SUBSTR. ICECREM oxidation defaults are shown below. Review the SOI stack before saving.|CZ 和 FZ 设置示例初始 Oᵢ、C，不修改 SUBSTR。下方为 ICECREM 氧化默认值。保存前可检查 SOI 叠层。',
 siDose:'Поверхностное количество в верхнем Si|Areal inventory in top Si|顶层硅中的面密度',
 siDry:'Сухое окисление|Dry oxidation|干氧化',siWet:'Влажное окисление|Wet oxidation|湿氧化'
});
materialTemplate('Si.amorphous','Si','amorphous',2.329*.982,0,'Custer et al. DOI 10.1063/1.111121 × ρ(c-Si)','α = 0 · 300 K only');
matTemplates.get('Si.amorphous').u=.1/.982;
materialTemplate('Si.poly','Si','polycrystalline',2.329,2.6,'≈ c-Si · '+matNSM+'Si/basic.html','≈ c-Si · '+matNSM+'SiGe/thermal.html');
matModels.set('Si.amorphous',{read:()=>({}),form:()=>'',calc:()=>({lattice:null}),show:()=>{$('matResult').textContent=tr('siAmorph')}});
matModels.set('Si.poly',{
  read:p=>matParams(p,{grain:150,trap:1e12},{grain:[1,1e6],trap:[0,1e16]}),
  form:p=>matField('grain',tr('siGrain'),p.grain)+matField('trap','Nₜ, cm⁻²',p.trap),
  calc:p=>({trap_cm3:3*p.trap/(1e-7*p.grain)}),
  show:r=>{$('matResult').textContent=tr('siTrap')+' · 3 Nₜ / d = '+exp(r.result.model.trap_cm3)+' cm⁻³ · '+tr('matExamples')}
});
const siGrowth={CZ:[8e17,1e16],FZ:[1e16,1e15]};
matModels.set('Si.diamond',{
  read:p=>matParams(p,{growth:'CZ',plane:'100',oi:siGrowth.CZ[0],carbon:siGrowth.CZ[1],lattice:5.431,cap:100,box:200,baseSi:525},
    {growth:['CZ','FZ'],plane:['100','111'],oi:[0,5e22],carbon:[0,5e22],lattice:[1,10],cap:[.1,1e6],box:[.1,1e6],baseSi:[.01,1e5]}),
  form:p=>'<small>'+tr('siHint')+'</small>'+matSelect('growth',tr('siCZ'),[['CZ','CZ'],['FZ','FZ']])+matSelect('plane',tr('siFace'),[['100','(100)'],['111','(111)']])+
    matField('oi','Oᵢ, cm⁻³',p.oi)+matField('carbon','C, cm⁻³',p.carbon)+matField('lattice','a₃₀₀, Å',p.lattice)+matField('cap','Si, nm',p.cap)+matField('box','BOX, nm',p.box)+matField('baseSi',tr('siBulk'),p.baseSi),
  calc:p=>{
    const h=p.cap+p.box;
    const films=validFilms([['Si ('+p.plane+')',0,p.cap],['SiO₂ (BOX)',p.cap,h],['Si',h,h+1000*p.baseSi]].map(([name,a,b])=>({name,a,b,x0:1,x1:1,sigma:0})));
    return {films,oi_cm2:p.oi*p.cap*1e-7,carbon_cm2:p.carbon*p.cap*1e-7,oxidation:siDefaults[p.plane]};
  },
  show:r=>{
    const x=r.result.model;
    $('mat_growth').oninput=()=>{
      const [o,c]=siGrowth[$('mat_growth').value];
      $('mat_oi').value=o;$('mat_carbon').value=c;
    };
    $('matResult').innerHTML='<div class="measureTools"><button id="createSOI">'+tr('siStack')+'</button>'+tr('siDose')+' · Oᵢ '+exp(x.oi_cm2)+' · C '+exp(x.carbon_cm2)+' cm⁻²</div>'+
      Object.entries(x.oxidation).map(([gas,m])=>'<details><summary>'+tr(gas==='dry'?'siDry':'siWet')+' · '+(m.kind===1?'Deal–Grove':'Power-law')+' · '+m.address+'</summary><p>'+Object.entries(m.coeff).map(([k,v])=>k+' = '+fmt(v,7)).join(' · ')+'</p></details>').join('');
    $('createSOI').onclick=()=>editFilms(x.films,true);
  }
});
