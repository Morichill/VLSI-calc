'use strict';
// Periodic 2-D section, row zero on the substrate. Entries in the exported
// ASCII maps are in the same order as CSV rows, not screen coordinates.
const sectionH=['h','h, nm',80,.000001,1e7];
const sectionSeed=['seed','Seed',53,1,2147483646];
function sectionImage(r,palette,legend){
 const c=document.createElement('canvas');
 c.width=r.map[0].length;c.height=r.map.length;
 const ctx=c.getContext('2d');
 for(let j=0;j<c.height;j++){
  const row=r.map[j];
  for(let i=0,end;i<c.width;i=end){
   for(end=i+1;end<c.width&&row[end]===row[i];end++);
   ctx.fillStyle=palette[row[i]];
   ctx.fillRect(i,c.height-1-j,end-i,1);
  }
 }
 return '<figure style="margin:10px auto;text-align:center"><img id="sectionImage" style="width:100%;max-height:340px;object-fit:contain;image-rendering:pixelated" src="'+c.toDataURL()+'" alt="'+esc(legend)+'"><figcaption>'+esc(legend)+' · '+labNumber(c.width*r.pitch)+' × '+labNumber(c.height*(r.dy??r.pitch))+' nm</figcaption></figure>';
}
function porousFilm({h,n,w,stick,walk,rho,seed}){
 labCheck([n,w,walk].every(Number.isInteger));
 const random=depRand(seed),top=new Uint16Array(w),pitch=h/n;
 // Each arrival adds exactly one cell. Side capture may bridge a valley,
 // while a mobile particle descends to a local minimum without overhang.
 const positions=new Uint32Array(w*n);
 for(let i=0;i<positions.length;i++){
  let x=Math.floor(random()*w);
  const left=(x+w-1)%w,right=(x+1)%w;
  if(random()<stick)top[x]=Math.max(top[x]+1,top[left],top[right]);
  else{
   for(let j=0;j<walk;j++){
    const l=(x+w-1)%w,r=(x+1)%w;
    if(top[x]<=Math.min(top[l],top[r]))break;
    x=top[l]===top[r]?(random()<.5?l:r):top[l]<top[r]?l:r;
   }
   top[x]++;
  }
  positions[i]=(top[x]-1)*w+x;
 }
 const height=Math.max(...top),grid=new Uint8Array((height+1)*w);
 for(const pos of positions)grid[pos]=1;
 // Flood from a complete air row above the local envelope, four neighbours.
 const queue=new Uint32Array(grid.length);
 let tail=0;
 function visit(i){
  if(!grid[i]){queue[tail++]=i;grid[i]=2}
 }
 visit(height*w);
 for(let head=0;head<tail;head++){
  const i=queue[head],x=i%w;
  if(i>=w)visit(i-w);
  if(i<height*w)visit(i+w);
  visit(x?i-1:i+w-1);visit(x===w-1?i-w+1:i+1);
 }
 const map=[],rows=[];
 let open=0,closed=0;
 for(let y=0;y<height;y++){
  let a=0,b=0,solid=0,row='';
  for(let x=0;x<w;x++){
   if(y>=top[x])row+='.';
   else if(grid[y*w+x]===1){solid++;row+='#'}
   else if(grid[y*w+x]===2){a++;row+='o'}
   else{b++;row+='x'}
  }
  open+=a;closed+=b;map.push(row);
  const total=solid+a+b;
  rows.push({z:(y+.5)*pitch,solid,open:a,closed:b,porosity:(a+b)/total,accessible:a/total,isolated:b/total});
 }
 const area=trSum(top),mean=area/w,phi=(open+closed)/area;
 return {layers:[],map,rows,pitch,area,open,closed,phi,rho:rho*(1-phi),mean:mean*pitch,
  rq:pitch*Math.sqrt(depMean(Array.from(top,v=>(v-mean)**2)))};
}
growthLab({
 name:'porosity',title:'Пористость плёнки|Film porosity|薄膜孔隙率',
 hint:'h — толщина без пор, n — число плотных рядов, w — ширина в ячейках. p — вероятность бокового захвата, L — число шагов релаксации. Доступность пор проверяется с поверхности в плоском сечении. Масштаб ячейки h/n.|h is the dense equivalent thickness, n dense rows, w cells across. p selects side capture, L limits downhill hops. Pores connect to the surface in 2D. Cell pitch h/n.|h 为致密等效厚度，n 为致密行数，w 为横向格数。p 为侧向捕获概率，L 为下坡步数。按二维表面连通性识别孔隙。格距 h/n。',
 fields:[sectionH,['n','n',64,8,128],['w','w',192,32,256],['stick','p',.45,0,1],['walk','L',3,0,16],['rho','ρ₀, g/cm³',2.33,.01,30],sectionSeed],
 run:porousFilm,
 view:r=>labMetrics({'φ, %':100*r.phi,'φₒ, %':100*r.open/r.area,'φₓ, %':100*r.closed/r.area,'ρ, g/cm³':r.rho,'⟨h⟩, nm':r.mean,'Rq, nm':r.rq})+
  sectionImage(r,{'.':'#e7edf1','#':'#234858',o:'#12bdac',x:'#f3ae43'},labText('Бирюзовые поры открыты, янтарные замкнуты. Подложка внизу.|Teal pores are open, amber pores closed. Substrate below.|青色为开孔，琥珀色为闭孔。衬底在下方。'))+
  depCurve(r.rows,'z',[['porosity','φ'],['accessible','φₒ'],['isolated','φₓ']],'z, nm','1')
});

