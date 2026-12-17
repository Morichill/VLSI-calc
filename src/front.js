'use strict';
Object.assign(strings,{
 levelLab:'Движущаяся граница|Moving interface|移动界面',
 circleLab:'Рост круга|Expanding disk|圆形扩张', splitLab:'Разделение|Separation|分裂', phaseLab:'Контакт фаз|Phase contact|相接触',
 phiHelp:'Учебное сечение 4 × 4 мкм, толщина 1 мкм. Задайте модуль скорости. При разделении фронт отступает. Штрихами показаны внешние нормали. При встрече фаз A и B с равными скоростями общая граница останавливается. ΔV относится только к пересчёту расстояния.|Teaching section 4 × 4 μm, 1 μm thick. Set the speed magnitude. The splitting front recedes. Ticks show outward normals. Equal-speed phases A and B stop at contact. ΔV measures redistancing alone.|教学截面 4 × 4 μm，厚度 1 μm。设置速度大小。分裂时界面收缩，短线表示外法向。等速相 A 和 B 接触时界面停止。ΔV 仅统计距离重建误差。',
 frontStep:'Продвинуть|Advance|推进',frontReset:'В начало|Reset|重置',frontLost:'Фронт исчез или достиг края|Front vanished or reached edge|界面消失或到达边缘'
});
// Signed distance is negative inside. Each material keeps its own field and tag.
function movingFront(mode,n=120){
  const h=4/n,N=n+1,len=N*N,coord=i=>i*h-2,phases=mode===2?['A','B']:['A'];
  let time=0,loss=0,iteration=0;
  let fields=phases.map((tag,k)=>Float64Array.from({length:len},(_,i)=>{
    const x=coord(i%N),y=coord(Math.floor(i/N));
    if(mode===0)return Math.hypot(x,y)-.55;
    if(mode===2)return Math.hypot(x+(k?-.8:.8),y)-.55;
    return Math.min(Math.hypot(Math.abs(x)-.74,y)-.53,Math.max(Math.abs(x)-.74,Math.abs(y)-.14));
  }));
  // Linear cuts on two triangles per pixel. Integrate inside area and collect zero segments.
  function cut(f,tag,segments){
    let area=0;
    function triangle(a,b,c){
      const A=f[a]<0,B=f[b]<0,C=f[c]<0;
      if(A===B&&B===C){if(A)area++;return}
      if(A===B)[a,c]=[c,a];else if(A===C)[a,b]=[b,a];
      const t=f[a]/(f[a]-f[b]),u=f[a]/(f[a]-f[c]);
      area+=f[a]<0?t*u:1-t*u;
      if(!segments)return;
      const x=a%N,y=Math.floor(a/N);
      const point=(q,r)=>[x+r*(q%N-x),y+r*(Math.floor(q/N)-y)];
      const p=point(b,t),q=point(c,u);
      if(Math.hypot(p[0]-q[0],p[1]-q[1])>1e-10)segments.push({tag,p,q});
    }
    for(let j=0;j<n;j++)for(let i=j*N;i<j*N+n;i++){
      triangle(i,i+1,i+N+1);triangle(i,i+N+1,i+N);
    }
    return area*h*h/2;
  }
  function reinit(f,k){
    const lines=[],before=cut(f,phases[k],lines),distance=new Float64Array(len).fill(Infinity);
    for(const {p:[x,y],q:[u,v]} of lines){
      const dx=u-x,dy=v-y;
      for(let j=Math.max(0,Math.floor(y)-5);j<=Math.min(n,y+6);j++)
        for(let i=Math.max(0,Math.floor(x)-5);i<=Math.min(n,x+6);i++){
          const t=Math.max(0,Math.min(1,((i-x)*dx+(j-y)*dy)/(dx*dx+dy*dy)));
          const d=(i-x-t*dx)**2+(j-y-t*dy)**2;
          if(d<distance[j*N+i])distance[j*N+i]=d;
        }
    }
    for(let i=0;i<len;i++)if(distance[i]<=16)f[i]=(f[i]<0?-h:h)*Math.sqrt(distance[i]);
    loss+=before-cut(f);
  }
  function advance(speed,duration){
    if(!Number.isFinite(speed+duration)||speed<=0||duration<=0||speed*duration>1.5)throw Error('frontLost');
    const steps=Math.ceil(speed*duration/(.4*h)),dt=duration/steps,sign=mode===1?-1:1;
    for(let step=0;step<steps;step++){
      if(fields.some(f=>f.some((v,i)=>v<=2*h&&(i<2*N||i>=len-2*N||i%N<=1||i%N>=n-1))||!f.some(v=>v<0)))throw Error('frontLost');
      // Godunov upwinding with a CFL limit on the displacement.
      fields=fields.map(f=>{
        const out=f.slice();
        for(let j=1;j<n;j++)for(let i=j*N+1;i<j*N+n;i++){
          const x=Math.max(0,sign*(f[i]-f[i+1]),sign*(f[i]-f[i-1]));
          const y=Math.max(0,sign*(f[i]-f[i+N]),sign*(f[i]-f[i-N]));
          out[i]-=sign*speed*dt*Math.sqrt(x*x+y*y)/h;
        }
        return out;
      });
      if(++iteration%5===0)fields.forEach(reinit);
      if(fields.length===2){
        const [a,b]=fields;
        for(let i=0;i<len;i++)if(a[i]+b[i]<0){a[i]=i%N===n/2?0:(a[i]-b[i])/2;b[i]=-a[i]}
      }
      time+=dt;
    }
  }
  function state(speed){
    const segments=[],volumes=fields.map((f,k)=>cut(f,phases[k],segments));
    for(const s of segments){
      const k=phases.indexOf(s.tag),f=fields[k];
      const x=(s.p[0]+s.q[0])/2,y=(s.p[1]+s.q[1])/2,i=Math.round(y)*N+Math.round(x);
      const dx=(f[i+1]-f[i-1])/(2*h),dy=(f[i+N]-f[i-N])/(2*h),norm=Math.hypot(dx,dy)||1;
      const dxx=(f[i-1]+f[i+1]-2*f[i])/(h*h),dyy=(f[i-N]+f[i+N]-2*f[i])/(h*h);
      const dxy=(f[i+N+1]-f[i+N-1]-f[i-N+1]+f[i-N-1])/(4*h*h);
      Object.assign(s,{x:coord(x),y:coord(y),nx:dx/norm,ny:dy/norm,curvature:(dxx*dy*dy+dyy*dx*dx-2*dx*dy*dxy)/norm**3,
        speed:mode===1?-speed:mode===2&&Math.abs(x-n/2)<1e-6?0:speed});
    }
    return {n,time,loss,volumes,segments,fields};
  }
  return {advance,state};
}
function openFront(){
  dialog(tr('levelLab'),'<div class="scienceLab"><small>'+tr('phiHelp')+'</small><div class="measureTools"><select id="frontType">'+['circleLab','splitLab','phaseLab'].map((k,i)=>opt(i,tr(k))).join('')+'</select><label>v, µm/s <input id="frontVelocity" type="number" value=".2" step=".05" min=".001"></label><label>Δt, s <input id="frontDuration" type="number" value=".5" step=".1" min=".01"></label><button id="frontRun">'+tr('frontStep')+'</button><button id="frontInit">'+tr('frontReset')+'</button><button id="frontCSV">CSV ↓</button></div><div id="frontValues"></div><div id="frontImage"></div></div>');
  let solver,rows;
  function render(){
    const v=+$('frontVelocity').value;
    const {time,n,loss,volumes,segments}=solver.state(v);
    rows=segments;
    const pos=([x,y])=>x*4+','+(n-y)*4;
    const curves=volumes.map((vol,i)=>{
      const label=i?'B':'A',lines=segments.filter(s=>s.tag===label);
      const ticks=lines.filter((_,j)=>j%10===0).map(s=>'M'+pos(s.p)+'l'+(s.nx*10)+','+(-s.ny*10)).join('');
      return '<path stroke="'+(i?'#d86c28':'#098e8a')+'" stroke-width="2" d="'+lines.map(s=>'M'+pos(s.p)+'L'+pos(s.q)).join('')+'"/><path stroke="#43638a" d="'+ticks+'"/><text x="15" y="'+(25+22*i)+'" fill="#284364">'+label+' · '+fmt(vol,6)+' µm³</text>';
    });
    $('frontImage').innerHTML='<svg style="display:block;margin:auto;width:min(100%,55vh)" viewBox="0 0 480 480" fill="none"><rect width="480" height="480" fill="#eff6fc"/><path d="M240 0V480M0 240H480" stroke="#cedceb"/>'+curves.join('')+'</svg>';
    $('frontValues').textContent='t = '+fmt(time,6)+' s · ΔV = '+exp(loss)+' µm³ · v = '+[...new Set(segments.map(s=>s.speed))].join(', ')+' µm/s';
  }
  function reset(){solver=movingFront(+$('frontType').value);render()}
  $('frontInit').onclick=$('frontType').onchange=reset;
  $('frontVelocity').onchange=render;
  $('frontRun').onclick=()=>{try{solver.advance(+$('frontVelocity').value,+$('frontDuration').value);render()}catch{render();$('frontValues').textContent+=' · '+tr('frontLost')}};
  $('frontCSV').onclick=()=>download('front.csv','phase,x_um,y_um,nx,ny,curvature_um-1,v_um_s\n'+rows.map(s=>[s.tag,s.x,s.y,s.nx,s.ny,s.curvature,s.speed].join(',')).join('\n'),'text/csv');
  reset();
}
$('levelLab').onclick=openFront;

