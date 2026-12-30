'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const {openAtomicExport}=require('../desktop/atomicExport.cjs');
const {readTabularExport,exampleProfileRows,tabularChunks,writeTabularRows}=require('../src/tabularExport');

(async()=>{
 const raw=await fs.readFile('examples/training/tabular-export.json','utf8');
 const spec=readTabularExport(raw),header=['depth_um','concentration_cm-3'];
 const sample=()=>exampleProfileRows(spec);
 const encoding=new TextEncoder();
 const text=Array.from(tabularChunks(header,sample(),16)).map(c=>c.text).join('');
 const expected=[header.join(','),...Array.from(sample(),row=>row.join(','))].join('\r\n');
 assert.equal(text,expected);
 assert.equal(Array.from(tabularChunks(['a','b'],[['field,1','a"b']],16))[0].text,'a,b\r\n"field,1","a""b"');
 const changed=JSON.parse(raw);
 delete changed.writing.chunkRows;
 assert.throws(()=>readTabularExport(JSON.stringify(changed)),/writing.chunkRows/);
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'vlsi-atomic-export-'));
 try{
  const file=path.join(dir,'profile.csv');
  await fs.writeFile(file,'existing export');
  const first=await openAtomicExport(file);
  await first.append(encoding.encode('partial header'));
  assert.equal(await first.abort(),true);
  assert.equal(await fs.readFile(file,'utf8'),'existing export');
  assert.deepEqual(await fs.readdir(dir),['profile.csv']);
  const bad=await openAtomicExport(file);
  await bad.append(encoding.encode('partial header'));
  await assert.rejects(bad.append(new Uint8Array(1024*1024+1)),/export.chunk/);
  await bad.abort();
  assert.equal(await fs.readFile(file,'utf8'),'existing export');

  let writer;
  const desktop={
   async beginTabularExport(){writer=await openAtomicExport(file);return {id:'test'}},
   async appendTabularExport(_,data){return {bytes:await writer.append(data)}},
   async finishTabularExport(){return {bytes:await writer.finish()}},
   async cancelTabularExport(){return {cancelled:await writer.abort()}}
  };
  const controller=new AbortController();
  const context={header,rows:sample(),format:'csv',chunkRows:16,name:'profile.csv',desktop};
  await assert.rejects(writeTabularRows({...context,signal:controller.signal,
   progress:()=>controller.abort()}),{name:'AbortError'});
  assert.equal(await fs.readFile(file,'utf8'),'existing export');
  assert.deepEqual(await fs.readdir(dir),['profile.csv']);
  const result=await writeTabularRows({...context,rows:sample()});
  assert.equal(result.rows,1024);assert.equal(result.bytes,encoding.encode(expected).byteLength);
  assert.equal(await fs.readFile(file,'utf8'),expected);
  assert.deepEqual(await fs.readdir(dir),['profile.csv']);
  if(process.argv[2])await fs.writeFile(process.argv[2],expected);
 }finally{
  const files=await fs.readdir(dir);
  await Promise.all(files.map(name=>fs.unlink(path.join(dir,name))));
  await fs.rmdir(dir);
 }
 console.log('Chunk equivalence, cancellation, failure cleanup and atomic replacement passed');
})().catch(error=>{console.error(error);process.exitCode=1});
