'use strict';

const installationPolicyFormat='VLSI.installation-policy/1';
const installationPolicyReport='VLSI.installation-policy-report/1';

function readInstallationPolicy(raw){
 const schema=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const {read,check}=schema;
 const p=read(raw,installationPolicyFormat,installationPolicyReport,'conditions',16000);
 const version=(value,field,allowNone=false)=>{
  check(typeof value==='string'&&(/^(?:0|[1-9]\d{0,3})(?:\.(?:0|[1-9]\d{0,3})){2}$/.test(value)||
   (allowNone&&value==='none')),field);
  return value;
 };
 check(['installer','example'].includes(p.source),'source');
 check(['windows','linux'].includes(p.platform),'platform');
 check(['x64','arm64'].includes(p.architecture),'architecture');
 check((p.platform==='windows'?['current-user','portable']:['system','portable']).includes(p.mode),'mode');
 const previous=version(p.previous,'previous',true),requested=version(p.requested,'requested'),
  installed=version(p.installed,'installed',true);
 check(['installed','rolled-back','blocked','recovery-required'].includes(p.outcome),'outcome');
 const consistent=p.outcome==='installed'?installed===requested:p.outcome==='recovery-required'?false:installed===previous;
 const conditions={format:installationPolicyFormat,source:p.source,platform:p.platform,architecture:p.architecture,mode:p.mode,
  previous,requested,installed,outcome:p.outcome};
 return {format:installationPolicyReport,conditions,consistent,
  recovery:p.outcome==='installed'&&consistent?'none':'rerun-same-installer'};
}

if(typeof module!=='undefined')module.exports={readInstallationPolicy};
