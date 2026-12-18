'use strict';
function labNumericLines(text,cols){
  return text.split(/\r?\n/).filter(s=>s.trim()).map(line=>{
    const parts=line.trim().replace(/\s*[,;]\s*/g,' ' ).split(/\s+/);
    labCheck(parts.length===cols&&parts.every(x=>x.trim()!==''&&Number.isFinite(Number(x))));
    return parts.map(Number);
  });
}
const xrdSheet={
 name:'xrd',title:'Дифракция|Diffraction|衍射',
 hint:'Кубический порошок, одинаковые атомы f=1. Суммарная кратность и гауссово уширение без поправок на поляризацию. Ввод 2θ и I по возрастанию угла без заголовка. Локальные максимумы выше 5 % сопоставляются в пределах ±1°. Пустое поле — только расчёт.|Cubic powder, equal atoms f=1, multiplicity and Gaussian broadening without polarization correction. Enter increasing 2θ and I pairs without header. Local maxima above 5% matched within ±1°. Leave blank for simulation only.|立方粉末，等原子 f=1，考虑多重性和高斯展宽，忽略偏振。按角度递增输入 2θ 和 I，无表头。匹配 ±1° 内高于 5% 的局部峰。留空仅模拟。',
 fields:[['type','hkl',[['diamond','Si · diamond'],['fcc','FCC'],['bcc','BCC'],['sc','SC']]],
 ['lambda','λ, Å',1.5406,.2,4],['a','a, Å',5.431,1,20],['D','D, nm',50,1,1e5],['instr','FWHM, °',.12,.02,10],['limit','max h,k,l',6,1,12],['data','2θ (°), I','']],
 file:'data',
 run({type,lambda,a,D,instr,limit,data}){
   labCheck(Number.isInteger(limit));
   const base=[[0,0,0]];
   if(type==='bcc')base.push([.5,.5,.5]);
   if(type==='diamond'||type==='fcc')base.push([0,.5,.5],[.5,0,.5],[.5,.5,0]);
   if(type==='diamond')base.push(...base.map(v=>v.map(x=>x+.25)));
   const reflections=[],deg=180/Math.PI;
   const rows=Array.from({length:8501},(_,j)=>({angle:j/50,I:0}));
   for(let h=1;h<=limit;h++)for(let k=0;k<=h;k++)for(let l=0;l<=k;l++){
     const norm=Math.hypot(h,k,l),sin=lambda*norm/(2*a);
     if(sin>=1)continue;
     const theta=Math.asin(sin),angle=2*theta*deg;
     if(angle>170)continue;
     const phases=base.map(([x,y,z])=>2*Math.PI*(h*x+k*y+l*z));
     const re=phases.reduce((s,q)=>s+Math.cos(q),0),im=phases.reduce((s,q)=>s+Math.sin(q),0);
     const F2=re*re+im*im,extinct=F2<1e-10,mult=(h===l?1:h===k||k===l?3:6)*2**[h,k,l].filter(Boolean).length;
     const width=Math.hypot(instr,.9*lambda/(10*D*Math.cos(theta))*deg);
     reflections.push({h,k,l,norm,mult,F2,extinct,angle,width});
     if(!extinct)for(let j=Math.max(0,Math.floor((angle-4*width)*50));j<=Math.min(8500,Math.ceil((angle+4*width)*50));j++)
       rows[j].I+=F2*mult/width*Math.exp(-4*Math.LN2*((rows[j].angle-angle)/width)**2);
   }
   const top=Math.max(...rows.map(r=>r.I));labCheck(top>0);
   rows.forEach(r=>r.I=100*r.I/top);
   reflections.sort((a,b)=>a.angle-b.angle);
   const obs=labNumericLines(data,2),matches=[];
   if(obs.length){
     labCheck(obs.length>=3&&obs.every(([x,y],i)=>x>=0&&x<=170&&y>=0&&(!i||x>obs[i-1][0])));
     const max=Math.max(...obs.map(r=>r[1]));labCheck(max>0);
     let j=0;
     for(const r of rows){
       while(j+1<obs.length&&obs[j+1][0]<r.angle)j++;
       const [x,y]=obs[j],b=obs[j+1];
       r.measured=b&&r.angle>=x?100*(y+(b[1]-y)*(r.angle-x)/(b[0]-x))/max:0;
     }
     const peaks=obs.filter(([x,y],i)=>i&&i+1<obs.length&&y>.05*max&&y>obs[i-1][1]&&y>=obs[i+1][1]).sort((a,b)=>b[1]-a[1]);
     for(const [x] of peaks){
       const best=reflections.filter(r=>!r.extinct&&Math.abs(r.angle-x)<=1).sort((a,b)=>Math.abs(a.angle-x)-Math.abs(b.angle-x))[0];
       if(best&&!matches.some(q=>Math.abs(q.angle-best.angle)<1e-6))matches.push({angle:best.angle,x,a:lambda*best.norm/(2*Math.sin(x/(2*deg)))});
     }
   }
   return {rows,reflections,matches,fit:matches.length?matches.reduce((s,r)=>s+r.a,0)/matches.length:null};
 },
 view({rows,reflections,matches,fit,input}){
   return labMetrics({'a (fit), Å':fit,'N (fit)':matches.length})+labPlot(rows,'angle',input.data?[['I','I'],['measured','I (exp)']]:[['I','I']],'2θ, °','I, %')+
   '<table><thead><tr><th>h k l</th><th>2θ, °</th><th>|F|²</th><th>m</th><th>FWHM, °</th><th>2θ (exp)</th></tr></thead><tbody>'+
   reflections.map(r=>'<tr><td>'+[r.h,r.k,r.l].join(' ')+'</td><td>'+labNumber(r.angle,6)+'</td><td>'+(r.extinct?'0 · ×':labNumber(r.F2,5))+'</td><td>'+r.mult+'</td><td>'+labNumber(r.width,4)+'</td><td>'+(matches.find(q=>q.angle===r.angle)?.x??'—')+'</td></tr>').join('')+'</tbody></table>';
 }
};
