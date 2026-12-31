'use strict';

const iceBinaryArchiveLimit=81*2000;
const iceBinaryJsonLimit=900000;
function iceBinaryHex(bytes){
 return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
}

function inspectIceBinary(raw){
 const {iceAuditInput:read,iceAuditReport:report}=typeof module==='undefined'?
  {iceAuditInput,iceAuditReport}:require('./iceAudit');
 const {check}=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const p=read(raw,'binary-archive',iceBinaryJsonLimit);
 check(p.version==='ICECREM 4.3 Win386','version');
 check(p.recordType==='PrintWndLine81','recordType');
 check(p.byteOrder==='byte-array','byteOrder');
 check(p.encoding==='cp1251','encoding');
 check(typeof p.hex==='string'&&p.hex.length>0&&p.hex.length<=2*iceBinaryArchiveLimit&&/^(?:[\da-fA-F]{2})+$/.test(p.hex),'hex');
 const bytes=Uint8Array.from(p.hex.match(/../g),part=>parseInt(part,16));
 const decoder=new TextDecoder('windows-1251'),records=[],unknown=[];
 for(let offset=0;offset+81<=bytes.length;offset+=81){
  const payload=bytes.subarray(offset,offset+81),terminator=payload.indexOf(0);
  if(terminator<0){unknown.push({start:offset,end:offset+81,reason:'missing-nul'});continue}
  records.push({number:offset/81+1,offset,text:decoder.decode(payload.subarray(0,terminator)),
   terminator:offset+terminator});
  if(terminator<80)unknown.push({start:offset+terminator+1,end:offset+81,reason:'padding'});
 }
 const complete=bytes.length-bytes.length%81;
 if(complete!==bytes.length)unknown.push({start:complete,end:bytes.length,reason:'incomplete-record'});
 const conditions={format:p.format,version:p.version,recordType:p.recordType,byteOrder:p.byteOrder,encoding:p.encoding,hex:p.hex.toLowerCase()};
 return report('binary-archive',conditions,{byteLength:bytes.length,records,unknown});
}
if(typeof module!=='undefined')module.exports={inspectIceBinary,iceBinaryHex};
