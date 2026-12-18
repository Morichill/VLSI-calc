'use strict';
strings.devices='Приборы|Devices|器件';
const deviceSheets=Object.create(null);
function deviceLab(sheet){deviceSheets[sheet.name+'Lab']={...sheet,device:true}}
function deviceMenu(target){labMenu(target,deviceSheets)}
$('devices').onclick=()=>labSheet(deviceSheets.hallBarLab);
const dvRoute=['source','Профиль|Profile|剖面',[['manual','Параметры|Parameters|参数'],['route','Этап ICECREM|ICECREM stage|ICECREM 工步']]];
const dvMissing='Выберите рассчитанный этап с активным профилем Si.|Select a computed stage with an active Si profile.|请选择具有有效硅掺杂剖面的计算工步。';
function dvProfile(){
 const r=selected().at(-1);
 labCheck(r?.electric&&!(r.electric.flags&2)&&r.electric.sigma?.length>1,dvMissing);
 const rows=r.x.slice(r.no).map((x,i)=>({x:x-r.ox,N:-trSum(r.curves.map(c=>c.sign*c.active[r.no+i])),
    sigma:r.electric.sigma[i],n:r.electric.electrons[i],p:r.electric.holes[i],muN:r.electric.muN[i],muP:r.electric.muP[i]}));
 return {stage:r.i+1,rows,dx:r.dx,ox:r.ox,vth:r.electric.vth,junctions:r.electric.junctions,trace:r.electric.junctionTrace,sheet:r.electric.sheet,doses:r.electric.doses};
}
function dvFit(points){
 labCheck(points.length>1);
 const x=depMean(points.map(p=>p[0])),y=depMean(points.map(p=>p[1]));
 const xx=trSum(points.map(p=>(p[0]-x)**2));
 labCheck(xx>0);
 const slope=trSum(points.map(([a,b])=>(a-x)*(b-y)))/xx,intercept=y-slope*x;
 return {slope,intercept,rms:Math.sqrt(depMean(points.map(([a,b])=>(b-intercept-slope*a)**2)))};
}
function dvRect(index){
 const path=maskState.layers.get(maskState.layer)?.[index-1];
 const msg='Выберите прямоугольный контур активной маски по номеру.|Choose a rectangular contour on the active mask by index.|请按编号选择当前掩膜的矩形轮廓。';
 labCheck(path&&Number.isInteger(index),msg);
 const box=maskBounds([path]),[a,b,c,d]=box;
 labCheck(Math.abs((c-a)*(d-b)-maskArea([path]))<1e-8&&c>a&&d>b,msg);
 return box;
}
const dvLine=(x1,y1,x2,y2,col='#64748b',w=2)=>'<path d="M'+x1+' '+y1+'L'+x2+' '+y2+'" stroke="'+col+'" stroke-width="'+w+'"/>';
const dvBox=(x,y,w,h,c)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="2" fill="'+c+'"/>';
const dvLabel=(x,y,s)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" font-size="14" fill="#163753">'+esc(String(s))+'</text>';
const dvSvg=(items,h=174)=>'<svg viewBox="0 0 720 '+h+'" width="100%" style="background:#f6faff;border-radius:6px;max-height:310px">'+items+'</svg>';
function dvSection(stack){
 const total=trSum(stack.map(v=>v[1]));
 let x=16;
 return dvSvg(stack.map(([s,l,c])=>{
   const w=90+(688-90*stack.length)*l/total;
   const item=dvBox(x,20,w-1,55,c)+dvLabel(x+w/2,51,s)+dvLabel(x+w/2,95,labNumber(l,4)+' µm');
   x+=w;return item;
 }).join(''),110);
}
