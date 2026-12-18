'use strict';
deviceLab({name:'gateShapes',title:'Многозатворные приборы|Multigate devices|多栅器件',
 hint:'Сечения условные. Зелёным отмечен затвор. Канавка U удлиняет путь тока. Для листов задайте число, зазор g, внутренний спейсер sp с каждого края и падение подвижности δ на следующий лист. Оценка λ по площади и управляемому периметру, ток по модели заряда канала при перенапряжении Vov.|Schematic sections, green gates. U groove increases path length. Set sheet count, gap g, inner spacer sp on each side and mobility loss δ per sheet. Length λ uses cross-section and gated perimeter. Charge-sheet current at overdrive Vov.|示意截面，绿色为栅极。U 槽增加电流路径。设置片数、间距 g、两侧内间隔层 sp 以及逐层迁移率衰减 δ。按截面积与栅控周长估算 λ，按沟道电荷及过驱动电压 Vov 计算电流。',
 fields:[['L','Lg, nm',25,4,200],['W','W, nm',20,3,150],['H','Hfin, nm',40,2,200],['r','rfin, nm',3,0,50],['buried','U, nm',10,0,150],['D','D GAA, nm',12,2,120],['t','t sheet, nm',6,1,50],['count','N',3,1,8],['gap','g, nm',10,1,100],['sp','sp, nm',4,0,50],['loss','δ',.06,0,.5],['ox','EOT, nm',1,.2,8],['mu','µ, cm²/Vs',250,1,1500],['Vov','Vov, V',.5,.05,2],['Vd','Vd, V',.6,.01,2]],
 run({L,W,H,r,buried,D,t,count,gap,sp,loss,ox,mu,Vov,Vd}){
  labCheck(Number.isInteger(count)&&r<=Math.min(H,W/2)&&gap>2*ox,'Проверьте N, радиус и зазор g > 2 EOT.|Check N, corner radius and g > 2 EOT.|检查片数、圆角半径和间距 g > 2 EOT。');
  const c=3.9*phEps/(ox*1e-7);
  function channel(name,P,A,length,mobility,co=c){
   const lambda=Math.sqrt(11.7*phEps*A/(co*P*1e-7));
   const drive=v=>{const u=Math.min(v,Vov);return mobility*co*P/length*(Vov*u-u*u/2)};
   const I=drive(Vd);
   return {name,P,A,length,lambda,I,per:I*1e3/P,curve:trGrid(81,i=>drive(i*Vd/80))};
  }
  const sheet=trGrid(count,i=>({...channel('S'+(i+1),2*(W+t),W*t,L+2*sp,mu*(1-loss)**i),z:t/2+i*(gap+t)}));
  const stack={...sheet[0],name:'Stack',P:sheet[0].P*count,A:W*t*count,I:trSum(sheet.map(v=>v.I)),curve:trGrid(81,i=>trSum(sheet.map(v=>v.curve[i])))};
  stack.per=stack.I*1e3/stack.P;
  const devices=[channel('U',W,W*t,L+2*buried,mu),
   channel('Fin',W+2*H+(Math.PI-4)*r,W*H-(2-Math.PI/2)*r*r,L,mu),
   channel('GAA',Math.PI*D,Math.PI*D**2/4,L,mu,c*2*ox/(D*Math.log1p(2*ox/D))),stack];
  const rows=trGrid(81,i=>Object.fromEntries([['Vd',Vd*i/80],...devices.map(z=>[z.name,z.curve[i]*1e3/z.P])]));
  return {devices,sheet,rows,stackHeight:count*t+(count-1)*gap};
 },
 view(r){
  const {W,H,D,buried,count,t,gap,sp}=r.input,g='#0a8176',si='#8bbcea';
  const rect=(x,y,w,h,rad)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+rad+'" fill="'+si+'" stroke="'+g+'" stroke-width="5"/>';
  const scale=Math.min(125/W,116/H),a=W*scale,b=H*scale,R=r.input.r*scale,x=264-a/2,y=153-b;
  const f='M'+x+' 153V'+(y+R)+'q0 '+(-R)+' '+R+' '+(-R)+'h'+(a-2*R)+'q'+R+' 0 '+R+' '+R+'V153';
  const h=5+75*buried/(buried+15),z=Math.min(125/W,120/r.stackHeight);
  const sketch=dvBox(12,66,150,93,si)+'<path d="M12 66H53v'+h+'h68v-'+h+'H162" fill="#f6faff" stroke="'+g+'" stroke-width="5"/>'+
   '<path d="'+f+'" fill="'+si+'" stroke="'+g+'" stroke-width="5"/>'+rect(442-50,46,100,100,50)+
   r.sheet.map((v,i)=>rect(625-W*z/2,38+i*(gap+t)*z,W*z,t*z,0)).join('')+
   r.devices.map((q,i)=>dvLabel(87+i*179,23,q.name)).join('');
  return dvSvg(sketch)+r.devices.map(q=>labMetrics({[q.name+' · P, nm']:q.P,'λ, nm':q.lambda,'I, A':q.I,'I/P, A/µm':q.per})).join('')+
  labMetrics({'H, nm':r.stackHeight,...Object.fromEntries(r.sheet.map(q=>[q.name+' A',q.I]))})+
  depCurve(r.rows,'Vd',r.devices.map(q=>q.name),'Vd, V','A/µm')}
});
