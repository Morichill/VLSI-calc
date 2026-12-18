'use strict';
lithoLab({
 name:'wetSi',title:'Жидкостное травление|Wet etch|湿法刻蚀',
 hint:'Si(100), окно W вдоль ⟨110⟩. Таблица KOH по нормали от вертикали, угол в градусах и скорость в мкм/мин. Оксид в окне толщиной h вскрывается селективно, снаружи H. Объём ванны учтён временем истощения τ, ноль отключает истощение. После потери защиты травится вся поверхность.|Si(100), window W along ⟨110⟩. KOH normal angle from vertical (degrees) and rate in µm/min. Oxide h inside and H outside the window. Bath decay τ, zero disables decay. Blanket attack after mask loss.|Si(100)，窗口 W 沿 ⟨110⟩。输入相对垂直的法线角度与 KOH 速率 µm/min。窗内氧化层 h、外部 H。τ 为耗尽时间，零为不衰减。掩膜失效后全片刻蚀。',
 fields:[['mode','Ванна|Bath|溶液',[['KOH','KOH'],['iso','Изотропная|Isotropic|各向同性']]],['mask','Защита|Mask|掩模',[['opening','Окно|Window|窗口'],['full','Сплошная|Blanket|全覆盖']]],['W','W, µm',20,1,500],['H','H, nm',400,1,5000],['h','h, nm',10,0,5000],['oxide','SiO₂, nm/min',2,0,500],['v','v, µm/min',1,.001,50],['t','t, min',30,.01,1000],['tau','τ, min',0,0,1e4],['data','θ · v','0 1\n30 .8\n54.73561 .015\n75 .65\n90 1.3']],file:'data',
 run({mode,mask,W,H,h,oxide,v,t,tau,data}){
   const knots=labNumericLines(data,2);
   labCheck(h<=H&&knots.length>=2&&knots[0][0]===0&&knots.at(-1)[0]===90&&knots.every(([a,b],i)=>b>0&&b<=100&&(!i||a>knots[i-1][0])));
   const elapsed=tau?-tau*Math.expm1(-t/tau):t;
   const free=d=>d===0?elapsed:oxide?Math.max(0,elapsed-d/oxide):0;
   const active=free(mask==='full'?H:h),blanket=free(H),rem=Math.max(0,H-oxide*elapsed);
   const rates=[...new Set([...trGrid(181,i=>i/2),...knots.map(q=>q[0])])].sort((a,b)=>a-b).map(angle=>{
     const a=angle*Math.PI/180;
     return {angle,s:Math.sin(a),c:Math.cos(a),v:mode==='iso'?v:trInterpolate(knots,angle,1)};
   });
   // Intersection of advancing half planes, right half mirrored about x=0.
   const base=blanket*rates[0].v;
   let reach=Infinity;
   for(const q of rates)if(q.s>0)reach=Math.min(reach,(active*q.v-base*q.c)/q.s);
   if(mask==='full'||!active)reach=0;
   const span=W/2+Math.max(1,reach*1.1);
   const rows=trGrid(401,i=>{
     const x=(i-200)*span/200;
     let depth=Infinity,normal=0;
     for(const q of rates){
       if(q.angle===90)continue;
       const d=((W/2-Math.abs(x))*q.s+q.v*active)/q.c;
       if(d<depth){depth=d;normal=q.angle}
     }
     if(mask==='full'||Math.abs(x)>W/2+reach||depth<=base){depth=base;normal=0}
     return {x,depth,normal,oxide:mask==='full'||Math.abs(x)>W/2?rem:Math.max(0,h-oxide*elapsed)};
   });
   const middle=rows[200];
   return {rows,rates,active,elapsed,rem,reach,base,depth:middle.depth,facet:middle.normal,V:middle.normal>0&&middle.depth>base};
 },
 view(r){return labMetrics({'tₑ, min':r.elapsed,'SiO₂, nm':r.rem,'z, µm':r.depth,'Δx, µm':r.reach,'θ, °':r.facet,'V':r.V?'✓':'—'})+
   trProfile(r.rows,[['depth','z ↓']],'µm')+trProfile(r.rows,['oxide'],'nm')+depCurve(r.rates,'angle',['v'],'θ, °','µm/min')+trProfile(r.rows,['normal'],'°')}
});
