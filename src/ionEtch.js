'use strict';
lithoLab({
 name:'ionEtch',title:'Травление RIE|Ion etch RIE|反应离子刻蚀',
 hint:'Две ширины при одной длительности. vᵢ при 100 эВ сверх порога, vᵣ для свободного потока. Углы ионов гауссовы с шириной σ. R — доля отражённых ионов. kₚ и kₛ задают пассивацию и очистку. f — открытая доля, L — локальная загрузка. После вскрытия подслоя или потери маски расчёт останавливается.|Two widths at equal time. vᵢ at 100 eV above threshold, vᵣ at free flux. Gaussian ion angles σ. Reflection R. Passivation kₚ and clearing kₛ. Open fraction f, local loading L. Stop at substrate or mask loss.|相同时间两种宽度。vᵢ 为高于阈值 100 eV 的速率，vᵣ 为自由流速率。高斯角宽 σ，反射率 R，钝化 kₚ 和去除 kₛ。开口率 f，负载 L。到达下层或掩膜耗尽即停止。',
 fields:[['w','w₁, µm',.3,.02,20],['W','w₂, µm',2,.05,50],['H','H, µm',4,.01,100],['M','M, nm',180,1,5000],['t','t, s',90,.1,3600],['E','E, eV',110,0,1000],['Et','Eₜ, eV',25,0,200],['sigma','σ, °',5,.1,30],['ion','vᵢ, nm/s',12,0,200],['chem','vᵣ, nm/s',25,0,200],['kp','kₚ, s⁻¹',.12,0,10],['ks','kₛ, s⁻¹',.4,0,10],['R','R',.3,0,1],['arde','ARDE',.25,0,10],['L','L',1,0,10],['f','f',.35,0,1],['select','S',30,1,1000]],
 run({w,W,H,M,t,E,Et,sigma,ion,chem,kp,ks,R,arde,L,f,select}){
   labCheck(W>w);
   const angles=trGrid(81,i=>{const theta=(i-40)*Math.min(2,sigma/10);return {theta,p:trGauss(theta,0,sigma),s:Math.abs(Math.tan(theta*Math.PI/180))}});
   const mass=trSum(angles.map(a=>a.p));angles.forEach(a=>a.p/=mass);
   const vi=ion*Math.sqrt(Math.max(0,E-Et)/100),vr=chem/(1+L*f),erosion=(vi+vr)/select;
   const dt=t/400;
   function trench(width){
     let z=0,edge=0,pass=0,hit=null,lost=null;
     const path=[];
     for(let j=0;j<=400;j++){
       const ratio=z/width;
       let direct=0,bounce=0;
       for(const q of angles){
         const u=ratio*q.s;
         direct+=q.p*Math.max(0,1-u);
         bounce+=q.p*Math.max(0,1-Math.abs(u-1))*R;
       }
       const physical=vi*direct,chemical=vr/(1+arde*ratio),micro=vi*bounce*(1-.5*pass);
       if(j%4===0)path.push({t:j*dt,z,edge,pass,physical,chemical,micro,mask:Math.max(0,M-Math.min(j*dt,hit??Infinity)*erosion)});
       if(j===400||hit!==null||lost!==null)continue;
       const timeMask=erosion?M/erosion-j*dt:Infinity;
       const timeBase=physical+chemical?(H-z)*1000/(physical+chemical):Infinity;
       const ds=Math.max(0,Math.min(dt,timeMask,timeBase));
       pass=(pass+ds*kp)/(1+ds*(kp+ks*(1-direct)));
       z=Math.min(H,z+ds*(physical+chemical)*.001);
       edge=Math.min(H,edge+ds*(physical+chemical+micro)*.001);
       if(timeBase<=Math.min(dt,timeMask))hit=j*dt+ds;
       if(timeMask<=Math.min(dt,timeBase))lost=j*dt+ds;
     }
     return {path,hit,lost,z,edge};
   }
   const narrow=trench(w),wide=trench(W);
   const rows=narrow.path.map((q,i)=>({...q,wide:wide.path[i].z,wideEdge:wide.path[i].edge}));
   return {rows,narrow,wide,angles,erosion};
 },
 view(r){return labMetrics({'z₁, µm':r.narrow.z,'z₂, µm':r.wide.z,'Δz₁, nm':1000*(r.narrow.edge-r.narrow.z),'t₁, s':r.narrow.hit,'t₂, s':r.wide.hit,'M → 0, s':r.narrow.lost,'vM, nm/s':r.erosion})+
   depCurve(r.rows,'t',['z','wide','edge','wideEdge'],'t, s','µm')+depCurve(r.rows,'t',['physical','chemical','micro'],'t, s','nm/s')+
   depCurve(r.rows,'t',['pass'],'t, s','θ')+depCurve(r.rows,'t',['mask'],'t, s','nm')+depCurve(r.angles,'theta',['p'],'θ, °','p')}
});
