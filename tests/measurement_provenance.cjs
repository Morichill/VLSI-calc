'use strict';
const assert=require('node:assert/strict');
const {measurementOrigin,measurementLineage,checkMeasurementLineage,makeMeasurementPackage,readMeasurementPackage}=require('../src/measurementProvenance');

(async()=>{
 const meta={source:'Lab data',author:'A. Student',date:'2024-02-29',license:'CC0-1.0'};
 assert.deepEqual(measurementOrigin(meta),meta);
 for(const key of Object.keys(meta))assert.throws(()=>measurementOrigin({...meta,[key]:''}),{message:key});
 assert.throws(()=>measurementOrigin({...meta,date:'2025-02-29'}),{message:'date'});
 const graph=measurementLineage(meta,{name:'test.csv',encoding:'utf-8'},
  {sep:';',skip:1,columns:{x:1,y:2},xFactor:.001,yFactor:1e-6},[2]);
 const rows=[{x:.12,y:2.5e18}];
 const lost=structuredClone(graph);
 lost.nodes.shift();
 assert.throws(()=>checkMeasurementLineage(lost,1),{message:'normalize → source'});
 const pack=await makeMeasurementPackage(graph,rows,btoa('x;y\n120;2.5e24'));
 const recovered=await readMeasurementPackage(JSON.stringify(pack));
 assert.deepEqual(recovered.rows,rows);
 assert.equal(recovered.manifest.lineage.nodes[2].units.y,'cm^-3');
 assert.equal(new TextDecoder().decode(recovered.bytes),'x;y\n120;2.5e24');
 await assert.rejects(readMeasurementPackage(JSON.stringify({...pack,files:{}})),{message:'files.sources/input.txt'});
 pack.files['sources/input.txt']=btoa('changed');
 await assert.rejects(readMeasurementPackage(JSON.stringify(pack)),{message:'sourceSHA256'});
 console.log('Measurement source fields, graph references, package reader and checksum passed');
})().catch(error=>{console.error(error);process.exitCode=1});
