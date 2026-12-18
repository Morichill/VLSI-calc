'use strict';
function nqNodeBox(r){
 const {a,b,c}=r.input,[i,j,k]=r.state.q;
 const scale=260/Math.max(a,b,c);
 const project=([x,y,z])=>[360+scale*((x-.5)*a+.45*(y-.5)*b),190+scale*(.28*(y-.5)*b-(z-.5)*c)];
 let svg='';
 for(let axis=0;axis<3;axis++){
  const count=[i,j,k][axis];
  for(let l=0;l<=count;l++){
   const points=[[0,0],[1,0],[1,1],[0,1]].map(uv=>{uv.splice(axis,0,l/count);return project(uv).join(',')});
   const color=['#147c96','#b75414','#8053b4'][axis];
   svg+='<polygon points="'+points.join(' ')+'" stroke="'+color+'" fill="'+color+'" fill-opacity="'+(l&&l<count?.4:.025)+'"/>';
  }
 }
 return dvSvg(svg+dvLabel(360,370,'(nx, ny, nz) = ('+r.state.q.join(', ')+')'),385);
}
nanoLab({name:'wireDot',title:'Проволока и точка|Wire and dot|纳米线与量子点',
 hint:'Поперечное сечение проволоки — прямоугольник a×b или круг радиуса R. Показаны восемь нижних подзон со спином, DOS с уширением Γ. Точка a×b×c с жёсткими стенками, цветные плоскости — узлы. Карта доступных переходов в модели постоянной ёмкости. Горизонталь Vg, вертикаль Vsd, нуль смещения в центре.|Wire has rectangular a×b or circular R cross section. Eight lowest spin-degenerate subbands, DOS broadening Γ. Hard-wall a×b×c dot with nodal planes. Constant-interaction map counts allowed transitions versus horizontal Vg and vertical Vsd, zero bias at center.|纳米线截面为 a×b 矩形或半径 R 的圆。显示八个低能子带，含自旋与展宽 Γ。硬壁量子点 a×b×c，彩色平面表示波节。恒定电容模型下允许跃迁数，横轴 Vg，纵轴 Vsd，中心为零偏压。',
 fields:[['shape','Сечение|Section|截面',[['box','a × b'],['radial','πR²']]],['a','a, nm',12,3,50],['b','b, nm',12,3,50],['c','c, nm',15,3,50],['R','R, nm',6,1,50],['m','m',.067,.02,2],['gamma','Γ, meV',1,.01,10],['index','№',5,1,24],['Cg','Cg, aF',4,.1,100],['Cs','Cs, aF',8,.1,100],['Cd','Cd, aF',8,.1,100]],
 run({shape,a,b,c,R,m,gamma,index,Cg,Cs,Cd}){
  labCheck(Number.isInteger(index));
  const K=nqK/m,box=[],dot=[];
  // Separable Dirichlet Hamiltonian in the sine eigenbasis.
  for(let i=1;i<=24;i++)for(let j=1;j<=24;j++){
   const e=K*Math.PI**2*((i/a)**2+(j/b)**2);
   box.push({q:[i,j],E:e});
   for(let k=1;k<=24;k++)dot.push({q:[i,j,k],E:e+K*(Math.PI*k/c)**2});
  }
  const radial=[[0,1,2.404825558],[1,1,3.83170597],[2,1,5.1356223],[0,2,5.52007811],[3,1,6.3801619]];
  const circle=radial.flatMap(([l,n,u])=>(l?[-l,l]:[0]).map(j=>({q:[j,n],E:K*(u/R)**2})));
  const ascending=(l,r)=>l.E-r.E;
  const bands=shape==='box'?box.sort(ascending).slice(0,8):circle;
  const states=dot.sort(ascending).slice(0,24),state=states[index-1],top=bands.at(-1).E*1.2;
  const rows=trGrid(401,i=>{
   const E=top*i/400;
   const DOS=trSum(bands.map(v=>{
    const d=E-v.E,r=Math.hypot(d,gamma*.001);
    return Math.sqrt((r+d)/2)/(r*Math.PI*Math.sqrt(K));
   }));
   const channels=bands.filter(v=>v.E<E).length;
   return {E,DOS,channels,G:nqG*channels};
  });
  const dispersion=trGrid(121,i=>{
   const k=Math.sqrt(top/K)*(i/60-1),row={k};
   bands.forEach((v,j)=>row['E'+j]=v.E+K*k*k);return row;
  });
  const C=Cg+Cs+Cd,Ec=phQ*1e18/(2*C),alpha=Cg/C;
  const add=trGrid(14,i=>states[i>>1].E-states[0].E+(2*i+1)*Ec);
  const Vg=add[9]/alpha,Vsd=6*Ec;
  const map=trGrid(101*161,i=>{
   const gate=(i%161)/160*Vg,sd=(1-Math.floor(i/161)/50)*Vsd;
   return add.filter(e=>Math.abs(e-alpha*gate-(Cs-Cd)*sd/(2*C))<=Math.abs(sd)/2).length;
  });
  return {rows,dispersion,bands,states,state,Ec,Vg,Vsd,map,add};
 },
 view(r){return labMetrics({'Ec, eV':r.Ec,'E dot, eV':r.state.E,...Object.fromEntries(r.bands.map((v,i)=>['E'+(i+1),v.E]))})+
 depCurve(r.dispersion,'k',r.bands.map((_,i)=>'E'+i),'nm⁻¹','eV')+depCurve(r.rows,'E',['DOS'],'eV','nm⁻¹ eV⁻¹')+depCurve(r.rows,'E',['G'],'eV','S')+
 nqNodeBox(r)+labMetrics({'Vg, V': '0 … '+labNumber(r.Vg),'Vsd, V':'±'+labNumber(r.Vsd)})+lithoMap(r.map,161,101,'N')}
});
