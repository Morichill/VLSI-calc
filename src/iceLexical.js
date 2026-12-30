'use strict';

function compareIceCoordinates(raw){
 const {iceAuditInput:read,iceAuditReport:report}=typeof module==='undefined'?
  {iceAuditInput,iceAuditReport}:require('./iceAudit');
 const {check}=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const reader=typeof module==='undefined'?winRead:require('./winReader');
 const p=read(raw,'lexical');
 const pages={cp1251:'windows-1251',cp866:'ibm866',cp1252:'windows-1252',utf8:'utf-8'};
 check(Object.hasOwn(pages,p.encoding),'encoding');
 check(typeof p.hex==='string'&&p.hex.length>0&&p.hex.length<=24000&&/^(?:[\da-fA-F]{2})+$/.test(p.hex),'hex');
 check(p.delimiters==='win386','delimiters');
 check(typeof p.legacyEOF==='boolean','legacyEOF');
 const bytes=Uint8Array.from(p.hex.match(/../g),part=>parseInt(part,16));
 let decoded;
 try{decoded=new TextDecoder(pages[p.encoding],{fatal:true,ignoreBOM:true}).decode(bytes)}
 catch{throw new RangeError('encoding')}
 const text=decoded.replace(/^\uFEFF/,'');
 let cursor=decoded.length===text.length?0:3;
 const encoder=new TextEncoder(),byteOffsets=[cursor];
 for(const char of text){
  if(char.length===2)byteOffsets.push(cursor);
  cursor+=p.encoding==='utf8'?encoder.encode(char).length:1;
  byteOffsets.push(cursor);
 }
 const rows=Array.from(text.matchAll(/([^\r\n]*)(\r\n|\r|\n|$)/g),r=>({
  text:r[1],offset:r.index,byteStart:byteOffsets[r.index],byteEnd:byteOffsets[r.index+r[1].length],
  next:byteOffsets[r.index+r[0].length],ending:{'\r\n':'CRLF','\r':'CR','\n':'LF','':'EOF'}[r[2]]
 }));
 const tokens=[];
 const result=reader(decoded,{legacyEOF:p.legacyEOF,lexical(row,line,start,end,column,last,role){
  const base=rows[row-1].offset;
  tokens.push({row,line,column,last,byteStart:byteOffsets[base+start],byteEnd:byteOffsets[base+end],role});
 }});
 const diagnostics=result.errors.map(diagnostic=>{
  const {code,row,line}=diagnostic;
  const item=rows[row-1],column=diagnostic.argumentColumn||diagnostic.col;
  const last=diagnostic.argumentColumn||diagnostic.end;
  let col=1,first,after;
  for(let i=0;i<item.text.length;i++){
   const next=col+(item.text[i]==='\t'?8-(col-1)%8:1);
   if(first===undefined&&next>column)first=i;
   if(col<=last)after=i+1;
   col=next;
  }
  const start=column===0?item.text.length:first??item.text.length;
  const end=column===0?start:Math.max(start,after??start);
  return {code,row,line,column,last,byteStart:byteOffsets[item.offset+start],byteEnd:byteOffsets[item.offset+end]};
 });
 const conditions={format:p.format,encoding:p.encoding,hex:p.hex,delimiters:p.delimiters,legacyEOF:p.legacyEOF};
 return report('lexical',conditions,{rows:rows.map(({offset,...row})=>row),tokens,diagnostics});
}
if(typeof module!=='undefined')module.exports={compareIceCoordinates};
