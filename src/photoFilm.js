'use strict';
// Quantized row runs keep heat maps compact while the JSON retains full precision.
function lithoMap(grid,nx,ny,title){
  const low=Math.min(...grid),high=Math.max(...grid),span=high-low||1;
  const paths=Array(128).fill('');
  for(let y=0;y<ny;y++){
    const color=x=>Math.round(127*(grid[y*nx+x]-low)/span);
    for(let x=0;x<nx;){
      const tone=color(x),start=x++;
      while(x<nx&&color(x)===tone)x++;
      paths[tone]+='M'+start+' '+y+'h'+(x-start)+'v1H'+start+'Z';
    }
  }
  return labMetrics({[title]:labNumber(low)+' … '+labNumber(high)})+
    '<svg viewBox="0 0 '+nx+' '+ny+'" width="100%" height="240" preserveAspectRatio="none" shape-rendering="crispEdges">'+
    paths.map((d,i)=>d?'<path fill="hsl('+(211-i*187/127)+' 72% 43%)" d="'+d+'"/>':'').join('')+'</svg>';
}
let lastLatent=null;
function resistExposure(image,p){
  const {H,rpm,shrink,A,B,C,dose,reflect,index,lambda,gain,D,t,k,link}=p;
  const wet=H*Math.sqrt(3000/rpm),h=wet*(1-shrink),nz=40,nx=image.rows.length,dz=h/nz,dx=image.period/(nx-1);
  const M=trGrid(nz,()=>Array(nx).fill(1)),wave=trGrid(nz,j=>1+reflect+2*Math.sqrt(reflect)*Math.cos(4*Math.PI*index*(h-(j+.5)*dz)/(lambda*.001)));
  for(let step=0;step<50;step++){
    image.rows.forEach(({I},i)=>{
      let flux=I*dose/50;
      for(let j=0;j<nz;j++){
        const attenuation=Math.exp(-(A*M[j][i]+B)*dz/2);
        M[j][i]*=Math.exp(-C*flux*attenuation*wave[j]);flux*=attenuation**2;
      }
    });
  }
  const initial=M.map(row=>row.map(m=>(1-m)*gain));
  let acid=initial.map(a=>a.slice());
  const protect=M.map(row=>row.map(()=>1)),unlinked=protect.map(row=>row.slice());
  const dt=t/20;
  for(let step=0;step<20;step++){
    if(D&&dt){
      acid=acid.map(row=>trAdvance(row,dx,dt,D*1e-6/dx));
      for(let i=0;i<nx;i++){
        const col=trAdvance(acid.map(row=>row[i]),dz,dt,D*1e-6/dz);
        col.forEach((c,j)=>acid[j][i]=c);
      }
    }
    for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
      protect[j][i]*=Math.exp(-k*acid[j][i]*dt);
      unlinked[j][i]*=Math.exp(-link*acid[j][i]**2*dt);
    }
  }
  const positive=protect.map(row=>row.map(c=>1-c)),negative=unlinked.map(row=>row.map(c=>1-c));
  const rows=M.map((a,j)=>({z:(j+.5)*dz,M:depMean(a),acid0:depMean(initial[j]),acid:depMean(acid[j]),positive:depMean(positive[j]),negative:depMean(negative[j])}));
  return {rows,nx,nz,h,wet,dx,dz,positive,negative,acid,bleach:M};
}
lithoLab({
 name:'photoFilm',title:'Фоторезист|Photoresist|光刻胶',
 hint:'H₀ при 3000 об/мин, s — усадка. Модель Дилла и интерференция при λ. g — выход кислоты. D, t, k и kₓ задают прогрев PEB. Карты сверху вниз от поверхности. В позитивном тоне показано деблокирование, в негативном — сшивка.|H₀ at 3000 rpm, shrinkage s. Dill bleaching and interference at λ. Acid yield g. PEB parameters D, t, k and kₓ. Maps from surface downward. Positive deprotection and negative crosslinking.|H₀ 对应 3000 rpm，收缩 s。Dill 漂白、波长 λ 干涉和产酸量 g。烘烤参数 D、t、k、kₓ。图从上往下为深度，正胶脱保护，负胶交联。',
 fields:[['illum','Свет|Light|光',[['demo','Щели|Slits|双缝'],['last','Аббе · последний|Abbe · last|上次阿贝']]],['tone','Тон|Tone|极性',[['pos','Позитивный|Positive|正'],['neg','Негативный|Negative|负']]],['H','H₀, µm',.7,.05,3],['rpm','rpm',3000,500,10000],['shrink','s',.15,0,.7],['A','A, µm⁻¹',.8,0,10],['B','B, µm⁻¹',.15,0,10],['C','C, cm²/mJ',.025,0,.5],['dose','E, mJ/cm²',80,0,2000],['reflect','R',.08,0,1],['index','n',1.65,1,3],['lambda','λ, nm',365,100,1000],['gain','g',1,0,3],['D','D, nm²/s',15,0,1e4],['t','t, s',60,0,1000],['k','k, s⁻¹',.055,0,2],['link','kₓ, s⁻¹',.07,0,2]],
 run(p){
   const image=p.illum==='last'?lastAbbe:lithoImage({period:2,cuts:[[.6,.85],[1.15,1.4]],NA:.75,source:'axis',sigma:0,focus:0,z3:0,z4:0,leak:0,phase:0,spectrum:[[p.lambda,1]]});
   labCheck(image,'Сначала рассчитайте оптику Аббе|Run Abbe optics first|请先计算阿贝成像');
   const result=resistExposure(image,p);
   lastLatent={...result,tone:p.tone};
   return {...result,incident:image.rows,latent:p.tone==='pos'?result.positive:result.negative};
 },
 view(r){return labMetrics({'H, µm':r.wet,'h, µm':r.h,'Δz, nm':r.dz*1000,'Δx, nm':r.dx*1000})+
   lithoMap(r.latent.flat(),r.nx,r.nz,r.input.tone==='pos'?'P+ · x → z ↓':'P− · x → z ↓')+
   depCurve(r.rows,'z',['M','acid0','acid','positive','negative'],'z, µm','1')+
   lithoMap(r.acid.flat(),r.nx,r.nz,'PEB · x → z ↓')}
});
