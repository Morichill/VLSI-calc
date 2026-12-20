'use strict';
// Illustrative electron affinity (eV), gap (eV), relative permittivity, Nc,Nv (cm^-3).
const emMaterials={
 Si:[4.05,1.12,11.7,2.8e19,1.04e19],Ge:[4,.66,16,1.04e19,6e18],
 SiGe:[4.04,.94,13,2e19,9e18],SiC:[3.7,3.26,9.7,1.6e19,2.5e19],GaN:[4.1,3.4,9,2.3e18,4.6e19],
 SiO2:[.95,9,3.9],HfO2:[2.1,5.7,22],Al2O3:[1.35,8.7,9]
};
const emCases=[
 ['MOS Si/SiO₂','Si','SiO2',4.6],['MOS Si/HfO₂','Si','HfO2',4.6],
 ['MOS Ge/Al₂O₃','Ge','Al2O3',4.4],['MOS SiC/SiO₂','SiC','SiO2',5.2],
 ['MIS GaN/Al₂O₃','GaN','Al2O3',5.1],
 ['p–n · резкий|p–n · abrupt|p–n · 突变','Si',null,5],
 ['p–n · плавный|p–n · graded|p–n · 缓变','Si',null,5],['p–i–n','Si',null,5],
 ['Si/SiGe','SiGe',null,5],['Si/Ge','Ge',null,5],
 ['Шоттки n-Si|Schottky n-Si|肖特基 n-Si','Si',null,4.65],
 ['Шоттки p-Si|Schottky p-Si|肖特基 p-Si','Si',null,4.4],
 ['Шоттки SiC|Schottky SiC|肖特基 SiC','SiC',null,4.9],
 ['SOI','Si','SiO2',4.65],['Двойной затвор|Double gate|双栅','Si','SiO2',4.6],
 ['Кольцевой затвор|Wrap gate|环栅','Si','SiO2',4.6],
 ['Траншейный затвор|Trench gate|沟槽栅','Si','SiO2',4.6],
 ['IGBT · дрейф|IGBT · drift|IGBT · 漂移','Si',null,5],
 ['Охранное кольцо|Guard ring|保护环','Si',null,5],
 ['Полевой электрод|Field plate|场板','Si','SiO2',4.8]
];
// Banded Cholesky of the positive finite-volume Newton matrix.
function emSolveBand(matrix,b,nx){
 const stride=nx+1,n=b.length;
 for(let i=0;i<n;i++){
  const base=i*stride,first=Math.max(0,i-nx);
  for(let j=first;j<=i;j++){
   const q=base+i-j;
   let v=matrix[q];
   for(let k=first;k<j;k++)v-=matrix[base+i-k]*matrix[j*stride+j-k];
   if(j===i){labCheck(v>0,phConvergence);matrix[q]=Math.sqrt(v)}
   else{matrix[q]=v/matrix[j*stride];b[i]-=matrix[q]*b[j]}
  }
  b[i]/=matrix[base];
 }
 for(let i=n-1;i>=0;i--){
  for(let j=i+1;j<=Math.min(i+nx,n-1);j++)b[i]-=matrix[j*stride+j-i]*b[j];
  b[i]/=matrix[i*stride];
 }
 return b;
}
const emBack=[5,5,4.55,6.5,4.3,4.2,4.2,4.2,4.2,4.15,4.2,5,3.95,5,4.6,5,5,4.2,4.2,4.2];
function emGrid(p,linear=false){
 const k=+p.pair,[,bulk,oxide]=emCases[k],nx=16,ny=24,size=nx*ny,radial=!linear&&k===15;
 const dx=p.W*1e-7/nx,dy=p.H*1e-7/ny,vt=trKB*p.T,ref=4.6,scale=(p.T/300)**1.5;
 const area=r=>radial?2*Math.PI*r*dx:1e-4; // planar slice is 1 µm wide
 const iface=linear?12:oxide?3:k>=10&&k<=12?1:12;
 const cells=trGrid(size,i=>{
  const x=i%nx,y=Math.floor(i/nx);
  let mat=bulk,doping=-p.N,metal=false;
  if(linear)mat=y<12?(oxide||((k===8||k===9)?'Si':bulk)):bulk;
  else{
   if(oxide&&y<3)mat=oxide;
   if(k===4||k===10||k===12||k>=17)doping=p.N;
   if(k>=5&&k<=9){
    doping=y<12?-p.N:p.N;
    if(k===6)doping*=Math.abs(y-11.5)/11.5;
    if(k===7&&y>=6&&y<18)doping=0;
    if(k>=8&&y<12)mat='Si';
   }
   if(k===13&&y>=13&&y<19)mat='SiO2';
   if(k===14&&y>=21)mat='SiO2';
   if(k===15)mat=x>=13?'SiO2':bulk;
   if(k===16){
    metal=x>=6&&x<10&&y<12;
    if(x>=5&&x<11&&y<13)mat='SiO2';
   }
   if(k===17)doping=y<4?-p.N:y>=21?p.N:p.N*.02;
   if(k===18&&y<4&&(x<5||x>=10&&x<13))doping=-p.N;
   if(k===19&&x<5)mat=bulk;
  }
  const [chi,gap,eps,nc,nv]=emMaterials[mat],volume=dx*dy*area(x+.5);
  let sheetArea=y===iface?dx*area(x+.5):0;
  if(radial)sheetArea=x===12?dy*area(x+1):0;
  if(k===16){
   if(x>=5&&x<11)sheetArea=y===13?dx*area(x+.5):0;
   if((x===4||x===11)&&y>=3&&y<13)sheetArea+=dy*area(x+.5);
  }
  const fixed=linear?0:phQ*p.sheet*sheetArea;
  return {x,y,mat,doping,metal,eps,chi,gap,nc:nc*scale,nv:nv*scale,volume,fixed};
 });
 function charge(c,V){
  if(linear||!c.nc||c.metal)return [0,0,0];
  const ec=ref-c.chi-V,ev=ec-c.gap;
  const n=c.nc*Math.exp(-ec/vt),holes=c.nv*Math.exp(ev/vt);
  const frac=p.ion==='full'?1:1/(1+(c.doping>0?2:4)*Math.exp(((c.doping>0?-ec:ev)+p.activation)/vt));
  const q=phQ*c.volume;
  return [q*(holes-n+c.doping*frac),q*(n+holes+Math.abs(c.doping)*frac*(1-frac))/vt,frac];
 }
 const edges=[],contacts=[],stride=nx+1,base=new Float64Array(size*stride);
 const connect=(i,j,a)=>{
  const c=cells[i],d=cells[j];
  if(c.metal&&d.metal)return;
  if(c.metal||d.metal){
   const pos=c.metal?j:i;contact(pos,0,2*cells[pos].eps*a);return;
  }
  const g=phHarm(c.eps,d.eps)*a;
  base[stride*i]+=g;base[stride*j]+=g;base[stride*j+j-i]-=g;
  edges.push([i,j,g]);
 };
 function contact(i,key,g){base[stride*i]+=g;contacts.push([i,key,g])}
 for(let i=0;i<size;i++){
  const {x,y,eps,metal}=cells[i],h=phEps*area(x+.5)*dx/dy;
  if(x<nx-1)connect(i,i+1,phEps*area(x+1)*dy/dx);
  if(y<ny-1)connect(i,i+nx,h);
  if(metal){base[stride*i]=1;continue}
  if(radial){
   if(x===nx-1)contact(i,0,2*eps*phEps*area(nx)*dy/dx);
   if(y===ny-1&&x<13)contact(i,1,2*eps*h);
   continue;
  }
  if(!y){
   if(linear)contact(i,0,2*eps*h);
   else if(k===18||k===19){
    if(x<5)contact(i,0,2*eps*h);
    else if(k===18?x>=10&&x<13:x<14)contact(i,2,2*eps*h);
   }else if(k!==16&&(!(k<5||k===13||k===14)||x>=2&&x<14))contact(i,0,2*eps*h);
  }
  if(y===ny-1)contact(i,1,2*eps*h);
 }
 const V=new Float64Array(size);
 const initial=linear?0:ref-p.phiB;
 V.fill(initial);
 function solve(bias,aux=p.aux){
  const bc=linear?[bias,0,0]:[ref-p.phiA+bias,ref-p.phiB,ref-p.phiAux+aux];
  let iteration=0;
  for(;iteration<170;iteration++){
   const matrix=base.slice(),rhs=new Float64Array(size);
   for(let i=0;i<size;i++){
    const c=cells[i];
    if(c.metal){V[i]=bc[0];continue}
    const [q,g]=charge(c,V[i]);
    rhs[i]=q+c.fixed;matrix[i*stride]+=g;
   }
   for(const [i,j,g] of edges){
    const flow=g*(V[j]-V[i]);rhs[i]+=flow;rhs[j]-=flow;
   }
   for(const [i,key,g] of contacts)rhs[i]+=g*(bc[key]-V[i]);
   const delta=emSolveBand(matrix,rhs,nx);
   let max=0;
   for(const d of delta)max=Math.max(max,Math.abs(d));
   const damping=linear?1:Math.min(1,.12/max);
   for(let i=0;i<size;i++)V[i]+=damping*delta[i];
   if(max<1e-10)break;
  }
  labCheck(iteration<170,phConvergence);
  const Q=[0,0,0];
  for(const [i,key,g] of contacts)Q[key]+=g*(bc[key]-V[i]);
  const space=trSum(cells.map((c,i)=>charge(c,V[i])[0])),fixed=trSum(cells.map(c=>c.fixed));
  const gauss=trSum(Q)+space+fixed;
  const line=trGrid(ny,y=>{
   const i=y*nx+(k===16?3:radial?5:7),c=cells[i],Ec=ref-c.chi-V[i];
   return {z_nm:(y+.5)*dy*1e7,psi:V[i],Ec,Ev:Ec-c.gap,Ef:0,ionized:charge(c,V[i])[2]};
  });
  return {bias,aux,iterations:iteration+1,QA:Q[0],QB:Q[1],Qaux:Q[2],space,fixed,gauss,line,map:Array.from(V)};
 }
 return {solve,nx,ny,eps:cells.map(c=>c.metal?0:c.eps),materials:cells.map(c=>c.metal?'A':c.mat),radial};
}
function electroMap(p){
 const grid=emGrid(p),sweep=[];
 let eq,last;
 for(let i=0;i<=p.steps;i++){
  const result=grid.solve(p.V*i/p.steps,p.aux*i/p.steps);
  if(!i)eq=result.line;
  const {map,line,...info}=result;
  sweep.push(info);last=result;
 }
 const plus=grid.solve(p.V+p.dv),minus=grid.solve(p.V-p.dv);
 const C=(plus.QA-minus.QA)/(2*p.dv);
 const linear=emGrid(p,true),test=linear.solve(1);
 const analytic=phEps*p.W*1e-7*1e-4/(p.H*.5e-7*(1/linear.eps[0]+1/linear.eps.at(-1)));
 const rows=eq.map((q,i)=>({...q,psiV:last.line[i].psi,EcV:last.line[i].Ec,EvV:last.line[i].Ev}));
 const {solve,...geometry}=grid;
 return {rows,sweep,...geometry,map:last.map,C,analytic,numeric:test.QA,relative:test.QA/analytic-1};
}
function emDrawing(r){
 const {map,nx,ny,eps}=r,min=Math.min(...map),max=Math.max(...map),span=max-min||1;
 const w=480/nx,h=320/ny,X=i=>70+(i%nx+.5)*w,Y=i=>37+(Math.floor(i/nx)+.5)*h;
 const color=v=>'hsl('+(224-194*v)+' 63% '+(32+22*v)+'%)';
 let tiles='',borders='',lines='';
 for(let i=0;i<map.length;i++){
  const x=X(i)-w/2,y=Y(i)-h/2;
  tiles+='<rect x="'+x+'" y="'+y+'" width="'+(w+.25)+'" height="'+(h+.25)+'" fill="'+(eps[i]?color((map[i]-min)/span):'#394452')+'"><title>'+esc(r.materials[i])+' · '+labNumber(map[i])+' V</title></rect>';
  if(i%nx&&eps[i-1]!==eps[i])borders+='M'+x+' '+y+'v'+h;
  if(i>=nx&&eps[i-nx]!==eps[i])borders+='M'+x+' '+y+'h'+w;
  if(i%nx===nx-1||i+nx>=map.length)continue;
  for(let j=1;j<10;j++){
   const level=min+span*j/10;
   for(const tri of [[i,i+1,i+nx],[i+1,i+nx+1,i+nx]]){
    const pts=[];
    for(let k=0;k<3;k++){
     const a=tri[k],b=tri[(k+1)%3];
     if((map[a]<level)===(map[b]<level))continue;
     const t=(level-map[a])/(map[b]-map[a]);
     pts.push((X(a)+t*(X(b)-X(a))).toFixed(2)+' '+(Y(a)+t*(Y(b)-Y(a))).toFixed(2));
    }
    if(pts.length===2)lines+='M'+pts.join('L');
   }
  }
 }
 const bar=trGrid(80,i=>'<rect x="600" y="'+(37+i*4)+'" width="16" height="4.2" fill="'+color(1-i/79)+'"/>').join('');
 return '<svg id="emMap" viewBox="0 0 760 403" width="100%" style="max-height:420px;font-size:14px;fill:#1b3653">'+
  '<text x="70" y="23">V A = '+labNumber(r.input.V)+' V</text><text x="12" y="46">0</text><text x="5" y="357">'+r.input.H+'</text><text x="7" y="206">z, nm</text>'+
  '<g shape-rendering="crispEdges">'+tiles+'</g><path d="'+lines+'" stroke="white" stroke-width="1.4" fill="none"/><path d="'+borders+'" stroke="#112136" stroke-width="2" fill="none"/>'+
  '<text x="70" y="382">0</text><text x="287" y="382">'+(r.radial?'r':'x')+', nm</text><text x="550" y="382" text-anchor="end">'+r.input.W+'</text><g shape-rendering="crispEdges">'+bar+'</g>'+
  '<text x="628" y="49">'+labNumber(max)+' V</text><text x="628" y="357">'+labNumber(min)+' V</text></svg>';
}
function emView(r){
 const q=r.sweep.at(-1),t=labText;
 return '<h3>'+esc(t(emCases[+r.input.pair][0]))+'</h3>'+
 labMetrics({'C, fF':r.C*1e15,'QA, fC':q.QA*1e15,'QB, fC':q.QB*1e15,'Qaux, fC':q.Qaux*1e15,
  'Qρ, fC':q.space*1e15,'Qσ, fC':q.fixed*1e15,'ΣQ, C':q.gauss})+
 emDrawing(r)+'<small>'+t('Белые линии — эквипотенциали, тёмные — границы ε. Наведите на ячейку для чтения ψ.|White lines show equipotentials, dark lines mark ε jumps. Hover for ψ.|白线为等势线，深色线为介电常数界面。悬停查看电势。')+'</small>'+
 '<h3>'+t('Равновесие|Equilibrium|平衡态')+'</h3>'+
 labPlot(r.rows,'z_nm',[['Ec','Ec'],['Ev','Ev'],['Ef','EF']],'z, nm','eV')+
 labPlot(r.rows,'z_nm',[['psi','ψ(0)'],['psiV','ψ(V)']],'z, nm','V')+
 '<h3>'+t('Проверка плоского предела|Planar limit check|平面极限验证')+'</h3>'+
 labMetrics({'C 1D, fF':r.analytic*1e15,'C FV, fF':r.numeric*1e15,'ΔC / C':r.relative})+rsTable(r.sweep,32);
}
physicsLab({
 name:'electroMap',title:'Карта потенциала · 2D|Potential map · 2D|电势图 · 2D',
 hint:'Учебная электростатика без транспорта тока. Размеры в нм. W — ширина или радиус. Работы выхода в эВ. При смене структуры обновляются ΦA и ΦB. Сравнение 1D использует два незаряженных слоя.|Illustrative electrostatics without current flow. W is width or radius. Structure selection resets work functions ΦA and ΦB in eV. The 1D check uses two uncharged layers.|教学静电模型，无电流输运。W 为宽度或半径。切换结构重置功函数 ΦA 和 ΦB。1D 验证使用两个无电荷层。',
 fields:[['pair','Структура|Structure|结构',emCases.map(([s],i)=>[String(i),s])],
 ['W','W, nm',160,20,2000],['H','H, nm',240,20,2000],phTemp,
 ['phiA','ΦA, eV',4.6,3.5,7],['phiB','ΦB, eV',5,3.5,7],['phiAux','Φaux, eV',4.6,3.5,7],
 ['V','V A',.2,-.8,.8],['aux','V aux',0,-.8,.8],['steps','Шаги|Steps|步数',4,1,24],['dv','δV, V',.002,.0001,.03],
 ['N','N, cm⁻³',1e16,1e12,1e19],['sheet','Nσ, cm⁻²',1e10,-1e12,1e12],
 ['ion','Ионизация|Ionization|电离',[['partial','Неполная|Partial|不完全'],['full','Полная|Full|完全']]],
 ['activation','ΔE, eV',.045,.001,.4]],
 run(p){labCheck(Number.isInteger(p.steps));return electroMap(p)},view:emView,
 setup({id}){
  const pair=$(id('pair'));
  function update(reset){
   const k=+pair.value;
   if(reset){
    $(id('phiA')).value=emCases[k][3];
    $(id('phiB')).value=emBack[k];
   }
   for(const field of ['aux','phiAux']){
    const e=$(id(field));e.parentElement.style.display=k>=18?'':'none';
    if(k<18){e.value=e.defaultValue}
   }
  }
  update(false);pair.onchange=()=>update(true);
 }
});
