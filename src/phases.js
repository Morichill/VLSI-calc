'use strict';
Object.assign(strings,{
 binaryPhaseLab:'Фазовая диаграмма|Phase diagram|相图',phasePath:'Охлаждение|Cooling|冷却',phaseIdeal:'Идеальный|Ideal|理想',phaseRegular:'Регулярный|Regular|正规',
 phaseHelp:'Бинарный раствор, x — доля B. Энергии в Дж/моль. Сетка Δx = 0,0025. Бирюзовый — солидус, синий — ликвидус, пурпурный — спинодаль твёрдой фазы, оранжевый — общая касательная. Путь охлаждения равновесный. TDB — две одноподрешёточные фазы, включая LIQUID, один интервал a+b*T, G и L₀…₂.|Binary solution, x is the B fraction. Energies in J/mol. Δx = 0.0025. Teal solidus, blue liquidus, purple solid spinodal, orange common tangent. Equilibrium cooling. TDB accepts two single-sublattice phases with LIQUID, one interval a+b*T, G and L₀…₂.|二元溶液，x 为 B 分数，能量 J/mol。Δx = 0.0025。青色固相线，蓝色液相线，紫色固相自旋分解线，橙色公切线。平衡冷却。TDB 支持含 LIQUID 的两个单亚晶格相，单区间 a+b*T、G 和 L₀…₂。',
 phaseBad:'Проверьте состав, интервал T или формат бинарной модели TDB.|Check x, temperature range or binary TDB syntax.|检查成分、温度范围或二元 TDB 格式。',
 phaseDemo:'Учебная система A–B|Example A–B system|教学体系 A–B'
});
function binaryTDB(source){
  const bad=()=>{throw Error('phaseBad')};
  if(source.length>250000)bad();
  const chunks=source.toUpperCase().replace(/\$[^\n]*/g,'').split('!').map(t=>t.trim().replace(/\s+/g,' ')).filter(Boolean);
  const entries=[],terms=new Set(),elements=new Set(),phases=new Set();
  let low=0,high=Infinity;
  for(const line of chunks){
    if(/^(ELEMENT|TYPE_DEFINITION|DEFINE_SYSTEM_DEFAULT|DEFAULT_COMMAND|REFERENCE_SYSTEM)\s/.test(line))continue;
    if(/^PHASE \w+ \S+ 1 1(?:\.0*)?$/.test(line)||/^CONSTITUENT \w+ :[\w ,]+:$/.test(line))continue;
    const m=line.match(/^PARAMETER ([GL])\(\s*(\w+)\s*,\s*([A-Z]+)(?:\s*,\s*([A-Z]+))?\s*;\s*([012])\s*\)\s+([\d.]+)\s+([^;]+);\s*([\d.]+)\s+N(?:\s+\S+)?$/);
    if(!m)bad();
    const [,type,phase,a,b,k,from,expr,to]=m;
    if(a===b||(!b&&(type!=='G'||k!=='0')))bad();
    const linear=expr.replaceAll(' ','').match(/^([+-]?(?:\d+\.?\d*|\.\d+)(?:E[+-]?\d+)?)(?:([+-](?:\d+\.?\d*|\.\d+)(?:E[+-]?\d+)?)\*T)?$/);
    if(!linear||!Number.isFinite(+linear[1])||!Number.isFinite(+(linear[2]||0)))bad();
    low=Math.max(low,+from);high=Math.min(high,+to);
    phases.add(phase);elements.add(a);if(b)elements.add(b);
    entries.push({phase,a,b,k:+k,value:[+linear[1],+(linear[2]||0)]});
  }
  if(elements.size!==2||phases.size!==2||!phases.has('LIQUID')||!(low<high&&low>0))bad();
  const [A,B]=[...elements].sort(),solid=[...phases].find(x=>x!=='LIQUID');
  const db={low,high,A,B,solid,S:{L:[[0,0],[0,0],[0,0]]},L:{L:[[0,0],[0,0],[0,0]]}};
  for(const {phase,a,b,k,value} of entries){
    const r=db[phase==='LIQUID'?'L':'S'],key=phase+'-'+(b?'L'+k:a);
    if(terms.has(key))bad();terms.add(key);
    if(b)r.L[k]=value.map(v=>a===B&&k===1?-v:v);else r[a===A?'a':'b']=value;
  }
  for(const r of [db.S,db.L])if(!r.a||!r.b)bad();
  return db;
}
function demoBinary(L){
  return {A:'A',B:'B',solid:'SOLID',low:1,high:5000,S:{a:[0,0],b:[0,0],L:L.map(v=>[v,0])},L:{a:[12000,-12],b:[18000,-12],L:[[0,0],[0,0],[0,0]]}};
}
function phaseSlice(db,T,x){
  if(!Number.isFinite(T+x)||x<0||x>1||T<db.low||T>=db.high)throw Error('phaseBad');
  const evalT=([a,b])=>a+b*T;
  const [solid,liquid]=[db.S,db.L].map(r=>{
    const [l0,l1,l2]=r.L.map(evalT),a=evalT(r.a),b=evalT(r.b);
    return v=>{
      const z=1-2*v;
      return a*(1-v)+b*v+(v===0||v===1?0:8.314462618*T*(v*Math.log(v)+(1-v)*Math.log1p(-v)))+v*(1-v)*(l0+l1*z+l2*z*z);
    };
  });
  const grid=[],hull=[],spin=[];
  let prev=Infinity;
  for(let j=0;j<=400;j++){
    const u=j/400,S=solid(u),L=liquid(u),q={x:u,S,L,g:Math.min(S,L),phase:S<=L?'S':'L',j};
    if(!Number.isFinite(S+L))throw Error('phaseBad');
    grid.push(q);
    if(j&&j<400){
      const cur=solid(u-.0025)+solid(u+.0025)-2*S;
      if((cur<0)!==(prev<0))spin.push(u);
      prev=cur;
    }
    while(hull.length>=2){
      const a=hull.at(-2),b=hull.at(-1);
      if((b.g-a.g)*(q.x-b.x)<(q.g-b.g)*(b.x-a.x))break;
      hull.pop();
    }
    hull.push(q);
  }
  const ties=hull.slice(1).map((p,i)=>[hull[i],p]).filter(([a,b])=>b.j-a.j>1||a.phase!==b.phase);
  const pair=ties.find(([a,b])=>x>=a.x&&x<=b.x);
  const [left,right]=pair||Array(2).fill({x,phase:solid(x)<=liquid(x)?'S':'L'});
  const f=pair?(x-left.x)/(right.x-left.x):0;
  return {grid,ties,spin,path:{T_K:T,x_A:left.x,x_B:right.x,phase1:left.phase,phase2:right.phase,f1:1-f,f2:f,fLiquid:(left.phase==='L'?1-f:0)+(right.phase==='L'?f:0)}};
}
function phasePlot(db,T,x,lower,upper){
  if(!(lower>0&&lower<upper&&T>=lower&&T<=upper))throw Error('phaseBad');
  const r=phaseSlice(db,T,x),g=r.grid.flatMap(v=>[v.S,v.L]),min=Math.min(...g),max=Math.max(...g);
  const X=u=>70+620*u,Y=v=>175-145*(v-min)/(max-min||1),Z=t=>396-182*(t-lower)/(upper-lower);
  const path=(points,color)=>'<polyline fill="none" stroke="'+color+'" stroke-width="2" points="'+points.join(' ')+'"/>';
  let svg=path(r.grid.map(p=>X(p.x)+','+Y(p.S)),'#007c73')+path(r.grid.map(p=>X(p.x)+','+Y(p.L)),'#2356ad');
  for(const [a,b] of r.ties)svg+=path([X(a.x)+','+Y(a.g),X(b.x)+','+Y(b.g)],'#dc6b14');
  const rows=[];
  for(let i=0;i<=100;i++){
    const t=upper-(upper-lower)*i/100,q=phaseSlice(db,t,x);
    rows.push(q.path);
    const dot=(u,color)=>'<circle cx="'+X(u)+'" cy="'+Z(t)+'" r="1.7" fill="'+color+'"/>';
    for(const [a,b] of q.ties)if(a.phase!==b.phase)for(const p of [a,b])svg+=dot(p.x,p.phase==='S'?'#007c73':'#2356ad');
    for(const u of q.spin)svg+=dot(u,'#ad2387');
  }
  const label=(x,y,s)=>'<text x="'+x+'" y="'+y+'">'+esc(s)+'</text>';
  svg='<svg viewBox="0 0 750 425" width="100%" style="font-size:13px;fill:#1b3b5f"><path d="M70 25V175H690M70 210V396H690" fill="none" stroke="#75849b"/>'+svg+
    '<path d="M'+X(x)+' 20V396M70 '+Z(T)+'H690" stroke="#a66525" fill="none" stroke-dasharray="4 4"/>'+
    label(70,16,'G, J/mol · '+db.solid+' / LIQUID')+label(2,35,fmt(max,4))+label(2,175,fmt(min,4))+label(30,205,'T, K')+label(3,225,fmt(upper,5))+label(3,396,fmt(lower,5))+label(66,416,db.A)+label(355,416,'x ('+db.B+')')+label(690,416,db.B)+'</svg>';
  return {svg,rows,point:r.path};
}
function openPhaseLab(){
  dialog(tr('binaryPhaseLab'),'<div id="phasePanel" class="scienceLab"><small>'+tr('phaseHelp')+'</small><div class="measureTools"><select id="phaseKind">'+opt('ideal',tr('phaseIdeal'))+opt('regular',tr('phaseRegular'))+opt('rk','Redlich–Kister')+opt('tdb','TDB')+'</select><label>TDB<input id="phaseFile" type="file" accept=".tdb"></label>'+
    [['T','T, K',500],['x','x',.4],['low','T min',350],['high','T max',1650],['0','L₀, J/mol',12000],['1','L₁, J/mol',0],['2','L₂, J/mol',0]].map(([id,k,v])=>matInput('phase'+id,k,v)).join('')+
    '<button id="phaseSave">'+tr('phasePath')+' · CSV ↓</button></div><div id="phaseView"></div></div>');
  let imported,rows;
  function update(){
    const mode=$('phaseKind').value,order=['ideal','regular','rk','rk'].indexOf(mode);
    const num=k=>$('phase'+k).valueAsNumber;
    const L=[0,1,2].map(j=>{const el=$('phase'+j);el.disabled=order<0||order===0||order===1&&j>0;return el.disabled?0:el.valueAsNumber});
    try{
      const db=mode==='tdb'?imported:demoBinary(L);
      const value=phasePlot(db,num('T'),num('x'),num('low'),num('high')),p=value.point;
      rows=value.rows;
      $('phaseView').innerHTML='<small>'+esc(mode==='tdb'?db.A+'–'+db.B+' · '+db.solid+' / LIQUID':tr('phaseDemo'))+'</small>'+matTable({'x₁':p.x_A,'x₂':p.x_B,['f₁ ('+p.phase1+')']:p.f1,['f₂ ('+p.phase2+')']:p.f2,'f(L)':p.fLiquid})+value.svg;
      $('phaseSave').disabled=false;
    }catch{$('phaseView').textContent=tr('phaseBad');$('phaseSave').disabled=true}
  }
  $('phaseKind').value='regular';
  $('phasePanel').onchange=e=>{if(e.target.id!=='phaseFile')update()};
  $('phaseSave').onclick=()=>matCurveCSV('cooling.csv',rows);
  $('phaseFile').onchange=async e=>{
    const f=e.target.files[0];if(!f)return;
    imported=null;
    try{if(f.size<=250000)imported=binaryTDB(await f.text())}catch{}
    if(!e.target.isConnected)return;
    $('phaseKind').value='tdb';update();
  };
  update();
}
