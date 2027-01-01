'use strict';

const tabularExportFormat='VLSI.tabular-export/1';
const tabularExportLimit=256*1024*1024;
const tabularFallbackLimit=24*1024*1024;

function readTabularExport(raw){
 const schema=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const {check,number,read}=schema;
 const p=read(raw,tabularExportFormat,'VLSI.tabular-export-report/1','conditions',48000);
 const writing=p.writing;
 check(['csv','tsv'].includes(writing?.format),'writing.format');
 check(Number.isInteger(writing.chunkRows)&&writing.chunkRows>=16&&writing.chunkRows<=2048,'writing.chunkRows');
 check(writing.cancel==='discard','writing.cancel');
 const m=p.measurement;
 check(Number.isInteger(m?.points)&&m.points>=1&&m.points<=1000000,'measurement.points');
 const startUm=number(m.startUm,0,1e9,'measurement.startUm'),stepUm=number(m.stepUm,1e-12,1e9,'measurement.stepUm');
 const scaleCm3=number(m.scaleCm3,0,1e24,'measurement.scaleCm3'),lengthUm=number(m.lengthUm,1e-12,1e9,'measurement.lengthUm');
 return {format:tabularExportFormat,writing:{format:writing.format,chunkRows:writing.chunkRows,cancel:'discard'},
  measurement:{points:m.points,startUm,stepUm,scaleCm3,lengthUm}};
}

function* exampleProfileRows(settings){
 const {points,startUm,stepUm,scaleCm3,lengthUm}=settings.measurement;
 for(let i=0;i<points;i++){
  const depth=startUm+i*stepUm;
  yield [depth,scaleCm3*Math.exp(-depth/lengthUm)];
 }
}

function* tabularChunks(header,rows,chunkRows=512,format='csv',eol='\r\n'){
 const separator=format==='tsv'?'\t':',';
 const line=values=>values.map(value=>{
  const cell=String(value??'');
  return cell.includes(separator)||/["\r\n]/.test(cell)?'"'+cell.replaceAll('"','""')+'"':cell;
 }).join(separator);
 let batch=[line(header)],prefix='',count=0;
 for(const row of rows){
  batch.push(line(row));count++;
  if(batch.length===chunkRows){
   yield {text:prefix+batch.join(eol),rows:count};
   batch=[];prefix=eol;
  }
 }
 if(batch.length)yield {text:prefix+batch.join(eol),rows:count};
}

function writeTabularRows({header,rows,format,chunkRows,name,signal,progress,desktop}){
 const chunks=tabularChunks(header,rows,chunkRows,format);
 const type=format==='tsv'?'text/tab-separated-values':'text/csv';
 const limit=desktop?.beginTabularExport?tabularExportLimit:tabularFallbackLimit;
 return writeExportChunks({chunks,format,name,signal,progress,desktop,type,limit});
}

async function writeExportChunks({chunks,format,name,signal,progress=()=>{},committing,desktop,type,limit}){
 const native=!!desktop?.beginTabularExport;
 let id,finished=false,size=0,count=0;
 const parts=[],encode=new TextEncoder();
 const requireSuccess=reply=>{if(reply.error)throw new RangeError(reply.error);return reply};
 const cancel=()=>{
  if(id)desktop.cancelTabularExport(id).catch(()=>{});
 };
 signal?.addEventListener('abort',cancel,{once:true});
 try{
  signal?.throwIfAborted();
  if(native){
   const reply=requireSuccess(await desktop.beginTabularExport(name,format));
   if(reply.cancelled)return {cancelled:true};
   id=reply.id;
  }
  for(const payload of chunks){
   signal?.throwIfAborted();
   const bytes=encode.encode(payload.text);
   if(bytes.byteLength>1024*1024)throw new RangeError('export.chunk');
   size+=bytes.byteLength;
   if(size>limit)throw new RangeError('export.size');
   if(native)requireSuccess(await desktop.appendTabularExport(id,bytes));
   else parts.push(bytes);
   count=payload.rows;progress({rows:count,bytes:size});
   if(!native)await new Promise(resolve=>setTimeout(resolve,0));
  }
  signal?.throwIfAborted();
  if(native){
   // The final atomic replacement cannot be undone by the renderer.
   if(committing){
    signal?.removeEventListener('abort',cancel);
    committing();
   }
   requireSuccess(await desktop.finishTabularExport(id));
  }
  finished=true;
  return {rows:count,bytes:size,blob:native?null:new Blob(parts,{type})};
 }finally{
  if(id&&!finished)await desktop.cancelTabularExport(id).catch(()=>{});
  signal?.removeEventListener('abort',cancel);
 }
}

if(typeof module!=='undefined')module.exports={readTabularExport,exampleProfileRows,tabularChunks,writeTabularRows,writeExportChunks};
