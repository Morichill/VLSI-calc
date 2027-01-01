'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const {projectChunks,writeProjectData}=require('../src/projectSave');
const {openAtomicExport}=require('../desktop/atomicExport.cjs');

async function main(){
 const text='a'.repeat(16383)+'😃\\\r\n硅 Ё'+'\x00'.repeat(22000)+'\ud801';
 const route={name:'1.ice',source:text,files:{'a\\b"c.ref':text},active:true,changed:false,
  ignored:undefined,settings:{title:'Слой',data:[1,2,null],notes:text}};
 const project={format:'VLSI-Studio',version:1,name:'测量:Отжиг',active:0,routes:[route,route]};
 const expected=JSON.stringify(project);
 const parts=[...projectChunks(project)];
 assert(parts.length>4);
 assert(parts.every(part=>part.text.length<=131072));
 assert.equal(Buffer.concat(parts.map(p=>Buffer.from(p.text))).toString(),expected);
 const portable=await writeProjectData({project,recentLimit:expected.length});
 assert.equal(portable.name,'测量-Отжиг.vlsi');
 assert.equal(await portable.blob.text(),expected);
 assert.equal(portable.recent,expected);

 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'studio-project-'));
 const target=path.join(dir,'тест.vlsi');
 try{
  await fs.writeFile(target,'existing');
  let writer,opened=0;
  const desktop={
   async beginTabularExport(_,format){
    assert.equal(format,'vlsi');opened++;
    writer=await openAtomicExport(target);
    return {id:'test'};
   },
   async appendTabularExport(_,bytes){return {bytes:await writer.append(bytes)}},
   async finishTabularExport(){return {bytes:await writer.finish()}},
   async cancelTabularExport(){return {cancelled:await writer.abort()}}
  };
  const controller=new AbortController();
  await assert.rejects(writeProjectData({project,desktop,signal:controller.signal,
   progress:()=>controller.abort()}),{name:'AbortError'});
  assert.equal(await fs.readFile(target,'utf8'),'existing');
  assert.deepEqual(await fs.readdir(dir),['тест.vlsi']);
  const bad={...desktop,async appendTabularExport(){return {error:'ENOSPC'}}};
  await assert.rejects(writeProjectData({project,desktop:bad}),/ENOSPC/);
  assert.equal(await fs.readFile(target,'utf8'),'existing');
  const result=await writeProjectData({project,desktop,recentLimit:8});
  assert.equal(opened,3);
  assert.equal(result.recent,null);
  assert.equal(result.bytes,Buffer.byteLength(expected));
  assert.equal(await fs.readFile(target,'utf8'),expected);
  const late=new AbortController();
  const committed=await writeProjectData({project,desktop,signal:late.signal,
   committing:()=>late.abort()});
  assert.equal(committed.bytes,Buffer.byteLength(expected));
  assert.equal(await fs.readFile(target,'utf8'),expected);
  assert.deepEqual(await fs.readdir(dir),['тест.vlsi']);
  const oversized='x'.repeat(8000001);
  for(const fields of [{macroDraft:oversized},{session:{partial:oversized}},
   {session:{draft:{text:oversized}}},{session:{preview:oversized}}]){
   const invalid={...project,routes:[{...route,...fields}]};
   await assert.rejects(writeProjectData({project:invalid,desktop}),/project.macroSize/);
  }
  assert.equal(opened,4,'reject lossy snapshots before opening the dialog');
  const bounded=await openAtomicExport(target,4);
  await bounded.append(Buffer.from('1234'));
  await assert.rejects(bounded.append(Buffer.from('5')),/export.size/);
  await bounded.abort();
  assert.equal(await fs.readFile(target,'utf8'),expected);
  assert.deepEqual(await fs.readdir(dir),['тест.vlsi']);
 }finally{
  await fs.unlink(target);
  await fs.rmdir(dir);
 }
 // Reuse a single string to exceed the desktop loader's limit. No 65 MiB
 // concatenated JSON or second UTF-8 copy can fit in the test's tiny heap.
 const many={...project,routes:Array(65).fill({name:'a.ice',source:'PLOT',files:{'a.dat':'x'.repeat(1048576)}})};
 let written=0,aborted=false;
 const sink={
  async beginTabularExport(){return {id:'budget'}},
  async appendTabularExport(_,chunk){written+=chunk.byteLength;return {bytes:written}},
  async cancelTabularExport(){aborted=true}
 };
 await assert.rejects(writeProjectData({project:many,desktop:sink}),/export.size/);
 assert(aborted&&written>63*1048576&&written<=64*1048576);
 console.log('Project chunks match JSON, preserve Unicode, roll back on failure and stop before 64 MiB');
}
main().catch(error=>{console.error(error);process.exitCode=1});
