'use strict';
lithoLab({
 name:'developCD',title:'Проявление и CD|Development and CD|显影和线宽',
 hint:'Фронт Макка идёт по вертикали. CD — ширина самого широкого окна. Для последнего PEB учитывается тон. Матрица фокус–доза и поправка каждого края всегда для отдельной тестовой щели w, λ = 365 нм. E₅₀ и γ задают контраст. На карте 1 означает допуск.|Vertical Mack front. CD is widest opening. Last PEB uses its tone. Focus–dose matrix and per-edge correction always use a separate slit w at 365 nm. E₅₀ and γ set contrast. 1 means in spec.|垂直 Mack 前沿，CD 为最宽开口。上次烘烤按胶极性。焦距剂量矩阵和单边修正均针对独立 365 nm 单缝 w。E₅₀ 和 γ 定义对比度，1 为合格。',
 fields:[['mode','Фронт|Front|前沿',[['demo','Щель|Slit|单缝'],['last','PEB']]],['w','w, µm',.45,.1,1],['NA','NA',.75,.2,1],['E','E, mJ/cm²',100,5,500],['focus','Δz, µm',0,-3,3],['E0','E₅₀',40,1,1000],['gamma','γ',3,.2,10],['n','n',5,1.1,20],['mt','mₜ',.5,.05,.95],['max','v₁, nm/s',35,.1,500],['min','v₀, nm/s',.1,0,5],['t','t, s',35,.1,300],['target','CD*, µm',.45,.01,1.5],['tol','± µm',.05,.001,.5]],
 run(p){
   const {NA,w,E,focus,E0,gamma,n,mt,t,target,tol}=p,a=(n+1)/(n-1)*(1-mt)**n;
   const speed=q=>p.min+p.max*(1+a)*q**n/(a+q**n);
   const contrast=dose=>1/(1+(E0/Math.max(1e-12,dose))**gamma);
   const curve=trGrid(101,i=>{const dose=i*E0*.04,q=contrast(dose);return {dose,q,v:speed(q)}});
   const aerial=(w,z)=>lithoImage({period:2,cuts:[[1-w/2,1+w/2]],NA,source:'axis',sigma:0,focus:z,leak:0,phase:0,z3:0,z4:0,spectrum:[[365,1]]},201);
   function solve(image,dose,film){
     const {dx=.01,nz=24,dz=.025,nx=201}=film||{},height=nz*dz;
     const rows=trGrid(nx,i=>{
       let time=t,depth=0;
       for(let j=0;j<nz&&time>0;j++){
         const q=film?(film.tone==='pos'?film.positive[j][i]:1-film.negative[j][i]):contrast(dose*image.rows[i].I*Math.exp(-.6*dz*(j+.5)));
         const v=speed(q)*.001;
         if(!v)break;
         depth+=Math.min(dz,v*time);time-=dz/v;
       }
       return {x:i*dx,depth,residue:Math.max(0,height-depth)};
     });
     function width(level){
       let start=null,best=0;
       for(let i=0;i<nx;i++){
         if(rows[i].depth>=level&&start===null)start=i;
         if(start!==null&&(rows[i].depth<level||i===nx-1)){
           const end=rows[i].depth<level?i-.5:i;
           best=Math.max(best,dx*(end-Math.max(0,start-.5)));start=null;
         }
       }
       return best;
     }
     const top=width(.01*height),bottom=width(.999*height);
     return {rows,top,bottom,wall:bottom?Math.atan2(height,(top-bottom)/2)*180/Math.PI:null,residue:Math.min(...rows.map(q=>q.residue))};
   }
   const film=p.mode==='last'?lastLatent:null;
   labCheck(p.mode!=='last'||film,'Сначала рассчитайте резист|Run photoresist first|请先计算光刻胶');
   const image=aerial(w,focus),profile=solve(image,E,film);
   const grid=[],window=[],bossung=[];
   for(let j=0;j<=12;j++){
     const z=focus+(j-6)*.1,img=aerial(w,z),line={z};
     for(let i=0;i<=12;i++){
       const dose=E*(1+(i-6)*.05),cd=solve(img,dose).bottom,ok=Math.abs(cd-target)<=tol+1e-10&&cd>0;
       grid.push({z,dose,cd,ok});window.push(+ok);
       if(i===2||i===6||i===10)line['d'+i]=cd;
     }
     bossung.push(line);
   }
   let bias=0,error=Infinity;
   for(let i=-20;i<=20;i++){
     const width=w+i*.01;if(width<=0)continue;
     const delta=Math.abs(solve(aerial(width,focus),E).bottom-target);
     if(delta<error||delta===error&&Math.abs(i*.005)<Math.abs(bias)){error=delta;bias=i*.005}
   }
   return {...profile,curve,grid,bossung,window,bias,error,slope:(grid[85].cd-grid[83].cd)/(.1*E)};
 },
 view(r){return labMetrics({'CD↑, µm':r.top,'CD↓, µm':r.bottom,'α, °':r.wall,'h, µm':r.residue,'δ, µm':r.bias,'|ΔCD|':r.error,'∂CD/∂E':r.slope,'OK / 169':trSum(r.window)})+
   trProfile(r.rows,['depth','residue'],'µm')+depCurve(r.curve,'dose',[['q','γ']],'E','1')+depCurve(r.curve,'dose',['v'],'E','nm/s')+
   depCurve(r.bossung,'z',[['d2','0.8 E'],['d6','E'],['d10','1.2 E']],'Δz, µm','CD, µm')+lithoMap(r.window,13,13,'E → 0.7…1.3    Δz ↓ ±0.6 µm')}
});