function misfitNetwork({h,f,b,nu,L,alpha,cooling,M,n0,k}){
 // Equal orthogonal arrays of 60° lines, effective in-plane component b/2.
 const mismatch=f*.01,hc=trCritical(mismatch,nu,b);
 const rows=trGrid(151,i=>{
  const z=h*i/150;
  const R=hc!==null&&z>hc?(1-hc/z)*(-Math.expm1((hc-z)/L)):0;
  const lines=2*Math.abs(mismatch)*R/b;
  const elastic=-mismatch*(1-R)+alpha*cooling*1e-6;
  return {z,R,lines_cm:1e7*lines,spacing_nm:lines?1/lines:null,elastic,
   stress_MPa:1000*M*elastic,energy_J_m2:M*z*elastic**2,thread_cm2:n0/(1+n0*k*1e-4*z*1e-7)};
 });
 return {layers:[],hc,rows,...rows.at(-1)};
}
growthLab({
 name:'misfitNet',title:'Дислокации|Dislocations|位错',
 hint:'Однородная эпитаксия, |f| ≤ 4 %. f — рассогласование решётки плёнки относительно подложки, b — вектор Бюргерса, L — длина релаксации. Δα = α плёнки − α подложки, ΔT — величина охлаждения. Сетка 60° и независимая аннигиляция прорастающих дислокаций. Для SiC/Si с большим рассогласованием неприменимо.|Uniform epitaxy, |f| ≤ 4 %. f is film mismatch relative to substrate, b Burgers magnitude, L relaxation length. Δα = film minus substrate, ΔT cooling drop. 60° array with independent threading annihilation. Excludes high-mismatch SiC/Si.|均匀外延，|f| ≤ 4 %。f 为相对衬底的晶格失配，b 为柏氏矢量模长，L 为弛豫长度。Δα 为膜减衬底，ΔT 为降温幅度。60°位错阵列，独立穿透位错湮灭。不适用于大失配 SiC/Si。',
 fields:[sectionH,['f','f, %',.8,-4,4],['b','b, nm',.384,.05,2],['nu','ν',.28,0,.49],['L','L, nm',30,.01,1e6],['M','M, GPa',180,1,1500],['alpha','Δα, ppm/K',.5,-30,30],['cooling','ΔT, K',600,0,2000],['n0','N₀, cm⁻²',1e9,0,1e13],['k','k, µm',.2,0,100]],
 run:misfitNetwork,
 view:r=>labMetrics({'hc, nm':r.hc,'R, %':r.R*100,'D, nm':r.spacing_nm,'1/D, cm⁻¹':r.lines_cm,'N, cm⁻²':r.thread_cm2,'σ, MPa':r.stress_MPa,'U, J/m²':r.energy_J_m2})+
 depCurve(r.rows,'z',['R'],'h, nm','1',r.hc??-1)+depCurve(r.rows,'z',[['stress_MPa','σ']],'h, nm','MPa')+depCurve(r.rows,'z',[['thread_cm2','N']],'h, nm','cm⁻²')
});

