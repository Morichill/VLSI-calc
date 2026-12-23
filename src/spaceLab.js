'use strict';
// A and B have rectilinear axes in µm and flat arrays with x varying fastest.
const spFields=[
 ['B','Бор|Boron|硼','cm⁻³',0,1e19],
 ['P','Фосфор|Phosphorus|磷','cm⁻³',0,2e18],
 ['active','Активная примесь|Active dopant|活性掺杂','cm⁻³',0,8e18],
 ['vac','Вакансии|Vacancies|空位','cm⁻³',0,2e15],
 ['Ge','Доля Ge|Ge fraction|Ge 组分','1',0,.35],
 ['porosity','Доля пор|Porosity|孔隙率','1',0,.45],
 ['angle','Ориентация|Orientation|取向','°',0,180],
 ['strain','Деформация|Strain|应变','1',-.004,.004],
 ['stress','Гидростатическое напряжение|Hydrostatic stress|静水应力','MPa',-300,300],
 ['T','Температура|Temperature|温度','K',300,1200],
 ['power','Тепловая мощность|Power density|热功率密度','W/m³',0,1e10],
 ['phi','Потенциал|Potential|电势','V',-.5,.8],
 ['E','Напряжённость|Electric field|电场强度','V/cm',0,5e5],
 ['J','Плотность тока|Current density|电流密度','A/cm²',0,200],
 ['G','Генерация|Generation|产生率','cm⁻³ s⁻¹',0,2e20],
 ['p','Дырки|Holes|空穴','cm⁻³',0,1e17],
 ['n','Электроны|Electrons|电子','cm⁻³',0,3e17],
 ['eps','Проницаемость|Relative permittivity|相对介电常数','1',3.9,11.7],
 ['index','Показатель преломления|Refractive index|折射率','1',1.45,3.8],
 ['residual','Невязка|Normalized residual|归一化残差','1',-1e-5,1e-5]
];
function spExample(field){
 const [, ,unit,lo,hi]=field;
 function build(b){
  const n=b?13:15,x=trGrid(n,i=>i*2/(n-1)+(b?.12:0)),y=x.map(v=>v-(b?.12:0)),z=trGrid(9,k=>k/4);
  const pts=z.flatMap(w=>y.flatMap(v=>x.map(u=>[u,v,w])));
  const region=pts.map(([u,v,w])=>Number(u+.22*w>1.47+.12*v));
  const frames=(b?[0,1,3]:[0,.6,1.8,3]).map(t=>({t,values:pts.map(([u,v,w],j)=>{
   if((u-.56)**2+(v-1.42)**2<.024)return null;
   const peak=Math.exp(-((u-.65-.22*t-.12*b)**2+(v-.75-.12*t)**2+.4*(w-1)**2)/.36);
   return lo+(hi-lo)*(.04+.22*region[j]+.69*peak);
  })}));
  return {x,y,z,region,frames};
 }
 return {field:field[0],unit,A:build(0),B:build(1)};
}
function spValidate(g){
 const axis=a=>Array.isArray(a)&&a.length>=2&&a.length<=512&&a.every((v,i)=>Number.isFinite(v)&&Math.abs(v)<1e8&&(!i||v>a[i-1]));
 labCheck(g&&axis(g.x)&&axis(g.y)&&axis(g.z));
 const n=g.x.length*g.y.length*g.z.length;
 labCheck(Array.isArray(g.frames)&&g.frames.length>0&&n<=65536&&n*g.frames.length<=250000);
 labCheck(g.region===undefined||Array.isArray(g.region)&&g.region.length===n&&g.region.every(Number.isSafeInteger));
 labCheck(g.frames.every((f,i)=>f&&Number.isFinite(f.t)&&f.t>=0&&(!i||f.t>g.frames[i-1].t)&&
  Array.isArray(f.values)&&f.values.length===n&&f.values.every(v=>v===null||Number.isFinite(v)&&Math.abs(v)<1e60)));
}
function spNearest(axis,v){
 if(v<axis[0]||v>axis.at(-1))return -1;
 let i=0,j=axis.length-1;
 while(j-i>1){const mid=(i+j)>>1;if(axis[mid]<v)i=mid;else j=mid}
 return v-axis[i]<=axis[j]-v?i:j;
}
function spIndex(g,[x,y,z]){
 const i=spNearest(g.x,x),j=spNearest(g.y,y),k=spNearest(g.z,z);
 return Math.min(i,j,k)<0?-1:i+g.x.length*(j+g.y.length*k);
}
function spNode(g,index){
 if(index<0)return null;
 const n=g.x.length,m=g.y.length;
 return [g.x[index%n],g.y[Math.floor(index/n)%m],g.z[Math.floor(index/(n*m))]];
}
function spDiff(a,b,angle){
 if(a==null||b==null)return null;
 return angle?((b-a+90)%180+180)%180-90:b-a;
}
function spFrame(g,t,angle){
 const j=g.frames.findIndex(f=>f.t>=t);
 labCheck(j>=0&&t>=g.frames[0].t);
 const b=g.frames[j];
 if(b.t===t)return b.values;
 const a=g.frames[j-1],s=(t-a.t)/(b.t-a.t);
 return a.values.map((v,i)=>{
  const d=spDiff(v,b.values[i],angle);
  if(d==null)return null;
  return angle?((v+d*s)%180+180)%180:v+d*s;
 });
}
function spPrepare(p){
 const field=spFields[+p.mode];
 let data;
 try{data=p.data.trim()?JSON.parse(p.data):spExample(field)}catch{throw new RangeError('JSON')}
 labCheck(data&&data.field===field[0]&&data.unit===field[2],'JSON · field = '+field[0]+', unit = '+field[2]);
 const {A,B}=data;
 spValidate(A);spValidate(B);
 const start=Math.max(A.frames[0].t,B.frames[0].t),end=Math.min(A.frames.at(-1).t,B.frames.at(-1).t);
 labCheck(end>=start,'A ∩ B · t');
 const normal=[p.nx,p.ny,p.nz],norm=Math.hypot(...normal);
 labCheck(norm>0,'‖n‖ > 0');
 const [a,b,c]=normal.map(v=>v/norm),h=Math.hypot(a,b);
 const U=h?[-b/h,a/h,0]:[1,0,0],V=h?[-a*c/h,-b*c/h,h]:[0,c,0];
 const centre=[p.cx,p.cy,p.cz];
 const position=(u,v)=>centre.map((x,j)=>x+u*U[j]+v*V[j]);
 const path=labNumericLines(p.path,2);
 labCheck(path.length>=2&&path.length<=32&&path.every(pt=>pt.every(v=>Math.abs(v)<=p.size/2)),'|u|, |v| ≤ L/2');
 const line=[];
 let length=0;
 for(let j=1;j<path.length;j++){
  const [u,v]=path[j-1],du=path[j][0]-u,dv=path[j][1]-v,d=Math.hypot(du,dv);
  labCheck(d>0);
  const n=Math.ceil(160*d/p.size);
  for(let i=j===1?0:1;i<=n;i++)line.push({s:length+d*i/n,xyz:position(u+du*i/n,v+dv*i/n)});
  length+=d;
 }
 let lo=Infinity,hi=-Infinity;
 for(const g of [A,B])for(const f of g.frames)for(const value of f.values)if(value!==null){
  if(data.field==='angle')labCheck(value>=0&&value<180,'0 ≤ φ < 180°');
  lo=Math.min(lo,value);hi=Math.max(hi,value);
 }
 labCheck(Number.isFinite(lo));
 if(lo===hi){const eps=Math.max(Math.abs(lo)*.01,1e-12);lo-=eps;hi+=eps}
 const angle=data.field==='angle';
 const n=96,plane=trGrid(n*n,i=>position(((i%n+.5)/n-.5)*p.size,(.5-(Math.floor(i/n)+.5)/n)*p.size));
 const ids=g=>plane.map(point=>spIndex(g,point));
 const ia=ids(A),ib=ids(B);
 labCheck(ia.some(i=>i>=0)||ib.some(i=>i>=0),'A ∪ B · (u,v)');
 return {A,B,start,end,unit:data.unit,field:data.field,lo,hi,angle,n,ia,ib,position,line,path,U,V,centre,size:p.size};
}
function spSlice(g,t){
 const av=spFrame(g.A,t,g.angle),bv=spFrame(g.B,t,g.angle);
 const probe=xyz=>{
  const i=spIndex(g.A,xyz),j=spIndex(g.B,xyz);
  const A=av[i]??null,B=bv[j]??null;
  return {i,j,A,B,diff:spDiff(A,B,g.angle)};
 };
 const profile=g.line.map(({s,xyz})=>({s,...probe(xyz)}));
 return {av,bv,profile,t,probe};
}

