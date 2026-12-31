'use strict';

const iceAcceptanceLimit=500000;
const iceAcceptanceKinds=['code','numerical','interface','hardware'];
const iceAcceptancePlatforms=['portable','windows-x64','windows-arm64','linux-x64','linux-arm64','win386-emulated'];

async function verifyIceAcceptance(raw,signal){
 const {iceAuditInput:read,iceAuditReport:report}=typeof module==='undefined'?
  {iceAuditInput,iceAuditReport}:require('./iceAudit');
 const {check,list,id,uniqueId}=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const hash=typeof module==='undefined'?passportSHA:require('./calculationPassport').passportSHA;
 const packet=read(raw,'acceptance',iceAcceptanceLimit);
 check(new TextEncoder().encode(JSON.stringify(packet)).length<=360000,'size');
 check(packet.original==='ICECREM 4.3 Win386','original');
 const seen=new Set(),allowed={code:['automated','emulated'],numerical:['analytical','emulated','measured'],
  interface:['browser','native'],hardware:['measured']};
 const requirements=list(packet.requirements,1,80,'requirements').map((item,i)=>{
  const field='requirements['+i+']';
  const key=uniqueId(item?.id,seen,field+'.id');
  id(item.scenario,field+'.scenario');
  check(iceAcceptanceKinds.includes(item.kind),field+'.kind');
  check(iceAcceptancePlatforms.includes(item.platform),field+'.platform');
  check(item.kind!=='hardware'||!['portable','win386-emulated'].includes(item.platform),field+'.platform');
  check(typeof item.reference==='string'&&item.reference.length>=1&&item.reference.length<=200,field+'.reference');
  const tests=new Set();
  const checks=list(item.checks,1,15,field+'.checks').map((name,j)=>uniqueId(name,tests,field+'.checks['+j+']'));
  return {id:key,scenario:item.scenario,kind:item.kind,platform:item.platform,reference:item.reference,checks};
 });
 const evidence=Object.create(null);
 for(const [i,item] of list(packet.evidence,0,80,'evidence').entries()){
  const field='evidence['+i+']';
  check(seen.has(item?.id)&&!Object.hasOwn(evidence,item.id),field+'.id');
  check(typeof item.sha256==='string'&&/^[a-f0-9]{64}$/.test(item.sha256),field+'.sha256');
  check(typeof item.content==='string'&&item.content.length<=12000,field+'.content');
  evidence[item.id]={id:item.id,sha256:item.sha256,content:item.content};
 }
 const rows=[];
 for(const item of requirements){
  signal?.throwIfAborted();
  const entry=evidence[item.id],out={id:item.id,scenario:item.scenario,kind:item.kind,platform:item.platform,
   status:'missing',deviations:[],reference:item.reference,method:null,sha256:entry?.sha256??null};
  rows.push(out);
  if(!entry)continue;
  if(await hash(entry.content)!==entry.sha256){out.status='invalid';out.deviations=['checksum'];continue}
  let facts;
  try{facts=JSON.parse(entry.content)}catch{}
  const metadata=facts?.format==='VLSI.ice-evidence/1'&&facts.scenario===item.scenario&&facts.platform===item.platform&&
   facts.reference===item.reference&&facts.kind===item.kind&&facts.checks&&typeof facts.checks==='object'&&
   allowed[item.kind].includes(facts.method)&&
   (item.kind!=='hardware'||(typeof facts.instrument==='string'&&facts.instrument.length>0&&
    typeof facts.measurementId==='string'&&facts.measurementId.length>0));
  if(!metadata||item.checks.some(key=>typeof facts.checks[key]!=='boolean')){
   out.status='invalid';out.deviations=['metadata-or-checks'];continue;
  }
  out.method=facts.method;
  out.deviations=item.checks.filter(key=>!facts.checks[key]);
  out.status=out.deviations.length?'failed':'passed';
 }
 const counts=Object.fromEntries(['passed','failed','missing','invalid'].map(status=>[status,rows.filter(r=>r.status===status).length]));
 return report('acceptance',{format:packet.format,original:packet.original,requirements,
  evidence:Object.values(evidence)},{rows,counts,accepted:counts.passed===rows.length});
}

if(typeof module!=='undefined')module.exports={verifyIceAcceptance};
