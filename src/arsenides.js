'use strict';
Object.assign(strings,{
 substrateIII:'Подложка|Substrate|衬底',matchInP:'Согласовать с InP|Match InP|匹配 InP',
 directIII:'Прямая|Direct|直接',indirectIII:'Непрямая|Indirect|间接',bandType:'Щель|Gap|带隙',
 iiiHelp:'300 K. x — доля Al в AlGaAs и In в остальных сплавах. y — доля As. a интерполируется по Вегарду. Кривая состава не учитывает деформации. Для InAlAs задаётся учебный прогиб Γ. Для четверного сплава показана аппроксимация Γ.|300 K. x denotes Al in AlGaAs and In in the other alloys. y denotes As. Vegard lattice, unstrained bands. InAlAs uses illustrative Γ bowing. The quaternary reports a Γ fit.|300 K。x 在 AlGaAs 中表示 Al，其余合金中表示 In。y 表示 As。使用维加定律，忽略应变。InAlAs 的 Γ 弯曲为示例值，四元合金显示 Γ 拟合值。',
 sandwich:'Двойная гетероструктура|Double heterostructure|双异质结构',iiibarrier:'Барьер, нм|Barrier, nm|势垒，nm',iiiwell:'Яма, нм|Well, nm|势阱，nm',
 iiiNoMatch:'Нет решения в [0,1]|No solution in [0,1]|区间内无解'
});
// Schema shared by material cards with bounded numeric and enumerated fields.
function registerLab({code,formula,phase,rho,source,fields,calc,show,derive,help}){
  materialTemplate(code,formula,phase,rho,0,source,'300 K');
  const defaults={},ranges={};
  for(const [k,[value,range]] of Object.entries(fields)){
    defaults[k]=value;ranges[k]=typeof value==='number'?range:range.map(row=>row[0]);
  }
  matModels.set(code,{
    read:p=>matParams(p,defaults,ranges),calc,derive,show,
    form:p=>(help?'<small>'+tr(help)+'</small>':'')+Object.entries(fields).map(([k,[v,range,label]])=>{
      const title=typeof label==='function'?label():label;
      return typeof v==='number'?matField(k,title,p[k]):matSelect(k,title,range);
    }).join('')
  });
}
function labFilms(pairs){
  let z=0;
  return validFilms(pairs.map(([name,t,x=1])=>({name,a:z,b:z+=t,x0:x,x1:x,sigma:0})));
}
function iiiPoint(f,x,y=1,bow=.7){
  const mix=interpolateMat;
  let G,L=null,X=null,a,rho,composition;
  if(['GaAs','AlAs','AlGaAs'].includes(f)){
    x=f==='GaAs'?0:f==='AlAs'?1:x;
    G=1.424+1.155*x+.37*x*x;L=1.71+.69*x;X=1.9+.124*x+.144*x*x;
    a=5.6533+.0078*x;rho=5.32-1.56*x;composition={Al:x,Ga:1-x,As:1};
  }else if(f==='InP'){
    a=5.8687;G=1.344;rho=4.81;composition={In:1,P:1};
  }else if(f==='InGaAsP'){
    const g=1-x;
    a=mix(mix(5.4505,5.8687,x),mix(5.6533,6.0583,x),y);
    G=1.35+.668*g-1.068*y+.758*g*g+.078*y*y-.069*g*y-.332*g*g*y+.03*g*y*y;
    rho=mix(mix(4.14,4.81,x),mix(5.32,5.68,x),y);
    composition={In:x,Ga:g,As:y,P:1-y};
  }else if(f==='InAlAs'){
    a=mix(5.6611,6.0583,x);rho=mix(3.76,5.68,x);
    G=mix(2.949,.36,x)-bow*x*(1-x);L=mix(2.4,1.08,x);X=mix(2.168,1.37,x);
    composition={In:x,Al:1-x,As:1};
  }else{
    if(f==='InAs')x=1;
    const g=1-x;
    G=.36+.63*g+.43*g*g;L=1.08-.02*g+.65*g*g;X=1.37-.63*g+1.16*g*g;
    a=6.0583-.405*g;rho=5.68-.37*g;composition={In:x,Ga:g,As:1};
  }
  const gap=Math.min(G,L??Infinity,X??Infinity);
  return {x,a_A:a,rho,Gamma_eV:G,L_eV:L,X_eV:X,Eg_eV:gap,valley:X==null?'—':gap===G?'Γ':gap===L?'L':'X',composition};
}
function matchedIII(f,y){
  const a=iiiPoint(f,0,y).a_A,b=iiiPoint(f,1,y).a_A;
  const v=(5.8687-a)/(b-a);
  return v>=0&&v<=1?v:null;
}
for(const f of ['GaAs','AlAs','AlGaAs','InP','InAs','InGaAs','InAlAs','InGaAsP']){
  const al=f==='AlGaAs',alloy=al||['InGaAs','InAlAs','InGaAsP'].includes(f);
  const fields={sub:[f.startsWith('In')?'InP':'GaAs',[['InP','InP'],['GaAs','GaAs']],()=>tr('substrateIII')]};
  if(alloy)fields.x=[al ? .3 : .53,[0,1],al?'x (Al)':'x (In)'];
  if(f==='InGaAsP')fields.y=[.7,[0,1],'y (As)'];
  if(f==='InAlAs')fields.bow=[.7,[0,2],()=>tr('alloyB')];
  if(al){
    fields.barrier=[40,[.01,1e6],()=>tr('iiibarrier')];
    fields.well=[12,[.01,1e6],()=>tr('iiiwell')];
  }
  const page=f==='InGaAsP'?'GaInAsP':f==='InGaAs'?'GaInAs':f==='AlAs'?'AlGaAs':f;
  const pick=p=>iiiPoint(f,p.x??0,p.y,p.bow);
  registerLab({code:f+'.zb',formula:f,phase:'zinc blende',rho:pick({}).rho,fields,help:'iiiHelp',
    source:f==='InAlAs'?'AlAs ↔ InAs · '+matNSM:matNSM+page+'/basic.html',
    derive:alloy?p=>{
      const {composition,rho}=pick(p);
      return {composition,rho,molar_g_mol:Object.entries(composition).reduce((s,[k,v])=>s+atomicMass[k]*v,0)};
    }:undefined,
    calc:p=>{
      const v=pick(p);
      v.misfit=v.a_A/iiiPoint(p.sub,0).a_A-1;
      if(alloy)v.matchInP=matchedIII(f,p.y);
      if(al){
        const x=p.x;
        v.dEc_eV=x<=.41 ? .79*x:.475-.335*x+.143*x*x;
        v.dEv_eV=v.dEc_eV-(v.Eg_eV-1.424);
        const barrier=['AlGaAs',p.barrier,x];
        v.films=labFilms([barrier,['GaAs',p.well,0],barrier]);
      }
      return v;
    },
    show:r=>{
      const m=r.result.model,p=r.params;
      const stats={'a, Å':m.a_A,'f, %':100*m.misfit,'Γ, eV':m.Gamma_eV,'L, eV':m.L_eV,'X, eV':m.X_eV,'Eg, eV':m.Eg_eV};
      if(m.valley!=='—')stats[tr('bandType')]=tr(m.valley==='Γ'?'directIII':'indirectIII')+' ('+m.valley+')';
      const panel=$('matResult');
      panel.innerHTML=matTable(stats);
      if(!alloy)return;
      const rows=Array.from({length:101},(_,i)=>{
        const {composition,...v}=iiiPoint(f,i/100,p.y,p.bow);return v;
      });
      if(al){
        const x=80+550*p.barrier/(2*p.barrier+p.well),y=710-x;
        const line=(base,d,color)=>'<path d="M80 '+(base-d*60)+'H'+x+'V'+base+'H'+y+'V'+(base-d*60)+'H630" stroke="'+color+'" fill="none" stroke-width="2.5"/>';
        panel.insertAdjacentHTML('beforeend',matTable({'ΔEc, eV':m.dEc_eV,'ΔEv, eV':m.dEv_eV})+
          '<svg viewBox="0 0 710 188" width="100%"><rect x="'+x+'" y="8" width="'+(y-x)+'" height="170" fill="#e1f3ff"/>'+line(59,m.dEc_eV,'#22579a')+line(144,m.dEv_eV,'#077771')+'<text x="30" y="56">Ec</text><text x="30" y="146">Ev</text><text x="355" text-anchor="middle" y="104">AlGaAs / GaAs / AlGaAs</text></svg><button id="iiiStack">'+tr('sandwich')+'</button>');
        $('iiiStack').onclick=()=>editFilms(m.films,true);
      }
      panel.insertAdjacentHTML('beforeend','<button id="iiiMatch" '+(m.matchInP==null?'disabled':'')+'>'+tr('matchInP')+' · '+(m.matchInP==null?tr('iiiNoMatch'):fmt(m.matchInP,6))+'</button><button id="iiiCSV">CSV ↓</button>'+alloyChart(rows,[['a_A','a, Å','#136e79'],['Eg_eV','Eg, eV','#305aa4']],p.x));
      $('iiiMatch').onclick=()=>{$('mat_sub').value='InP';$('mat_x').value=m.matchInP;$('mat_x').dispatchEvent(new Event('input',{bubbles:true}))};
      $('iiiCSV').onclick=()=>matCurveCSV(f+'.csv',rows);
    }
  });
}
