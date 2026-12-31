'use strict';

const iceNumericReportLimit=1000000;

function compareIceNumerics(raw){
 const {iceAuditInput:read,iceAuditReport:report}=typeof module==='undefined'?
  {iceAuditInput,iceAuditReport}:require('./iceAudit');
 const {check,id,number,list}=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const p=read(raw,'numeric',iceNumericReportLimit);
 check(new TextEncoder().encode(JSON.stringify(p)).length<=240000,'size');
 check(p.original==='ICECREM 4.3 Win386','original');
 check(typeof p.image==='string'&&/^[0-9a-f]{64}$/.test(p.image),'image');
 id(p.procedure,'procedure');
 check(typeof p.recipe==='string'&&p.recipe.trim()&&p.recipe.length<=12000,'recipe');
 check(p.args&&typeof p.args==='object'&&!Array.isArray(p.args),'args');
 const args=Object.fromEntries(list(Object.entries(p.args),1,40,'args').map(([key,value])=>
  [id(key,'args.key'),number(value,-1e100,1e100,'args.'+key)]));
 const relative=number(p.tolerance?.relative,0,1,'tolerance.relative');
 const absoluteMap=p.tolerance?.absolute;
 check(absoluteMap&&typeof absoluteMap==='object'&&!Array.isArray(absoluteMap),'tolerance.absolute');
 const absolute=Object.fromEntries(list(Object.entries(absoluteMap),1,30,'tolerance.absolute').map(([unit,value])=>{
  check(/^[A-Za-z0-9µμ^/_ .-]{1,24}$/.test(unit),'tolerance.absolute.unit');
  return [unit,number(value,0,1e100,'tolerance.absolute.'+unit)];
 }));
 const groups=new Map(),locations=new Set();
 const points=list(p.points,1,1000,'points').map((point,i)=>{
  const field='points['+i+']';
  const {step,address,unit,storage}=point??{};
  check(Number.isInteger(step)&&step>=1&&step<=100000,field+'.step');
  check(typeof address==='string'&&/^0x[0-9a-f]{4,8}$/.test(address),field+'.address');
  check(!locations.has(step+' '+address),field+'.address');
  locations.add(step+' '+address);
  check(typeof unit==='string'&&Object.hasOwn(absolute,unit),field+'.unit');
  check(['f32','f64','i32'].includes(storage),field+'.storage');
  const bound=storage==='f32'?3.4028234663852886e38:storage==='i32'?2147483648:1e100;
  const reference=number(point.reference,-bound,bound,field+'.reference');
  const actual=number(point.actual,-bound,bound,field+'.actual');
  if(storage==='i32'){
   check(Number.isInteger(reference)&&reference<bound,field+'.reference');
   check(Number.isInteger(actual)&&actual<bound,field+'.actual');
  }
  return {step,address,unit,storage,reference,actual};
 });
 check(points.every((point,i)=>!i||point.step>=points[i-1].step),'points.order');
 let firstFailure=null;
 const rows=points.map(point=>{
  const {step,address,unit,storage,actual,reference}=point;
  const delta=actual-reference,abs=Math.abs(delta);
  const limit=absolute[unit]+relative*Math.max(Math.abs(reference),Math.abs(actual));
  const status=abs===0?'exact':storage==='f32'&&Math.fround(actual)===Math.fround(reference)?'rounded':
   storage!=='i32'&&abs<=limit?'within-tolerance':'different';
  if(status==='different'&&firstFailure===null)firstFailure={step,address};
  const stats=groups.get(unit)??{unit,count:0,max:0,sumAbs:0,sumSquare:0};
  stats.count++;stats.max=Math.max(stats.max,abs);stats.sumAbs+=abs;stats.sumSquare+=delta*delta;
  groups.set(unit,stats);
  return {...point,delta,limit,status};
 });
 const statistics=Array.from(groups.values(),({sumSquare,...value})=>({...value,rms:Math.sqrt(sumSquare/value.count)}));
 return report('numeric',{format:p.format,original:p.original,image:p.image,procedure:p.procedure,recipe:p.recipe,args,
  tolerance:{relative,absolute},points},{rows,statistics,firstFailure});
}

if(typeof module!=='undefined')module.exports={compareIceNumerics};