function spNodeTable(g,s){
 const rows=[];
 for(const side of ['A','B']){
  const v=side==='A'?s.av:s.bv,grid=g[side];
  v.forEach((value,i)=>{
   const [x,y,z]=spNode(grid,i);
   rows.push({side,i,x_um:x,y_um:y,z_um:z,t_s:s.t,region:grid.region?.[i]??0,value,unit:g.unit});
  });
 }
 return rows;
}
function spDraw(canvas,g,s,mode){
 const ctx=canvas.getContext('2d'),n=g.n,D=384,top=90;
 const label=(x,y,text,size=18,color='#203951')=>{
  ctx.fillStyle=color;ctx.font=size+'px "Segoe UI",sans-serif';ctx.fillText(text,x,y);
 };
 const fmt=v=>labNumber(v,4);
 function palette(stops){
  return trGrid(256,i=>{
   const f=i/255*(stops.length-1),k=Math.min(stops.length-2,Math.floor(f));
   return 'rgb('+stops[k].map((v,j)=>Math.round(v+(stops[k+1][j]-v)*(f-k))).join(',')+')';
  });
 }
 const sequential=palette([[24,44,84],[25,112,148],[37,162,149],[177,213,122],[255,223,105]]);
 const diverge=palette([[30,80,164],[239,244,249],[188,59,32]]);
 const maxDiff=g.angle?90:Math.max(...g.ia.map((i,k)=>Math.abs(spDiff(s.av[i],s.bv[g.ib[k]],false)??0)))||g.hi-g.lo;
 ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
 label(24,30,labText(spFields[mode][1])+'  ·  '+g.unit+'     t = '+fmt(s.t)+' s',24);
 label(780,30,'u →    v ↑      L = '+fmt(g.size)+' µm',19);
 const boundary=(region,ids,k,j)=>region&&ids[k]>=0&&ids[j]>=0&&region[ids[k]]!==region[ids[j]];
 for(let panel=0;panel<3;panel++){
  const left=24+panel*420,colors=panel===2?diverge:sequential;
  const low=panel===2?-maxDiff:g.lo,high=panel===2?maxDiff:g.hi;
  label(left,72,['A','B','B − A'][panel],22);
  for(let k=0;k<n*n;k++){
   const x=k%n,y=Math.floor(k/n),a=s.av[g.ia[k]],b=s.bv[g.ib[k]];
   const v=panel===0?a:panel===1?b:spDiff(a,b,g.angle);
   ctx.fillStyle=v==null?((x+y)%6<2?'#aab6c1':'#e4e9ef'):colors[Math.round(255*(v-low)/(high-low))];
   ctx.fillRect(left+x*4,top+y*4,4,4);
   const cut=j=>(panel!==1&&boundary(g.A.region,g.ia,k,j))||(panel!==0&&boundary(g.B.region,g.ib,k,j));
   ctx.fillStyle='#101823';
   if(x&&cut(k-1))ctx.fillRect(left+x*4,top+y*4,2,4);
   if(y&&cut(k-n))ctx.fillRect(left+x*4,top+y*4,4,2);
  }
  ctx.beginPath();
  g.path.forEach(([u,v],j)=>ctx[j?'lineTo':'moveTo'](left+D*(.5+u/g.size),top+D*(.5-v/g.size)));
  ctx.strokeStyle='#152a40';ctx.lineWidth=5;ctx.stroke();
  ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke();
  for(let j=0;j<D;j++){ctx.fillStyle=colors[Math.floor(j*256/D)];ctx.fillRect(left+j,490,1,13)}
  label(left,526,fmt(low));ctx.textAlign='right';label(left+D,526,fmt(high));ctx.textAlign='left';
 }
 ctx.fillStyle='#203951';ctx.fillRect(24,553,D/4,4);
 label(128,562,fmt(g.size/4)+' µm');
 label(390,562,labText('Штриховка — нет данных · чёрный — граница|Hatching — no data · black — interface|斜线表示缺失，黑线表示界面'));
 const X=s0=>106+1110*s0/s.profile.at(-1).s,Y=v=>776-144*(v-g.lo)/(g.hi-g.lo);
 label(24,609,labText('Профиль|Profile|剖面')+' · '+g.unit,20);
 label(525,609,'━━ A',20,'#077e75');label(675,609,'━━ B',20,'#bf531e');
 for(let i=0;i<=3;i++){
  const v=g.lo+(g.hi-g.lo)*i/3;
  ctx.fillStyle='#d5e0e9';ctx.fillRect(106,Y(v),1110,1);
  label(8,Y(v)+5,fmt(v),15);
 }
 for(const side of ['A','B']){
  const region=g[side].region,idx=side==='A'?'i':'j';
  ctx.beginPath();let prev;
  for(const row of s.profile){
   const value=row[side];
   if(value!=null){
    const connected=prev&&prev[side]!=null&&(!region||region[row[idx]]===region[prev[idx]])&&
      (!g.angle||Math.abs(value-prev[side])<=90);
    ctx[connected?'lineTo':'moveTo'](X(row.s),Y(value));
   }
   prev=row;
  }
  ctx.lineWidth=3;ctx.strokeStyle=side==='A'?'#077e75':'#bf531e';ctx.stroke();
 }
 label(102,801,'0');label(540,801,'s, µm');ctx.textAlign='right';label(1216,801,fmt(s.profile.at(-1).s));ctx.textAlign='left';
}
function spView(){
 return '<div class="measureTools"><button id="spacePlay">▶</button><input id="spaceTime" type="range" style="flex:1" aria-label="t, s"><output id="spaceClock"></output><button id="spacePng">PNG ↓</button><button id="spaceNodes">'+labText('Узлы CSV ↓|Nodes CSV ↓|节点 CSV ↓')+'</button></div>'+
 '<div style="position:relative"><canvas id="spaceCanvas" width="1260" height="820" style="display:block;width:100%;cursor:crosshair"></canvas>'+
 trGrid(3,()=>'<span aria-hidden="true" style="position:absolute;pointer-events:none;width:10px;height:10px;transform:translate(-50%,-50%);border:2px solid white;box-shadow:0 0 0 1px #152a40;border-radius:50%"></span>').join('')+
 '</div><div id="spaceProbe"></div>';
}
function spMount(r){
 const g=r.prepare(),canvas=$('spaceCanvas'),slider=$('spaceTime'),play=$('spacePlay');
 const clock=$('spaceClock'),probe=$('spaceProbe');
 slider.min=g.start;slider.max=g.end;slider.step='any';
 play.disabled=slider.disabled=g.start===g.end;
 let s,timer=0,point=g.centre;
 function mark(x,y){
  canvas.parentElement.querySelectorAll('span').forEach((el,j)=>{
   el.style.left=100*(24+j*420+x)/1260+'%';
   el.style.top=100*(90+y)/820+'%';
  });
 }
 mark(192,192);
 function read(){
  const {i,j,A,B,diff}=s.probe(point);
  const title=(side,k)=>side+' #'+(k<0?'—':k+' ('+spNode(g[side],k).map(v=>labNumber(v,5)).join(', ')+')');
  probe.innerHTML=labMetrics({[title('A',i)]:A,[title('B',j)]:B,['B − A · '+g.unit]:diff});
  r.cursor={point,i,j,A,B,diff};
 }
 function draw(t){
  s=spSlice(g,t);r.rows=s.profile;r.time_s=t;
  slider.value=t;clock.textContent=labNumber(t)+' s';
  spDraw(canvas,g,s,r.input.mode);read();
 }
 function stop(){clearInterval(timer);timer=0;play.textContent='▶'}
 canvas.dataset.motion='';
 canvas.addEventListener('pause-motion',()=>{if(timer)stop()});
 slider.oninput=e=>{e.stopPropagation();stop();draw(+slider.value)};
 play.onclick=()=>{
  if(timer){stop();return}
  if(s.t>=g.end)draw(g.start);
  const t0=s.t,wall=performance.now();
  play.textContent='Ⅱ';
  timer=setInterval(()=>{
   if(!canvas.isConnected||!canvas.getClientRects().length){stop();return}
   const t=Math.min(g.end,t0+(performance.now()-wall)*.001*r.input.speed);
   draw(t);if(t>=g.end)stop();
  },90);
 };
 canvas.onpointermove=canvas.onclick=e=>{
  const box=canvas.getBoundingClientRect(),x=(e.clientX-box.left)*1260/box.width-24,y=(e.clientY-box.top)*820/box.height-90;
  if(x<0||x%420>=384||y<0||y>=384)return;
  const u=Math.floor(x%420/4)*4+2,v=Math.floor(y/4)*4+2;
  mark(u,v);point=g.position((u/384-.5)*g.size,(.5-v/384)*g.size);read();
 };
 $('spaceNodes').onclick=()=>matCurveCSV('nodes.csv',spNodeTable(g,s));
 $('spacePng').onclick=()=>canvas.toBlob(blob=>{
  const link=document.createElement('a');link.download=g.field+'.png';link.href=URL.createObjectURL(blob);
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);
 });
 draw(g.start);
}
researchLab({
 name:'space',title:'Срезы полей|Field slices|场切片',
 hint:'Пустой JSON — учебные поля. Задайте центр, нормаль и сторону среза L в мкм. Ломаная в координатах u, v. Курсор показывает номера и координаты ближайших узлов. Скорость — секунд модели за секунду.|Empty JSON uses example fields. Enter centre, normal and side L in µm. Polyline in u, v. Cursor shows nearest node IDs and coordinates. Speed in simulated seconds per second.|空 JSON 使用教学数据。设置中心、法向量与边长 L（微米）。折线坐标为 u、v。光标显示最近节点及坐标。速度为每秒模拟秒数。',
 fields:[['mode','Поле|Field|场',spFields.map(([key,title],i)=>[String(i),title])],
 ['cx','X, µm',1,-1e7,1e7],['cy','Y, µm',1,-1e7,1e7],['cz','Z, µm',1,-1e7,1e7],
 ['nx','nₓ',0,-1e6,1e6],['ny','nᵧ',0,-1e6,1e6],['nz','nZ',1,-1e6,1e6],
 ['size','L, µm',2,1e-8,1e7],['speed','Δt, s/s',1,.00001,1e6],
 ['path','u, v (µm)','-.85 -.3\n0 .1\n.8 -.1'],['data','JSON · A, B','']],
 run(p){
  const g=spPrepare(p);
  return {field:g.field,unit:g.unit,U:g.U,V:g.V,prepare:()=>g};
 },view:spView,mount:spMount,
 setup({id,calculate,invalidate}){
  const dest=$(id('data')),file=document.createElement('input'),sample=document.createElement('button');
  dest.maxLength=4000000;
  file.type='file';file.accept='.json';file.id='spaceFile';dest.parentElement.after(file,sample);
  sample.textContent=labText('Пример JSON ↓|Example JSON ↓|示例 JSON ↓');
  sample.onclick=()=>download('fields.json',JSON.stringify(spExample(spFields[+$(id('mode')).value])),'application/json');
  file.onchange=async()=>{
   const f=file.files[0];if(!f)return;
   if(f.size>4000000){invalidate();$('sheetError').textContent='max 4 MB';return}
   const text=await f.text();
   if(dest.isConnected&&file.files[0]===f){dest.value=text;calculate()}
  };
 }
});
