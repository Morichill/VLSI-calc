'use strict';

const iceCorpusLimit=2000000;
const iceCorpusLicenses=['CC0-1.0','MIT','Apache-2.0','CC-BY-4.0','LicenseRef-VLSI-distribution','NOASSERTION'];
const iceCorpusBundle='VLSI.ice-corpus-bundle/1';

async function verifyIceCorpus(raw,signal){
 const {iceAuditInput:read,iceAuditReport:report}=typeof module==='undefined'?
  {iceAuditInput,iceAuditReport}:require('./iceAudit');
 const {check,list,uniqueId}=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const hash=typeof module==='undefined'?passportSHA:require('./calculationPassport').passportSHA;
 const reader=typeof module==='undefined'?winRead:require('./winReader');
 const packet=read(raw,'corpus',iceCorpusLimit),seen=new Set(),entries=[],rows=[];
 check(new TextEncoder().encode(JSON.stringify(packet)).length<=780000,'size');
 check(packet.original==='ICECREM 4.3 Win386','original');
 for(const [i,item] of list(packet.entries,1,80,'entries').entries()){
  signal?.throwIfAborted();
  const field='entries['+i+']';
  const id=uniqueId(item?.id,seen,field+'.id');
  const {kind,publication,license,provenance,sha256,content}=item;
  check(['recipe','fixture','original'].includes(kind),field+'.kind');
  check(['distribution','local','unconfirmed'].includes(publication),field+'.publication');
  check(iceCorpusLicenses.includes(license),field+'.license');
  check(typeof provenance==='string'&&provenance.length>=1&&provenance.length<=200,field+'.provenance');
  check(typeof sha256==='string'&&/^[a-f0-9]{64}$/.test(sha256),field+'.sha256');
  check(content===null||typeof content==='string'&&content.length<=16000,field+'.content');
  const expected=list(item.expected,kind==='original'?0:1,40,field+'.expected');
  check(expected.every(value=>typeof value==='string'&&/^[A-Za-z0-9_.\/-]{1,48}$/.test(value)),field+'.expected');
  const redacted=publication!=='distribution'||kind==='original'||license==='NOASSERTION';
  let status='included';
  if(content===null&&item.withheld!==true)status=kind==='original'?'missing-original':'missing-fixture';
  else if(content!==null&&await hash(content)!==sha256)status='checksum';
  else if(redacted)status=license==='NOASSERTION'?'permission-unconfirmed':'local-only';
  else if(content===null)status='missing-fixture';
  else if(kind==='recipe'){
   const parsed=reader(content,{legacyEOF:true});
   const commands=parsed.records.map(r=>r[0][0]);
   if(parsed.errors.length||JSON.stringify(commands)!==JSON.stringify(expected))status='reference-mismatch';
  }else if(kind==='fixture'){
   let value;
   try{value=JSON.parse(content)}catch{}
   if(!value||expected.some(key=>!Object.hasOwn(value,key)))status='reference-mismatch';
  }
  entries.push({id,kind,publication,license,provenance,sha256,expected,content:redacted?null:content,
   ...(redacted&&(content!==null||item.withheld===true)?{withheld:true}:{})});
  rows.push({id,kind,publication,license,provenance,sha256,status});
 }
 const bundle={format:iceCorpusBundle,original:packet.original,
  verified:entries.filter((_,i)=>rows[i].status==='included'),omitted:rows.filter(r=>r.status!=='included')};
 return report('corpus',{format:packet.format,original:packet.original,entries},{rows,bundle});
}

if(typeof module!=='undefined')module.exports={verifyIceCorpus};
