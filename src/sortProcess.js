'use strict';
const sortProcess=(()=>{
 const ok=labCheck,{arr,sum,mean,vari,random,setup}=sortModel;
 const header='kind,fab,lot,wafer,tool,step,x,y,mark,channel,repeat,raw,flag,reference,truth';
 const flags=['ok','missing','low','high'],bins=['pass','fail','repeat','missing'];
 function groups(a,key){
  const map=new Map();
  for(const item of a){
   const k=key(item);if(!map.has(k))map.set(k,[]);map.get(k).push(item);
  }
  return [...map.values()];
 }
 const wafer=a=>[a.fab,a.lot,a.wafer].join('/');
 const die=a=>wafer(a)+'/'+a.x+'/'+a.y;
 const channel=a=>a.tool+'/'+a.channel;
 const provenance=a=>[a.fab,a.lot,a.tool,a.step].join('/');
 function trace(history,key){
  return history.observations.filter(a=>provenance(a)===key);
 }
 const sign={NE:[1,1],NW:[-1,1],SE:[1,-1],SW:[-1,-1]};
 function align(a){
  const [dx,dy]=sign[a.mark];
  return {...a,x:dx*a.x||0,y:dy*a.y||0,mark:'NE'};
 }
 function parse(text){
  const lines=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
  ok(lines.shift()===header&&lines.length>0&&lines.length<=12000,'Проверьте заголовок CSV|Check CSV header|请检查 CSV 表头');
  const ids=new Set();
  return lines.map((line,j)=>{
   const fields=line.split(',').map(x=>x.trim());
   const [kind,fab,lot,wafer,tool,step,x,y,mark,channel,repeat,raw,flag,reference,truth]=fields;
   const valid=v=>v!==''&&Number.isFinite(+v)&&Math.abs(+v)<1e30;
   const id=fields.slice(0,11).join('/');
   ok(fields.length===15&&!ids.has(id)&&['ref','test'].includes(kind)&&
    [fab,lot,wafer,tool,step].every(v=>/^[\p{L}\p{N}_][\p{L}\p{N}_.-]{0,62}$/u.test(v))&&
    [x,y,repeat].every(v=>valid(v)&&Number.isInteger(+v)&&Math.abs(+v)<=1e6)&&+repeat>=0&&
    Object.hasOwn(sign,mark)&&['A','B'].includes(channel)&&flags.includes(flag)&&
    (flag==='missing'?raw==='':valid(raw))&&(kind==='ref'?valid(reference):reference==='')&&
    ['','pass','fail'].includes(truth),'Строка CSV |CSV row |CSV 行 '.split('|').map(v=>v+(j+2)).join('|'));
   ids.add(id);
   return {kind,fab,lot,wafer,tool,step,x:+x,y:+y,mark,channel,repeat:+repeat,raw:raw===''?null:+raw,
    flag,reference:reference===''?null:+reference,truth};
  });
 }
 function csv(rows){
  const keys=header.split(',');
  return [header,...rows.map(a=>keys.map(k=>a[k]??'').join(','))].join('\n')+'\n';
 }
 function digitize(signal,p){
  if(signal===null)return {raw:null,flag:'missing'};
  const flag=signal<p.min?'low':signal>p.max?'high':'ok';
  const rounded=p.quantum?Math.round(signal/p.quantum)*p.quantum:signal;
  return {raw:Math.min(p.max,Math.max(p.min,rounded)),flag};
 }
 function synthetic(g,p,c){
  const rand=random(p.seed),rows=[],n=p.size,h=(n-1)/2;
  const channels=g===4?['A','B']:['A'];
  function read(info,value,missing){
   const {tool,channel}=info,offset=p.offset+(tool==='M2'?p.drift:0)+(channel==='B'?p.shift:0);
   const fixture=g===1?p.probe*p.mA+p.fixture:0;
   const raw=p.gain*(c.fn(value)+fixture)+offset+p.noise*rand();
   rows.push({...info,...digitize(missing?null:raw,p)});
  }
  for(const tool of ['M1','M2'])for(const ch of channels)for(let k=-1;k<=1;k++){
   const reference=c.target+c.tolerance*k;
   for(let j=0;j<p.reps;j++)read({kind:'ref',fab:'REF',lot:'C',wafer:'R',tool,step:p.step,
    x:k,y:0,mark:'NE',channel:ch,repeat:j,reference,truth:''},reference,false);
  }
  for(let f=0;f<2;f++){
   const fabShift=p.fab*rand();
   for(let l=0;l<2;l++){
    const lotShift=p.lot*rand();
    for(let w=0;w<2;w++){
     const waferShift=p.wafer*rand(),tool=w?'M2':'M1';
     for(let y=-h;y<=h;y++)for(let x=-h;x<=h;x++){
      const index=(y+h)*n+x+h,fail=(index+3*w+l+2*f)%7===0;
      const hot=Math.exp(-((x-p.hotX)**2+(y-p.hotY)**2)/(2*p.radius**2));
      const z=fabShift+lotShift+waferShift+p.die*rand()+p.edge*(x*x+y*y)/(2*h*h);
      for(const ch of channels){
       const mark=ch==='A'?p.mark:'SW',[dx,dy]=sign[mark];
       let value=c.target+c.tolerance*Math.max(-3.9,Math.min(3.9,z));
       if(g===2)value=(fail?c.ateBad:c.ateOK).value;
       if(g===4)value=c.target+c.tolerance*((ch==='A'?2.8:2.1)*hot+.05*rand());
       const truth=Math.abs(value-c.target)<=c.tolerance?'pass':'fail';
       for(let j=0;j<p.reps;j++)read({kind:'test',fab:'F'+(f+1),lot:'L'+(2*f+l+1),wafer:'W'+(w+1),
        step:p.step,tool,x:x*dx||0,y:y*dy||0,mark,channel:ch,repeat:j,reference:null,truth},
        value,p.missing>0&&((index+5*w+3*l+2*f)*37%100)<p.missing);
      }
     }
    }
   }
  }
  return rows;
 }
 function calibrate(raw,c){
  const result={};
  for(const set of groups(raw.filter(a=>a.kind==='ref'&&a.flag==='ok'),channel)){
   const xs=set.map(a=>c.fn(a.reference)),ys=set.map(a=>a.raw);
   const u=mean(xs),v=mean(ys),den=sum(xs.map(x=>(x-u)**2));
   ok(den>0,'Нужны разные эталоны|Use distinct references|需要不同标准样品');
   const gain=sum(xs.map((x,j)=>(x-u)*(ys[j]-v)))/den;
   ok(gain>0&&Number.isFinite(gain));
   result[channel(set[0])]={gain,offset:v-u*gain,count:set.length};
  }
  return result;
 }
 function classify(x,c,guard){
  if(x===null)return 'missing';
  const u=Math.abs(x-c.target)/c.tolerance;
  return Math.abs(u-1)<=guard+1e-12?'repeat':u<1?'pass':'fail';
 }
 function readout(raw,c,p){
  const calibration=calibrate(raw,c);
  const marks=new Map();
  for(const a of raw)if(a.kind==='test'){
   const k=wafer(a)+'/'+a.channel;
   if(marks.has(k))ok(marks.get(k)===a.mark,'Разные метки одной карты|Inconsistent map marks|地图标记不一致');
   marks.set(k,a.mark);
  }
  const observations=raw.filter(a=>a.kind==='test').map(a=>{
   const cal=calibration[channel(a)];ok(cal,'Нет калибровки канала|Missing channel calibration|缺少通道校准');
   const signal=a.raw===null?null:(a.raw-cal.offset)/cal.gain;
   const value=a.flag==='ok'?c.invert(signal):null;
   const result=value!==null?classify(value,c,p.guard):a.flag==='missing'?'missing':'repeat';
   return {...align(a),signal,value,result};
  });
  ok(observations.length>0);
  const units=groups(observations,a=>die(a)+'/'+a.channel).map(set=>{
   const a=set[0],valid=set.filter(x=>x.value!==null),values=valid.map(x=>x.value);
   ok(set.every(x=>x.tool===a.tool&&x.step===a.step&&x.truth===a.truth&&x.mark===a.mark)&&
      new Set(set.map(x=>x.repeat)).size===set.length);
   const value=values.length?mean(values):null;
   const latest=set.reduce((a,b)=>a.repeat>b.repeat?a:b);
   const result=latest.value===null&&latest.flag!=='missing'?'repeat':classify(value,c,p.guard);
   return {id:die(a),fab:a.fab,lot:a.lot,wafer:a.wafer,tool:a.tool,step:a.step,x:a.x,y:a.y,
    channel:a.channel,truth:a.truth,value,result,count:values.length,variance:vari(values),
    first:set.slice().sort((x,y)=>x.repeat-y.repeat)[0].result};
  });
  const dies=units.filter(a=>a.channel==='A');ok(dies.length);
  const known=new Set(dies.map(a=>a.id));
  ok(units.every(a=>known.has(a.id)));
  const usable=dies.filter(a=>a.count);
  const df=sum(usable.map(a=>a.count-1));
  const instrument=df?sum(usable.map(a=>a.variance*(a.count-1)))/df:null;
  const specimen=instrument===null||usable.length<2?null:Math.max(0,vari(usable.map(a=>a.value))-instrument*mean(usable.map(a=>1/a.count)));
  return {calibration,observations,units,dies,instrument,specimen};
 }
 function summary(dies,p,c){
  const counts=Object.fromEntries(bins.map(b=>[b,dies.filter(a=>a.result===b).length]));
  const matrix={pass:{pass:0,fail:0,repeat:0,missing:0},fail:{pass:0,fail:0,repeat:0,missing:0}};
  for(const a of dies)if(a.truth)matrix[a.truth][a.result]++;
  const review=dies.filter(a=>a.result==='repeat'||a.result==='missing').map(a=>({
   id:a.id,reason:a.result,priority:a.value===null?2:1/(1+Math.abs(Math.abs(a.value-c.target)/c.tolerance-1))}))
   .sort((a,b)=>b.priority-a.priority||a.id.localeCompare(b.id,'en')).slice(0,p.budget);
  const groupsByTool=groups(dies,provenance).map(rows=>{
   const {fab,lot,tool,step}=rows[0],pass=rows.filter(a=>a.result==='pass').length;
   return {fab,lot,tool,step,total:rows.length,pass,yield:pass/rows.length};
  });
  return {counts,matrix,review,groupsByTool,yield:counts.pass/dies.length};
 }
 // Nested random intercepts. Expected sums of squares include unequal group sizes.
 function components(dies){
  const valid=dies.filter(a=>a.value!==null),keys=[()=>'*',a=>a.fab,a=>a.fab+'/'+a.lot,wafer,die];
  const levels=keys.map(fn=>groups(valid,fn));
  const sse=levels.map(level=>sum(level.map(a=>vari(a.map(b=>b.value))*(a.length-1))));
  const trace=(level,k)=>sum(level.map(a=>sum(groups(a,keys[k]).map(b=>b.length*b.length))/a.length));
  const v=Array(5).fill(null);
  for(let j=4;j>0;j--){
   const weight=k=>trace(levels[j],k)-trace(levels[j-1],k);
   const den=weight(j);
   if(den>1e-10){
    let delta=sse[j-1]-sse[j];
    for(let k=j+1;k<=4;k++)delta-=(v[k]||0)*weight(k);
    v[j]=Math.max(0,delta/den);
   }
  }
  return {fab:v[1],lot:v[2],wafer:v[3],die:v[4]};
 }
 function statistics(dies,c,p){
  const valid=dies.filter(a=>a.value!==null),pass=dies.filter(a=>a.result==='pass').length;
  const byWafer=groups(valid,wafer),byTool=groups(valid,a=>a.tool),fields=groups(valid,a=>a.x+'/'+a.y);
  const fraction=(a,fn)=>a.length?a.filter(fn).length/a.length:null;
  const byPos=new Map(valid.map(a=>[a.id,a])),pairs=[];
  const maxRadius=Math.max(...dies.map(a=>Math.hypot(a.x,a.y)));
  const edge=valid.filter(a=>Math.hypot(a.x,a.y)>=.7*maxRadius);
  const center=valid.length?mean(valid.map(a=>a.value)):0;
  for(const a of valid){
   const b=byPos.get(wafer(a)+'/'+(a.x+1)+'/'+a.y);
   if(b)pairs.push((a.value-center)*(b.value-center));
  }
  const total=vari(valid.map(a=>a.value));
  const corr=total&&pairs.length?Math.max(0,Math.min(.999999,mean(pairs)/total)):0;
  const means=byWafer.map(a=>mean(a.map(b=>b.value))),x=(means.length-1)/2;
  const slope=means.length>1?sum(means.map((u,j)=>(j-x)*u))/sum(means.map((_,j)=>(j-x)**2)):null;
  const tools=byTool.map(a=>mean(a.map(b=>b.value)));
  const transitions=valid.filter(a=>a.first!==a.result).length;
  const repeat=fields.filter(a=>a.length>1);
  const metrics=[pass/dies.length,corr?-1/Math.log(corr):0,fraction(edge,a=>a.result==='fail'),
    fraction(repeat,a=>a.filter(b=>b.result==='fail').length>1),
    fraction(valid.filter(a=>a.truth==='pass'),a=>a.result==='fail'),slope,
    tools.length>1?Math.max(...tools)-Math.min(...tools):null,
    total&&repeat.length?sum(fields.map(a=>a.length*(mean(a.map(b=>b.value))-center)**2))/((valid.length-1)*total):null,
    transitions,Math.floor(p.modules*(pass/dies.length)**p.chips)];
  return {value:metrics[c.i],means,components:components(dies)};
 }
 // Only aligned measurements enter the localization score, never the truth column.
 function localize(units,c,p){
  const valid=units.filter(a=>a.value!==null),paired=groups(valid,a=>a.id).filter(a=>a.length===2);
  if(!paired.length)return {value:null,ranked:[],hypotheses:[]};
  const points=paired.map(pair=>{
   const a=pair.find(x=>x.channel==='A'),b=pair.find(x=>x.channel==='B');
   ok(a.step===b.step);
   const z=v=>Math.abs(v-c.target)/c.tolerance;
   return {id:a.id,x:a.x,y:a.y,value:a.value,score:Math.sqrt(z(a.value)*z(b.value))};
  });
  const ranked=groups(points,a=>a.x+'/'+a.y).map(set=>({
    x:set[0].x,y:set[0].y,score:mean(set.map(a=>a.score)),value:mean(set.map(a=>a.value)),count:set.length
  })).sort((a,b)=>b.score-a.score);
  const peak=ranked[0];
  const templates=[
   ['spot',a=>Math.exp(-((a.x-peak.x)**2+(a.y-peak.y)**2)/(2*p.radius**2))],
   ['row',a=>Math.exp(-((a.y-peak.y)**2)/(2*p.radius**2))],
   ['column',a=>Math.exp(-((a.x-peak.x)**2)/(2*p.radius**2))],
   ['edge',a=>Math.hypot(a.x,a.y)],['uniform',()=>1]
  ];
  const hypotheses=templates.map(([name,fn])=>{
   const den=Math.sqrt(sum(ranked.map(a=>a.score**2))*sum(ranked.map(a=>fn(a)**2)));
   return {name,fit:den?sum(ranked.map(a=>a.score*fn(a)))/den:0};
  }).sort((a,b)=>b.fit-a.fit);
  return {ranked,hypotheses,value:c.i===0?peak.x:c.i===9?Math.abs(peak.value-c.target)/c.tolerance:peak.value};
 }
 function retest(raw,id,value,p){
  const found=raw.filter(a=>a.kind==='test'&&a.channel==='A'&&die(align(a))===id);
  ok(found.length&&Number.isFinite(value)&&raw.length<12000);
  const last=found.reduce((a,b)=>a.repeat>b.repeat?a:b);ok(last.repeat<1e6);
  return raw.concat({...last,repeat:last.repeat+1,...digitize(value,p)});
 }
 function run(g,p){
  ok([p.seed,p.reps,p.budget,p.size,p.fault,p.chips,p.modules,p.hotX,p.hotY].every(Number.isInteger)&&
   p.size%2===1&&p.max>p.min&&Math.abs(p.hotX)<p.size/2&&Math.abs(p.hotY)<p.size/2&&
   /^[\p{L}\p{N}_][\p{L}\p{N}_.-]{0,62}$/u.test(p.step));
  const c=setup(g,p),raw=p.data?parse(p.data):synthetic(g,p,c);
  if(p.data)for(const a of raw)if(a.raw!==null)ok(a.raw>=p.min&&a.raw<=p.max,'Сигнал вне шкалы АЦП|Signal outside ADC range|信号超出量程');
  const r=readout(raw,c,p),s=summary(r.dies,p,c);
  const stats=statistics(r.dies,c,p),location=g===4?localize(r.units,c,p):null;
  const valid=r.dies.filter(a=>a.value!==null);
  const metric=g===4?location.value:g===3?stats.value:valid.length?mean(valid.map(a=>a.value)):null;
  const history={format:'VLSI-sort/1',group:g,mode:c.i,parameters:{...p,data:''},raw,
    observations:r.observations,decisions:r.dies,review:s.review,calibration:r.calibration,summary:s.groupsByTool};
  const rows=r.dies.map((a,j)=>({index:j,id:a.id,x:a.x,y:a.y,value:a.value,bin:a.result,count:a.count,
   lower:c.target-c.tolerance,upper:c.target+c.tolerance}));
  return {...r,...s,rows,stats,location,history,metric,target:c.target,tolerance:c.tolerance,
   ateOK:c.ateOK,ateBad:c.ateBad};
 }
 return {provenance,trace,retest,header,wafer,die,groups,align,parse,csv,digitize,synthetic,calibrate,classify,readout,summary,components,statistics,localize,run};
})();