// Weighted nearest arrival on a periodic strip. Nuclei occupy distinct
// substrate sites. Tilt controls the growth speed along the film normal.
function columnSection({h,width,count,anis,tilt,seed}){
 labCheck(Number.isInteger(count));
 const random=depRand(seed),w=240,pitch=width/w,n=Math.max(2,Math.round(h/pitch));
 labCheck(h<=480*pitch&&h>=2*pitch,'Нужно 2 ≤ 240 h/W ≤ 480|Require 2 ≤ 240 h/W ≤ 480|需满足 2 ≤ 240 h/W ≤ 480');
 const sites=trGrid(w,i=>i),grains=trGrid(count,i=>{
  const x=sites.splice(Math.floor(random()*sites.length),1)[0],theta=(2*random()-1)*tilt;
  const speed=1-anis*Math.sin(theta*Math.PI/180)**2;
  return {key:String.fromCharCode(i<26?65+i:71+i),x:(x+.5)*pitch,theta,speed,cells:0,top:0};
 });
 const rows=[],map=[],palette={};
 let edges=0;
 for(const [i,g] of grains.entries())palette[g.key]='hsl('+((i*137)%360)+' 50% '+(41+i%3*11)+'%)';
 for(let j=0;j<n;j++){
  let row='',changes=0,angle=0;
  const z=(j+.5)*h/n;
  for(let i=0;i<w;i++){
   const x=(i+.5)*pitch;
   let winner,best=Infinity;
   for(const g of grains){
    const d=Math.abs(x-g.x),dx=Math.min(d,width-d);
    const time2=(dx*dx+z*z)/(g.speed*g.speed);
    if(time2<best){winner=g;best=time2}
   }
   winner.cells++;
   if(j===n-1)winner.top++;
   angle+=Math.abs(winner.theta);
   row+=winner.key;
  }
  for(let i=0;i<w;i++)changes+=+(row[i]!==row[(i+1)%w]);
  edges+=changes;map.push(row);
  rows.push({z,grains:new Set(row).size,intercepts:changes,width_nm:width/(changes||1),tilt_deg:angle/w});
 }
 for(const g of grains){
  g.area_nm2=g.cells*pitch*h/n;g.diameter_nm=2*Math.sqrt(g.area_nm2/Math.PI);g.surface_nm=g.top*pitch;
 }
 return {layers:[],grains,map,palette,rows,pitch,dy:h/n,edges,survivors:rows.at(-1).grains,
  meanDiameter:depMean(grains.filter(g=>g.cells).map(g=>g.diameter_nm))};
}
growthLab({
 name:'columns',title:'Микроструктура плёнки|Film microstructure|薄膜微结构',
 hint:'W — ширина сечения, N — число зародышей. Ориентация θ равномерна от −θₘ до θₘ. Ячейку занимает первый достигший её фронт со скоростью 1 − A sin²θ. Цвет означает номер зерна. d — диаметр круга равной площади.|W is section width, N nuclei. θ is uniform from −θₘ to θₘ. First arrival wins with speed 1 − A sin²θ. Colour identifies a grain. d is equivalent circle diameter.|W 为截面宽度，N 为晶核数。θ 在 ±θₘ 内均匀分布。按速度 1 − A sin²θ 最先到达者占据格点。颜色标识晶粒。d 为等面积圆直径。',
 fields:[sectionH,['width','W, nm',240,.000001,1e8],['count','N',32,1,48],['anis','A',.45,0,.95],['tilt','θₘ, °',55,0,90],sectionSeed],
 run:columnSection,
 view:r=>labMetrics({'N₀':r.grains.length,'N↑':r.survivors,'⟨d⟩, nm':r.meanDiameter,'⟨w↑⟩, nm':r.rows.at(-1).width_nm,'⟨|θ↑|⟩, °':r.rows.at(-1).tilt_deg})+
 sectionImage(r,r.palette,labText('Сечение от подложки вверх|Section from substrate up|截面从衬底向上'))+
 depCurve(r.rows,'z',[['grains','N']],'z, nm','N')+depCurve(r.rows,'z',[['width_nm','w']],'z, nm','nm')+
 depCurve(r.rows,'z',[['tilt_deg','⟨|θ|⟩']],'z, nm','°')
});
