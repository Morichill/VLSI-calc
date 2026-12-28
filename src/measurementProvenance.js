'use strict';

const measurementSourcePath='sources/input.txt';
const measurementUnits={x:'µm',y:'cm^-3',minus:'cm^-3',plus:'cm^-3'};
const measurementHash=typeof module==='undefined'?passportSHA:require('./calculationPassport').passportSHA;

function measurementOrigin(meta){
 const need=(condition,field)=>{if(!condition)throw new RangeError(field)};
 for(const key of ['source','author','date','license']){
  need(typeof meta?.[key]==='string'&&meta[key].trim().length>0&&meta[key].length<=240,key);
 }
 const date=new Date(meta.date+'T00:00:00Z');
 need(/^\d{4}-\d{2}-\d{2}$/.test(meta.date)&&Number.isFinite(date.valueOf())&&
   date.toISOString().slice(0,10)===meta.date,'date');
 return {source:meta.source,author:meta.author,date:meta.date,license:meta.license};
}

function measurementLineage(meta,source,transform,lines){
 return {nodes:[
  {id:'source',kind:'source',...measurementOrigin(meta),path:measurementSourcePath,
   displayName:source.name,encoding:source.encoding},
  {id:'normalize',kind:'transform',inputs:['source'],...transform},
  {id:'series',kind:'result',inputs:['normalize'],units:measurementUnits}
 ],origins:lines.map(line=>({source:'source',line}))};
}

function checkMeasurementLineage(graph,rowCount){
 const {nodes,origins}=graph;
 if(!Array.isArray(nodes)||!Array.isArray(origins)||origins.length!==rowCount)throw Error('lineage');
 const byId=new Map(nodes.map(node=>[node.id,node]));
 if(byId.size!==nodes.length)throw Error('nodes');
 const checkLink=(from,to)=>{
  if(!byId.has(to))throw Error(from+' → '+to);
 };
 for(const node of nodes)for(const link of node.inputs||[])checkLink(node.id,link);
 for(const [i,row] of origins.entries()){
  checkLink(String(i+1),row.source);
  if(row.source!=='source'||!Number.isInteger(row.line)||row.line<1)throw Error('origins.'+i);
 }
 const source=byId.get('source'),normalize=byId.get('normalize'),series=byId.get('series');
 if(nodes.length!==3||source?.kind!=='source'||source.inputs!==undefined||source.path!==measurementSourcePath||
    normalize?.kind!=='transform'||normalize.inputs?.length!==1||normalize.inputs[0]!=='source'||
    series?.kind!=='result'||series.inputs?.length!==1||series.inputs[0]!=='normalize'||
    !Object.keys(measurementUnits).every(key=>series.units?.[key]===measurementUnits[key])){
  throw Error('lineage');
 }
 measurementOrigin(source);
 return source;
}

function measurementBase64(bytes){
 let text='';
 for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(text);
}

function measurementBytes(base64){
 return Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
}

async function makeMeasurementPackage(graph,rows,base64){
 const source=checkMeasurementLineage(graph,rows.length);
 const sha256=await measurementHash(measurementBytes(base64));
 return {manifest:{format:'VLSI.measurement/1',lineage:graph,sourceSHA256:sha256},
  files:{[source.path]:base64},rows};
}

async function readMeasurementPackage(text){
 const {manifest,files,rows}=JSON.parse(text);
 if(manifest?.format!=='VLSI.measurement/1'||!Array.isArray(rows))throw Error('format');
 const source=checkMeasurementLineage(manifest.lineage,rows.length);
 if(!files||!Object.hasOwn(files,source.path))throw Error('files.'+source.path);
 if(typeof files[source.path]!=='string'||Object.keys(files).length!==1)throw Error('files');
 const bytes=measurementBytes(files[source.path]);
 if(await measurementHash(bytes)!==manifest.sourceSHA256)throw Error('sourceSHA256');
 return {manifest,rows,bytes};
}

if(typeof module!=='undefined')module.exports={measurementOrigin,measurementLineage,
 checkMeasurementLineage,makeMeasurementPackage,readMeasurementPackage};
