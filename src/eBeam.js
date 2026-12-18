'use strict';
lithoLab({
 name:'eBeam',title:'Электронный пучок|Electron beam|电子束',
 hint:'Растр 10 нм. Слева одиночная линия, справа решётка. Ниже середины поля запись смещена на Δ. Радиусы прямого и обратного рассеяния α и β при 30 кВ. η — вес обратного. Итерации PEC выравнивают дозу внутри линий. Ошибка края измеряется по уровню 50 % номинала.|10 nm raster. Isolated line at left, dense array at right. Lower field shifted by Δ. Forward and back radii α, β at 30 kV, relative back weight η. PEC equalizes in-line doses. Edge error measured at 50% nominal dose.|10 nm 栅格。左单线，右密集阵列。下半场偏移 Δ。30 kV 下前后散射半径 α、β，后散射权重 η。PEC 均衡线内剂量，按标称剂量 50% 测量边缘误差。',
 fields:[['E','U, kV',30,5,100],['spot','σ₀, nm',6,1,100],['alpha','α, nm',18,1,80],['beta','β, nm',260,40,800],['eta','η',.7,0,5],['w','w, nm',80,20,140],['pitch','P, nm',180,80,220],['delta','Δ, nm',20,-60,60],['dose','D, µC/cm²',300,1,5000],['current','I, pA',200,1,1e5],['steps','PEC',4,0,12]],
 run({E,spot,alpha,beta,eta,w,pitch,delta,dose,current,steps}){
   labCheck(Number.isInteger(steps)&&pitch>=w+20&&[w,pitch,delta].every(q=>q%10===0));
   const nx=180,ny=48,h=10,N=nx*ny;
   const sigma=spot*Math.sqrt(30/E),a=Math.hypot(alpha*30/E,Math.SQRT2*sigma),b=beta*(E/30)**1.5;
   const centers=[220,...trGrid(5,i=>1180+(i-2)*pitch)];
   const x=i=>h*(i%nx+.5),shift=j=>j>=ny/2?delta:0;
   const path=trGrid(N,i=>centers.some(c=>Math.abs(x(i)-c-shift(Math.floor(i/nx)))<w/2)?1:0);
   function blur(src,r){
     // Exact 1D pixel integrals of exp(-x²/r²); zero beyond the write field.
     const k=trGrid(nx,i=>.5*(trErfc((i-.5)*h/r)-trErfc((i+.5)*h/r)));
     const tmp=new Float64Array(N),out=new Float64Array(N);
     for(let i=0;i<N;i++)if(src[i])for(let j=0;j<nx;j++)tmp[i-i%nx+j]+=src[i]*k[Math.abs(i%nx-j)];
     for(let i=0;i<N;i++)for(let j=0;j<ny;j++)out[i]+=tmp[j*nx+i%nx]*k[Math.abs(Math.floor(i/nx)-j)];
     return out;
   }
   let write=path.map(v=>v*dose),first,forward,back,absorbed;
   for(let it=0;it<=steps;it++){
     forward=blur(write,a);back=blur(write,b);
     absorbed=trGrid(N,i=>(forward[i]+eta*back[i])/(1+eta));
     if(!it)first=absorbed;
     if(it<steps)write=write.map((q,i)=>q?Math.min(dose*5,q*(dose/Math.max(.01,absorbed[i]))**.55):0);
   }
   const rows=trGrid(nx,i=>{
     const j=i+nx*(ny/2-1);
     return {x:x(i),forward:forward[j]/(1+eta),back:back[j]*eta/(1+eta),before:first[j],after:absorbed[j],write:write[j]};
   });
   const errors=trGrid(ny*centers.length*2,i=>{
     const row=Math.floor(i/12),c=centers[Math.floor(i/2)%6],s=i%2?1:-1;
     const start=Math.floor((c+shift(row))/h),at=j=>absorbed[row*nx+j]/dose;
     if(at(start)<.5)return null;
     let j=start;
     while(j+s>=0&&j+s<nx&&at(j+s)>=.5)j+=s;
     if(j+s<0||j+s>=nx)return null;
     return x(j)+s*h*(at(j)-.5)/(at(j)-at(j+s))-c-s*w/2;
   });
   const rms=A=>Math.sqrt(trSum(A.map((q,i)=>path[i]*(q/dose-1)**2))/trSum(path));
   return {rows,write,absorbed,errors,nx,ny,sigma,a,b,rms0:rms(first),rms:rms(absorbed),seconds:trSum(write)*h*h*1e-8/current};
 },
 view(r){return labMetrics({'σ, nm':r.sigma,'α′, nm':r.a,'β′, nm':r.b,'t, ms':r.seconds*1e3,'RMS₀':r.rms0,'RMS':r.rms,'EPE ∅':r.errors.filter(v=>v==null).length})+
    depCurve(r.rows,'x',['before','after','forward','back'],'x, nm','µC/cm²')+lithoMap(r.write,r.nx,r.ny,'PEC · µC/cm²')+
    lithoMap(r.absorbed,r.nx,r.ny,'D · µC/cm²')+lithoMap(r.errors.map(q=>q??0),12,r.ny,'EPE · nm (∅ → 0)')}
});
