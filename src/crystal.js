'use strict';
Object.assign(strings,{
 crystalLab:'Решётка|Crystal cell|晶格',crystalPrimitive:'Si · примитивная|Si · primitive|Si · 原胞',crystalFull:'Si · обычная|Si · conventional|Si · 常规晶胞',
 crystalHint:'Векторы в Å по строкам. Базис в долях векторов. Плоскость hx + ky + lz = s. Оранжевые точки — узлы плоскости, крестики — локальные максимумы расстояния до атомов на сетке 8³. Координация дана для первого атома. Обратный базис без 2π.|Vectors in Å by row. Fractional basis. Plane hx + ky + lz = s. Orange points lie on the plane. Crosses mark local maxima of nearest-atom distance on an 8³ grid. Coordination is for the first atom. Reciprocal basis excludes 2π.|每行一个晶格矢量，单位 Å。基元用分数坐标。截面 hx + ky + lz = s。橙点位于截面。十字表示 8³ 网格上到原子的距离极大点。配位以首原子为中心。倒格矢不含 2π。',
 crystalInvalid:'Проверьте ячейку, уникальность позиций и индексы. До 64 позиций, до 4096 атомов в суперячейке.|Check vectors, unique sites and indices. Up to 64 sites and 4096 supercell atoms.|检查晶格、唯一位置和指数。最多 64 个位置，超胞最多 4096 个原子。',
 crystalCIF:'Нужен один блок CIF P1 без частичной заселённости, с дробными координатами и явным базисом.|Use a single P1 CIF block with full occupancy and explicit fractional sites.|需要单个 P1 CIF 数据块，完整占据及显式分数坐标。',
 crystalCoord:'Координационные сферы|Coordination shells|配位壳层',crystalVoids:'Пустоты|Voids|空隙',crystalCut:'Сечение|Section|截面',crystalNoCut:'Сечение за пределами ячейки|Plane outside cell|截面在晶胞外'
});
const cellDot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cellCross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
const cellXYZ=(v,A)=>[0,1,2].map(j=>v[0]*A[0][j]+v[1]*A[1][j]+v[2]*A[2][j]);
const cellDiff=(a,b)=>a.map((v,j)=>v-b[j]);
const fractional=x=>x-Math.floor(x);
function readCrystalCIF(text){
  // Restricted CIF 1.x reader. Do not silently treat asymmetric sites as a full cell.
  const bad=()=>{throw Error('crystalCIF')};
  if(text.length>500000||/^;/m.test(text))bad();
  const tokens=text.replace(/#[^\n]*/g,'').match(/'[^'\n]*'|"[^"\n]*"|\S+/g)||[];
  if(!/^data_/i.test(tokens[0])||tokens.filter(t=>/^data_/i.test(t)).length!==1)bad();
  const clean=s=>s?.replace(/^['"]|['"]$/g,'');
  const num=s=>{
    const v=clean(s)?.replace(/\(\d+\)(?=e|$)/i,'');
    if(!v||!Number.isFinite(+v))bad();return +v;
  };
  const items=new Map(),basis=[];
  function check(tag,value){
    const t=clean(value).replace(/\s/g,'').toLowerCase();
    if(['_symmetry_int_tables_number','_space_group_it_number'].includes(tag)&&t!=='1')bad();
    if(['_symmetry_space_group_name_h-m','_space_group_name_h-m_alt','_space_group_name_hall'].includes(tag)&&t!=='p1')bad();
    if(['_symmetry_equiv_pos_as_xyz','_space_group_symop_operation_xyz'].includes(tag)&&t!=='x,y,z')bad();
  }
  for(let i=1;i<tokens.length;){
    const key=tokens[i++].toLowerCase();
    if(key==='loop_'){
      const names=[];
      while(tokens[i]?.startsWith('_'))names.push(tokens[i++].toLowerCase());
      if(!names.length||new Set(names).size!==names.length)bad();
      while(i<tokens.length&&!/^(_|loop_|stop_)/i.test(tokens[i])){
        if(i+names.length>tokens.length)bad();
        const row=Object.create(null);
        for(const name of names){check(name,tokens[i]);row[name]=tokens[i++]}
        if(names.some(n=>n.startsWith('_atom_site_fract_'))){
          const symbol=clean(row._atom_site_type_symbol||row._atom_site_label)?.match(/^[A-Z][a-z]?/)?.[0];
          if(!symbol||row._atom_site_occupancy&&num(row._atom_site_occupancy)!==1)bad();
          basis.push([symbol,...['x','y','z'].map(k=>num(row['_atom_site_fract_'+k]))]);
        }
      }
      if(tokens[i]?.toLowerCase()==='stop_')i++;
    }else{
      if(!key.startsWith('_')||i===tokens.length||items.has(key))bad();
      check(key,tokens[i]);items.set(key,tokens[i++]);
    }
  }
  if(!basis.length)bad();
  const [a,b,c]=['a','b','c'].map(k=>num(items.get('_cell_length_'+k)));
  const [al,be,ga]=['alpha','beta','gamma'].map(k=>num(items.get('_cell_angle_'+k))*Math.PI/180);
  if(Math.min(a,b,c,al,be,ga)<=0||Math.max(al,be,ga)>=Math.PI)bad();
  const x=Math.cos(be),y=(Math.cos(al)-x*Math.cos(ga))/Math.sin(ga);
  if(x*x+y*y>=1)bad();
  return {vectors:[[a,0,0],[b*Math.cos(ga),b*Math.sin(ga),0],[c*x,c*y,c*Math.sqrt(1-x*x-y*y)]],basis};
}
function crystalCell({vectors:A,basis,repeat,hkl,s}){
  const bad=()=>{throw Error('crystalInvalid')};
  const triple=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite);
  if(!Array.isArray(A)||A.length!==3||!A.every(triple)||!triple(repeat)||!triple(hkl)||!Number.isFinite(s)||
     !hkl.some(Boolean)||!hkl.every(v=>Number.isInteger(v)&&Math.abs(v)<=100)||
     !repeat.every(v=>Number.isInteger(v)&&v>0&&v<=16)||!Array.isArray(basis)||!basis.length||basis.length>64||basis.length*repeat.reduce((a,b)=>a*b)>4096)bad();
  const V=cellDot(A[0],cellCross(A[1],A[2]));
  if(Math.abs(V)<1e-6||A.some(v=>Math.hypot(...v)>1e4))bad();
  const reciprocal=A.map((_,i)=>cellCross(A[(i+1)%3],A[(i+2)%3]).map(x=>x/V));
  const sites=basis.map(([symbol,...v])=>{
    if(!/^[A-Z][a-z]?$/.test(symbol)||!triple(v)||v.some(x=>Math.abs(x)>1e5))bad();
    return {symbol,v:v.map(fractional)};
  });
  const positions=[],shells=[];
  const shifts=[];
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)for(let k=-2;k<=2;k++)shifts.push([i,j,k]);
  for(const site of sites){
    for(const shift of shifts){
      const v=site.v.map((x,k)=>x+shift[k]);
      const radius=Math.hypot(...cellXYZ(cellDiff(v,sites[0].v),A));
      if(radius>1e-7)shells.push(radius);
    }
    for(let i=0;i<repeat[0];i++)for(let j=0;j<repeat[1];j++)for(let k=0;k<repeat[2];k++){
      const v=site.v.map((x,l)=>x+[i,j,k][l]);
      positions.push({symbol:site.symbol,xyz:cellXYZ(v,A),plane:Math.abs(cellDot(hkl,v)-s)<1e-6});
    }
  }
  for(let i=0;i<sites.length;i++)for(let j=0;j<i;j++){
    if(cellDiff(sites[i].v,sites[j].v).every(x=>Math.abs(x-Math.round(x))<1e-7))bad();
  }
  const coord=[],safe=2/Math.max(...reciprocal.map(v=>Math.hypot(...v)));
  for(const r of shells.sort((a,b)=>a-b)){
    if(r>=safe-1e-7)break;
    if(coord.length&&r-coord.at(-1).r<1e-5)coord.at(-1).count++;
    else if(coord.length<6)coord.push({r,count:1});else break;
  }
  const normal=cellXYZ(hkl,reciprocal),spacing=1/Math.hypot(...normal);
  const gcd=(a,b)=>b?gcd(b,a%b):a;
  const divisor=hkl.map(Math.abs).reduce(gcd);
  const planeSites=sites.filter(({v})=>{const t=(cellDot(hkl,v)-s)/divisor;return Math.abs(t-Math.round(t))<1e-6}).length;
  const corners=Array.from({length:8},(_,i)=>repeat.map((r,j)=>i&(1<<j)?r:0));
  const edges=[],cut=[];
  for(const [i,c] of corners.entries())for(let j=0;j<3;j++)if(!(i&(1<<j))){
    const d=corners[i|(1<<j)],u=cellDot(hkl,c)-s,v=cellDot(hkl,d)-s;
    edges.push([cellXYZ(c,A),cellXYZ(d,A)]);
    if(u*v>0)continue;
    for(const t of (u===v?[0,1]:[u/(u-v)])){
      const pt=cellXYZ(c.map((x,k)=>x+t*(d[k]-x)),A);
      if(!cut.some(q=>Math.hypot(...cellDiff(q,pt))<1e-7))cut.push(pt);
    }
  }
  // Periodic distance transform sampled on an 8³ fractional grid.
  const samples=[],near=shifts.filter(v=>v.every(x=>Math.abs(x)<=1));
  const offsets=sites.flatMap(site=>near.map(q=>cellXYZ(site.v.map((x,j)=>x+q[j]),A)));
  for(let i=0;i<512;i++){
    const f=[i%8,(i>>3)%8,i>>6].map(x=>x/8),pos=cellXYZ(f,A);
    let d=Infinity;
    for(const v of offsets)d=Math.min(d,(pos[0]-v[0])**2+(pos[1]-v[1])**2+(pos[2]-v[2])**2);
    samples.push({f,pos,d:Math.sqrt(d)});
  }
  const voids=samples.filter(({f,d})=>d>1e-6&&near.every(v=>{
    const j=v.reduce((t,x,k)=>t+((8*f[k]+x+8)%8)*(8**k),0);
    return d+1e-8>=samples[j].d;
  }));
  return {volume_A3:Math.abs(V),sites:sites.length,positions,reciprocal,coord,spacing_A:spacing,plane_cm2:planeSites*divisor*spacing/Math.abs(V)*1e16,edges,cut,voids};
}
function crystalFigure(r,showVoid){
  const project=([x,y,z])=>[.87*x-.68*y,.37*x+.46*y-z];
  const points=r.edges.flat().map(project),bounds=[0,1].map(i=>Math.min(...points.map(p=>p[i])));
  const scale=Math.min(...bounds.map((b,i)=>[720,310][i]/(Math.max(...points.map(p=>p[i]))-b||1)));
  const xy=v=>project(v).map((x,i)=>(x-bounds[i])*scale+25);
  const centre=r.cut.map(xy).reduce((a,p)=>a.map((x,i)=>x+p[i]/r.cut.length),[0,0]);
  const angle=p=>Math.atan2(p[1]-centre[1],p[0]-centre[0]);
  const polygon=r.cut.map(xy).sort((a,b)=>angle(a)-angle(b));
  return '<svg viewBox="0 0 775 370" width="100%">'+r.edges.map(([a,b])=>'<path stroke="#7894ad" d="M'+xy(a)+'L'+xy(b)+'"/>').join('')+
    '<polygon points="'+polygon.join(' ')+'" fill="#ffbd4b55" stroke="#e38c18"/>'+
    r.positions.map(p=>{const [x,y]=xy(p.xyz);return '<circle cx="'+x+'" cy="'+y+'" r="'+(r.positions.length>250?2:5)+'" fill="'+(p.plane?'#df6205':'#155f8a')+'"><title>'+esc(p.symbol)+' '+p.xyz.map(v=>fmt(v,4)).join(', ')+' Å</title></circle>'}).join('')+
    (showVoid?r.voids.map(v=>'<path stroke="#ac2684" stroke-width="2" d="M'+xy(v.pos)+'m-4 -4l8 8m0 -8l-8 8"><title>'+fmt(v.d,5)+' Å</title></path>').join(''):'')+'</svg>';
}
function openCrystal(){
  const a=5.431;
  const preset=prim=>{
    const offsets=prim?[[0,0,0]]:[[0,0,0],[0,.5,.5],[.5,0,.5],[.5,.5,0]];
    return {vectors:[0,1,2].map(i=>[0,1,2].map(j=>prim?(i===j?0:a/2):(i===j?a:0))),basis:offsets.flatMap(v=>[0,.25].map(t=>['Si',...v.map(x=>x+t)]))};
  };
  dialog(tr('crystalLab'),'<div id="crystalPanel" class="scienceLab"><small>'+tr('crystalHint')+'</small><div class="measureTools"><button id="defectLab">'+tr('defectLab')+'</button><button id="phaseLab">'+tr('binaryPhaseLab')+'</button><button id="thermoLab">'+tr('thermoLab')+'</button><button id="stoichLab">'+tr('stoichLab')+'</button><button id="cellFull">'+tr('crystalFull')+'</button><button id="cellPrim">'+tr('crystalPrimitive')+'</button><label>CIF P1<input type="file" id="cellCIF" accept=".cif"></label></div>'+
    '<div class="measureTools"><label>a, b, c<textarea id="cellVectors" rows="4" maxlength="500"></textarea></label><label>XYZ<textarea id="cellBasis" rows="4" maxlength="6000"></textarea></label>'+
    '<label>N<input id="cellRepeat" value="1 1 1"></label><label>h k l<input id="cellHKL" value="1 1 1"></label>'+matInput('cellS','s',1)+checkBox('cellVoid',tr('crystalVoids'),false)+'<button id="cellExport">JSON ↓</button></div><div id="cellData"></div></div>');
  let result;
  function fail(key){$('cellData').textContent=tr(key);$('cellExport').disabled=true}
  function render(){
    try{
      const parse=s=>s.trim().split(/\s+/).map(Number);
      const lines=id=>$(id).value.trim().split(/\r?\n/);
      const input={vectors:lines('cellVectors').map(parse),basis:lines('cellBasis').map(s=>s.trim().split(/\s+/).map((x,i)=>i?Number(x):x)),repeat:parse($('cellRepeat').value),hkl:parse($('cellHKL').value),s:$('cellS').valueAsNumber};
      const r=crystalCell(input);result={input,...r};
      $('cellData').innerHTML=matTable({'V, Å³':r.volume_A3,N:r.sites,'ΣN':r.positions.length,'d, Å':r.spacing_A,'Nₛ, cm⁻²':r.plane_cm2})+
        '<small>'+tr('crystalCoord')+' · '+r.coord.map(v=>v.count+' × '+fmt(v.r,5)+' Å').join(' · ')+'</small><small>a*, b*, c* (Å⁻¹) · '+r.reciprocal.map(v=>v.map(x=>fmt(x,5)).join(' ')).join(' / ')+'</small>'+
        (r.cut.length<3?tr('crystalNoCut'):'')+crystalFigure(r,$('cellVoid').checked);
      $('cellExport').disabled=false;
    }catch{fail('crystalInvalid')}
  }
  function load({vectors,basis}){
    $('cellVectors').value=vectors.map(v=>v.join(' ')).join('\n');
    $('cellBasis').value=basis.map(v=>v.join(' ')).join('\n');render();
  }
  labMenu($('crystalPanel'),{oxideLab:oxideSheet,kineticLab:kineticSheet,grainsLab:grainsSheet,domainsLab:domainsSheet,xrdLab:xrdSheet});
  $('defectLab').onclick=openDefectLab;
  $('phaseLab').onclick=openPhaseLab;
  $('thermoLab').onclick=openThermo;
  $('stoichLab').onclick=openStoich;
  $('cellFull').onclick=()=>load(preset(false));$('cellPrim').onclick=()=>load(preset(true));
  $('crystalPanel').onchange=e=>{if(e.target.id!=='cellCIF')render()};
  $('cellCIF').onchange=async e=>{
    const f=e.target.files[0];if(!f)return;
    try{if(f.size>500000)throw Error();const obj=readCrystalCIF(await f.text());if(e.target.isConnected)load(obj)}
    catch{if(e.target.isConnected)fail('crystalCIF')}
  };
  $('cellExport').onclick=()=>download('crystal.json',JSON.stringify(result,null,2),'application/json');
  load(preset(false));
}

strings.chemLab='Химия|Chemistry|化学';
$('chemLab').onclick=openCrystal;
