'use strict';
nanoLab({name:'photoCell',title:'Фотоэлемент|Solar cell|光伏电池',
 hint:'Спектр по строкам — λ (нм), поток фотонов на см²·с·нм, α (см⁻¹). Либо последняя карта FDTD на λ₀ при полном потоке Φ₀. Одна пара на поглощённый фотон выше Eg, вероятность сбора exp(−z/Lc). Однодиодная модель без паразитных сопротивлений.|Rows give λ (nm), photon flux per cm² s nm and α (cm⁻¹). Alternatively use the last FDTD map at λ₀ with total flux Φ₀. One pair per absorbed photon above Eg, collection exp(−z/Lc). Single diode without parasitic resistances.|每行输入 λ (nm)、光子通量 (cm⁻² s⁻¹ nm⁻¹) 和 α (cm⁻¹)。也可使用最近 FDTD 的 λ₀ 吸收分布及总通量 Φ₀。带隙以上每个吸收光子产生一对载流子，收集概率 exp(−z/Lc)。无寄生电阻的单二极管模型。',
 fields:[['source','Источник|Source|光源',[['spectrum','Спектр|Spectrum|光谱'],['fdtd','FDTD']]],phTemp,['d','d, µm',10,.001,1e3],['R','R',.1,0,.99],['flux','Φ₀, cm⁻² s⁻¹',1e17,1e5,1e21],['Eg','Eg, eV',1.12,.1,5],['Lc','Lc, µm',50,.001,1e5],['n','n',1.2,1,3],['J0','J₀, A/cm²',1e-12,1e-25,.1],['area','S, cm²',1,1e-6,1e3],['data','λ, Φ, α','350 1e14 1e5\n500 4e14 2e4\n700 5e14 4e3\n900 4e14 600\n1100 3e14 10\n1200 2e14 0']],file:'data',
 run({source,T,d,R,flux,Eg,Lc,n,J0,area,data}){
  const mono=source==='fdtd',map=mono?nqLastLight:null;
  labCheck(!mono||map,'Сначала рассчитайте FDTD.|Run FDTD first.|请先计算 FDTD。');
  const input=mono?[[map.w,flux,0]]:labNumericLines(data,3);
  labCheck((mono||input.length>=2)&&input.length<=2000&&input.every(([l,f,a],i)=>l>0&&f>=0&&a>=0&&(!i||l>input[i-1][0])));
  const cells=mono?map.field.length:200,dz=mono?map.dx*.001:d/cells;
  const profile=trGrid(cells,i=>({z:(i+.5)*dz,G:0,collected:0}));
  let Pin=0;
  const rows=input.map(([l,f,a],i)=>{
   const width=mono?1:((input[i+1]?.[0]??l)-(input[i-1]?.[0]??l))/2;
   const energy=1239.841984/l;
   Pin+=energy*phQ*f*width;
   let absorbed=0,EQE=0;
   profile.forEach((row,j)=>{
    const fraction=mono?map.field[j].absorption:(1-R)*Math.exp(-a*j*dz*1e-4)*(-Math.expm1(-a*dz*1e-4));
    const pair=energy>=Eg?fraction:0,collect=Math.exp(-row.z/Lc);
    absorbed+=fraction;EQE+=pair*collect;
    row.G+=pair*f*width/(dz*1e-4);row.collected+=pair*f*width*collect/(dz*1e-4);
   });
   return {l,f,depth:a?1e4/a:null,absorbed,EQE,IQE:absorbed?EQE/absorbed:0,responsivity:EQE/energy,J:phQ*f*EQE};
  });
  const Jph=mono?rows[0].J:nqIntegral(rows,'l','J'),Jsc=phQ*trSum(profile.map(v=>v.collected))*dz*1e-4;
  labCheck(Pin>0&&Jsc>0,'Нет собранных носителей. Проверьте спектр и Eg.|No collected carriers. Check spectrum and Eg.|无收集载流子，请检查光谱与 Eg。');
  const v=n*trKB*T,Voc=v*Math.log1p(Jsc/J0);
  const current=V=>Jsc-J0*Math.expm1(V/v);
  const Vm=phRoot(V=>V*J0*Math.exp(V/v)/v-current(V),0,Voc),Jm=current(Vm),Pm=Jm*Vm;
  const iv=trGrid(121,i=>{const V=i*Voc/120,J=current(V);return {V,J,P:V*J}});
  return {rows,profile,iv,Pin,Jph,Jsc,Iph:area*Jph,Voc,Vm,Jm,Pm,FF:Pm/(Voc*Jsc),eta:Pm/Pin};
 },
 view(r){return labMetrics({'Pin, W/cm²':r.Pin,'Iph, A':r.Iph,'∫Jλ, A/cm²':r.Jph,'Jsc, A/cm²':r.Jsc,'Voc, V':r.Voc,'Vm, V':r.Vm,'Jm, A/cm²':r.Jm,'Pm, W/cm²':r.Pm,FF:r.FF,'η, %':100*r.eta})+
 (r.rows.length>1?depCurve(r.rows,'l',['EQE','IQE'],'nm','1')+depCurve(r.rows,'l',['responsivity'],'nm','A/W')+depCurve(r.rows,'l',['depth'],'nm','µm'):labMetrics({'λ, nm':r.rows[0].l,EQE:r.rows[0].EQE,IQE:r.rows[0].IQE}))+
 depCurve(r.profile,'z',['G','collected'],'µm','cm⁻³ s⁻¹')+depCurve(r.iv,'V',['J'],'V','A/cm²',r.Vm)+depCurve(r.iv,'V',['P'],'V','W/cm²',r.Vm)}
});
