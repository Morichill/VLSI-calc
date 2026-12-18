'use strict';
// Symmetric normal CDF approximation for the Gaussian blur of an aperture.
function tiltCDF(x){
  if(x<0)return 1-tiltCDF(-x);
  if(x===0)return .5;
  const t=1/(1+.2316419*x);
  return 1-.3989422804014327*Math.exp(-x*x/2)*t*(.319381530+t*(-.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))));
}
const tiltSheet={
 name:'tilt',implant:true,title:'Наклон и маска|Tilt and mask|倾角与掩膜',
 hint:'Сечение длинного окна ширины w при z=0. Высота маски h, угол стенки α от вертикали, положительный расширяет верх. Глубина вниз. Имплантация под θ к нормали, азимут φ от +x. Четыре поворота делят общую дозу поровну. Ниже показаны срез у пика и изолиния 10 % максимума.|Long opening of width w at z=0. Mask height h, wall angle α from vertical, positive widens top. Depth downward. Tilt θ from normal, azimuth φ from +x. Four rotations share the total dose equally. Peak slice and 10% contour below.|长窗口在 z=0 处宽 w。掩膜高 h，侧壁与竖直方向夹角 α，正值使顶部变宽。深度向下。θ 为相对法线倾角，φ 从 +x 起。四次旋转平分剂量。显示峰值截面及 10% 等值线。',
 fields:[['turns','φ',[['1','φ'],['4','φ + j·90°']]],['theta','θ, °',25,0,85],['az','φ, °',0,-360,360],['alpha','α, °',0,-70,70],
 ['w','w, µm',.8,.01,100],['h','h, µm',.6,0,100],['R','Rp, µm',.28,.001,10],
 ['sz','σz, µm',.07,.0001,10],['st','σ⊥, µm',.045,.0001,10],['dose','D⊥, cm⁻²',1e15,1,1e22]],
 run({theta,az,alpha,w,h,R,sz,st,dose,turns}){
   const rad=Math.PI/180,half=w/2,top=half+h*Math.tan(rad*alpha),cos=Math.cos(theta*rad),surface=dose*cos;
   labCheck(top>0);
   const peak=R*cos,zmax=peak+4*sz,span=half+zmax*Math.tan(theta*rad)+4*st;
   const paths=Array.from({length:+turns},(_,j)=>{
     const phi=az+j*90,s=Math.tan(theta*rad)*Math.cos(rad*phi);
     const a=Math.max(-half,h*s-top),b=Math.min(half,h*s+top);
     return {phi,s,a,b,open:Math.max(0,b-a),shift:peak*s};
   });
   const nx=121,ny=61,dx=2*span/(nx-1),dz=zmax/(ny-1),rows=[];
   function concentration(x,z){
     let weight=0;
     for(const {a,b,s,open} of paths)if(open>0)
       weight+=tiltCDF((x-a-z*s)/st)-tiltCDF((x-b-z*s)/st);
     return surface*1e4*Math.exp(-.5*((z-peak)/sz)**2)*weight/(Math.sqrt(2*Math.PI)*sz*paths.length);
   }
   let left=0,right=0;
   const slice=[];
   for(let i=0;i<nx;i++){
     const x=dx*(i-(nx-1)/2);
     slice.push({x,C:concentration(x,peak)});
   }
   for(let j=0;j<ny;j++){
     const z=dz*j;
     for(const {x} of slice){
       const C=concentration(x,z);
       rows.push({x,z,C});
       if(x< -half)left+=C*dx*dz*1e-8;
       if(x>half)right+=C*dx*dz*1e-8;
     }
   }
   const threshold=.1*Math.max(...rows.map(v=>v.C)),contour=[];
   if(threshold)for(let j=0;j<ny;j++)for(let i=1;i<nx;i++){
     const a=rows[j*nx+i-1],b=rows[j*nx+i];
     if((a.C<threshold)!==(b.C<threshold))contour.push({x:a.x+dx*(threshold-a.C)/(b.C-a.C),z:a.z});
   }
   return {nx,ny,rows,slice,paths,threshold,contour,left,right,asymmetry:left+right?(right-left)/(right+left):null,peak,surface,span,zmax,dx,dz,
    coarse:dx>st||dz>sz||dx>w/5};
 },
 view(r){
   const X=x=>40+570*(.5+x/(r.dx*r.nx)),Z=z=>36+250*(.5+z/r.dz)/r.ny;
   const overlay=r.contour.map(p=>'<circle cx="'+X(p.x)+'" cy="'+Z(p.z)+'" r="2" fill="white"/>').join('')+
     [-1,1].map(s=>'<path d="M'+X(s*r.input.w/2)+' 36V286" stroke="#101e33" stroke-dasharray="5 4"/>').join('');
   return (r.coarse?'<small>'+labText('Грубая сетка относительно окна или разброса. Асимметрия приближённая.|Coarse relative to aperture or spread. Asymmetry approximate.|网格较粗，不对称性为近似值。')+'</small>':'')+
     labMetrics({'Dₛ, cm⁻²':r.surface,'zₚ, µm':r.peak,'N←, cm⁻¹':r.left,'N→, cm⁻¹':r.right,'(R−L)/(R+L)':r.asymmetry})+
     r.paths.map(p=>labMetrics({'φ, °':p.phi,'Δx, µm':p.shift,'wₒ, µm':p.open,'w−wₒ, µm':r.input.w-p.open})).join('')+
     implantMap(r.rows.map(q=>q.C),r.nx,r.ny,'C, cm⁻³ · x = ±'+labNumber(r.span,4)+' µm · z = 0 … '+labNumber(r.zmax,4)+' µm').replace('</svg>',overlay+'</svg>')+
     labPlot(r.slice,'x',[['C','z = zₚ']],'x, µm','C, cm⁻³');
 }
};
